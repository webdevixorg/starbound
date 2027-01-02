import html
import logging
import re
import traceback
from datetime import date, timedelta
from decimal import Decimal
from typing import Any, Dict, Optional

from django.db import close_old_connections, transaction
from django.utils import timezone

from accounting.models import (
    Account,
    CourierShipment,
    InboundEmailLog,
    JournalEntry,
    ReplenishmentSchedule,
    TaxInvoice,
    VendorBill,
    WorkflowRun,
)
from accounting.services.ai_bill_parser import extract_vendor_bill_with_ai
from accounting.services.automation_extensions import (
    draft_low_stock_purchase_orders,
    process_due_replenishment_reminders,
    send_hitl_escalation_alert,
)
from accounting.services.invoice_service import generate_order_tax_invoice
from accounting.services.job_queue import enqueue_job, recover_stale_jobs
from accounting.services.ledger_service import (
    ZERO,
    compute_balance_sheet,
    compute_profit_and_loss,
    compute_trial_balance,
    extract_order_financials,
    post_sale_journal,
    post_vendor_bill_approval_journal,
    seed_default_chart_of_accounts,
)
from integrations.courier import CourierClient
from integrations.zoho_mail import ZohoMailClient

logger = logging.getLogger(__name__)


def _mark_step_complete(run: WorkflowRun, step_name: str, extra_context: Optional[Dict[str, Any]] = None):
    steps = list(run.completed_steps or [])
    if step_name not in steps:
        steps.append(step_name)
    ctx = dict(run.context or {})
    if extra_context:
        ctx.update(extra_context)
    run.completed_steps = steps
    run.context = ctx
    run.last_error = ""
    run.save(update_fields=["completed_steps", "context", "last_error", "updated_at"])


def _fail_run(run: WorkflowRun, exc: Exception):
    tb = traceback.format_exc()
    ctx = dict(run.context or {})
    ctx["last_traceback"] = tb[-2000:]
    run.status = WorkflowRun.Status.FAILED
    run.last_error = str(exc)[:1000]
    run.retry_count = (run.retry_count or 0) + 1
    run.context = ctx
    run.save(update_fields=["status", "last_error", "retry_count", "context", "updated_at"])
    send_hitl_escalation_alert(
        title=f"Workflow Failed: {run.workflow_name}",
        summary=(
            f"Workflow <b>{html.escape(run.event_key)}</b> failed on attempt #{run.retry_count}.<br/>"
            f"Error: <code>{html.escape(run.last_error[:300])}</code>"
        ),
        department=run.department,
        event_key=run.event_key,
    )


def run_order_fulfillment_workflow(order_id: int, *, actor=None) -> WorkflowRun:
    """
    Durable, step-checkpointed Order-to-Ledger-to-Invoice-to-Courier-to-Email workflow.
    Steps:
      1. reserve_inventory — deducts product stock_quantity idempotently
      2. post_ledger       — posts balanced Sale & COGS double-entry journals
      3. generate_invoice  — generates & persists branded LKAS PDF Tax Invoice
      4. book_courier      — validates weight & books courier waybill (saves CourierShipment)
      5. send_receipt      — sends HTML invoice & tracking email via Zoho Mail REST API
    """
    from app.product.models import Product
    from orders.models import Order

    run, _ = WorkflowRun.objects.get_or_create(
        event_key=f"order_fulfillment:{order_id}",
        defaults={
            "workflow_name": "order_fulfillment",
            "department": WorkflowRun.Department.FINANCE,
            "status": WorkflowRun.Status.RUNNING,
            "completed_steps": [],
            "context": {"order_id": order_id},
        },
    )

    if run.status == WorkflowRun.Status.COMPLETED:
        return run

    if run.status == WorkflowRun.Status.FAILED:
        run.status = WorkflowRun.Status.RUNNING
        run.save(update_fields=["status", "updated_at"])

    try:
        order = Order.objects.select_related("user").get(id=order_id)
        fin = extract_order_financials(order)

        # Step 1: Reserve / deduct product stock once (skip if already reserved atomically at checkout)
        if "reserve_inventory" not in (run.completed_steps or []):
            oms_meta = (order.billing_data or {}).get("_oms") if isinstance(order.billing_data, dict) else {}
            already_reserved = bool(isinstance(oms_meta, dict) and oms_meta.get("inventory_reserved"))
            reserved_summary = []
            if not already_reserved:
                with transaction.atomic():
                    for item in fin["items"]:
                        pid = item.get("product_id")
                        qty = int(item.get("qty") or 1)
                        if pid:
                            product = Product.objects.select_for_update().filter(id=pid).first()
                            if product is not None:
                                previous_stock = product.stock_quantity or 0
                                product.stock_quantity = max(0, previous_stock - qty)
                                product.save(update_fields=["stock_quantity"])
                                reserved_summary.append(
                                    {
                                        "product_id": product.id,
                                        "sku": product.sku,
                                        "qty": qty,
                                        "remaining_stock": product.stock_quantity,
                                    }
                                )
            _mark_step_complete(
                run,
                "reserve_inventory",
                {
                    "order_number": fin["order_number"],
                    "already_reserved_at_checkout": already_reserved,
                    "reserved_items": reserved_summary,
                },
            )

        # Step 2: Post balanced double-entry Sale + COGS journals
        sale_entry = JournalEntry.objects.filter(reference=f"ORD-{order.id}-SALE").first()
        if "post_ledger" not in (run.completed_steps or []):
            ledger_res = post_sale_journal(order, created_by=actor)
            sale_entry = ledger_res["sale_entry"]
            _mark_step_complete(
                run,
                "post_ledger",
                {
                    "sale_journal_ref": sale_entry.reference,
                    "cogs_journal_ref": (
                        ledger_res["cogs_entry"].reference if ledger_res["cogs_entry"] else None
                    ),
                    "total_amount_lkr": str(fin["total_amount"]),
                    "is_cod": fin["is_cod"],
                },
            )

        # Step 3: Generate Branded LKAS PDF Tax Invoice
        invoice = TaxInvoice.objects.filter(order=order).first()
        if "generate_invoice" not in (run.completed_steps or []):
            invoice = generate_order_tax_invoice(order, journal_entry=sale_entry)
            _mark_step_complete(
                run,
                "generate_invoice",
                {
                    "invoice_id": str(invoice.id),
                    "invoice_number": invoice.invoice_number,
                    "invoice_pdf_url": invoice.pdf_url,
                },
            )

        # Step 4: Book courier waybill & persist CourierShipment
        shipment = CourierShipment.objects.filter(order=order).first()
        if "book_courier" not in (run.completed_steps or []):
            if shipment is None:
                waybill = CourierClient().create_waybill(
                    reference=fin["order_number"],
                    recipient_name=fin["recipient_name"],
                    phone=fin["recipient_phone"],
                    address=fin["shipping_address"],
                    weight_kg=fin["weight_kg"],
                    cod_amount=fin["total_amount"] if fin["is_cod"] else ZERO,
                )
                shipment = CourierShipment.objects.create(
                    order=order,
                    courier_partner=waybill["courier_partner"],
                    tracking_id=waybill["tracking_id"],
                    waybill_url=waybill.get("waybill_url") or "",
                    recipient_name=fin["recipient_name"],
                    recipient_phone=fin["recipient_phone"],
                    shipping_address=fin["shipping_address"],
                    weight_kg=fin["weight_kg"],
                    is_cod=fin["is_cod"],
                    cod_amount=fin["total_amount"] if fin["is_cod"] else ZERO,
                    courier_fee_lkr=waybill["courier_fee_lkr"],
                    status=CourierShipment.Status.BOOKED,
                    dispatched_at=timezone.now(),
                )
            _mark_step_complete(
                run,
                "book_courier",
                {
                    "tracking_id": shipment.tracking_id,
                    "courier_partner": shipment.courier_partner,
                    "courier_fee_lkr": str(shipment.courier_fee_lkr),
                },
            )

        # Step 5: Send branded HTML invoice & tracking update via Zoho Mail REST API
        if "send_receipt" not in (run.completed_steps or []):
            recipient_email = fin["recipient_email"]
            tracking_id = shipment.tracking_id if shipment else (run.context or {}).get("tracking_id", "Pending")
            invoice_link_html = (
                f"<p>Tax Invoice (<b>{html.escape(invoice.invoice_number)}</b>): "
                f"<a href='{html.escape(invoice.pdf_url)}'>Download PDF Invoice</a></p>"
                if invoice and invoice.pdf_url and invoice.pdf_url.startswith("http")
                else (
                    f"<p>Tax Invoice #: <b>{html.escape(invoice.invoice_number)}</b></p>"
                    if invoice
                    else ""
                )
            )
            if recipient_email:
                items_html = "".join(
                    f"<li>{html.escape(str(i['title']))} &times; {i['qty']} — Rs. {i['line_total']}</li>"
                    for i in fin["items"]
                )
                email_res = ZohoMailClient().send_email(
                    to_address=recipient_email,
                    subject=f"Logivis Order {fin['order_number']} Confirmed & Dispatched — Tracking {tracking_id}",
                    html_content=(
                        f"<h2>Thank you for ordering from Logivis Automotive!</h2>"
                        f"<p>Order Reference: <b>{html.escape(fin['order_number'])}</b></p>"
                        f"{invoice_link_html}"
                        f"<p>Courier Tracking ID: <b>{html.escape(str(tracking_id))}</b></p>"
                        f"<p>Payment Method: {html.escape(fin['payment_method'])} "
                        f"({'Cash on Delivery' if fin['is_cod'] else 'Prepaid'})</p>"
                        f"<ul>{items_html}</ul>"
                        f"<p><b>Total Amount: Rs. {fin['total_amount']}</b></p>"
                        f"<p>Need fitment advice? Call/WhatsApp 077 3700 121.</p>"
                    ),
                    allow_dry_run=True,
                )
            else:
                email_res = {"skipped": True, "reason": "No customer email on order"}

            _mark_step_complete(run, "send_receipt", {"email_result": email_res})

        run.status = WorkflowRun.Status.COMPLETED
        run.save(update_fields=["status", "updated_at"])
        return run
    except Exception as exc:
        logger.exception("Order fulfillment workflow failed for order_id=%s", order_id)
        _fail_run(run, exc)
        return run


def run_lifecycle_marketing_workflow(order_id: int) -> WorkflowRun:
    """
    Post-delivery lifecycle automation:
      1. send_care_and_review_email — sends product care/installation tips & review invite
      2. schedule_replenishment     — persists a 6-month ReplenishmentSchedule record
    """
    from orders.models import Order

    run, _ = WorkflowRun.objects.get_or_create(
        event_key=f"lifecycle_post_delivery:{order_id}",
        defaults={
            "workflow_name": "lifecycle_post_delivery",
            "department": WorkflowRun.Department.MARKETING,
            "status": WorkflowRun.Status.RUNNING,
            "completed_steps": [],
            "context": {"order_id": order_id},
        },
    )
    if run.status == WorkflowRun.Status.COMPLETED:
        return run

    try:
        order = Order.objects.select_related("user").get(id=order_id)
        fin = extract_order_financials(order)

        if "send_care_and_review_email" not in (run.completed_steps or []):
            if fin["recipient_email"]:
                email_res = ZohoMailClient().send_email(
                    to_address=fin["recipient_email"],
                    subject=f"How is your Logivis order {fin['order_number']}? Care tips & quick review",
                    html_content=(
                        f"<h3>Your Logivis order {html.escape(fin['order_number'])} has been delivered!</h3>"
                        f"<p>Tip for Sri Lankan weather: inspect wiper blades, cabin filters, and exterior sealant "
                        f"every 6 months to beat tropical sun and monsoon rain.</p>"
                        f"<p>Loved our service? Leave a quick review on <a href='https://www.logivis.com'>logivis.com</a>.</p>"
                    ),
                    allow_dry_run=True,
                )
            else:
                email_res = {"skipped": True, "reason": "No customer email on order"}
            _mark_step_complete(run, "send_care_and_review_email", {"email_result": email_res})

        if "schedule_replenishment" not in (run.completed_steps or []):
            remind_date = timezone.localdate() + timedelta(days=180)
            tracked_items = [str(i.get("title") or i.get("sku") or "Automotive Part") for i in fin["items"]]
            sched, _ = ReplenishmentSchedule.objects.get_or_create(
                order=order,
                defaults={
                    "customer_name": fin["recipient_name"][:160],
                    "customer_email": fin["recipient_email"][:254],
                    "product_summary": tracked_items,
                    "send_after": remind_date,
                    "status": ReplenishmentSchedule.Status.SCHEDULED,
                },
            )
            _mark_step_complete(
                run,
                "schedule_replenishment",
                {
                    "replenishment_schedule_id": str(sched.id),
                    "replenishment_due_date": remind_date.isoformat(),
                    "tracked_skus": tracked_items,
                },
            )

        run.status = WorkflowRun.Status.COMPLETED
        run.save(update_fields=["status", "updated_at"])
        return run
    except Exception as exc:
        logger.exception("Lifecycle marketing workflow failed for order_id=%s", order_id)
        _fail_run(run, exc)
        return run


def handle_courier_status_webhook(
    *,
    tracking_id: str,
    event_status: str,
    payload: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Process inbound courier partner webhook events and sync order/shipment states."""
    shipment = CourierShipment.objects.select_related("order").filter(tracking_id=tracking_id).first()
    if not shipment:
        raise ValueError(f"Courier shipment with tracking_id '{tracking_id}' was not found.")

    normalized = (event_status or "").strip().upper()
    status_map = {
        "BOOKED": CourierShipment.Status.BOOKED,
        "PICKED_UP": CourierShipment.Status.PICKED_UP,
        "PICKEDUP": CourierShipment.Status.PICKED_UP,
        "IN_TRANSIT": CourierShipment.Status.IN_TRANSIT,
        "INTRANSIT": CourierShipment.Status.IN_TRANSIT,
        "SHIPPED": CourierShipment.Status.IN_TRANSIT,
        "DELIVERED": CourierShipment.Status.DELIVERED,
        "RETURNED": CourierShipment.Status.RETURNED,
        "CANCELLED": CourierShipment.Status.CANCELLED,
    }
    mapped_status = status_map.get(normalized)
    if not mapped_status:
        raise ValueError(f"Unsupported courier event status '{event_status}'.")

    history = list(shipment.webhook_history or [])
    history.append(
        {
            "event": mapped_status,
            "received_at": timezone.now().isoformat(),
            "payload": payload or {},
        }
    )
    shipment.status = mapped_status
    shipment.webhook_history = history
    update_fields = ["status", "webhook_history", "updated_at"]

    order = shipment.order
    if mapped_status in (CourierShipment.Status.PICKED_UP, CourierShipment.Status.IN_TRANSIT):
        if order.fulfillment in ("pending", "confirmed", "processing"):
            order.fulfillment = "shipped"
            order.save(update_fields=["fulfillment"])
    elif mapped_status == CourierShipment.Status.DELIVERED:
        shipment.delivered_at = timezone.now()
        update_fields.append("delivered_at")
        if order.fulfillment != "delivered":
            order.fulfillment = "delivered"
            order.save(update_fields=["fulfillment"])
    elif mapped_status in (CourierShipment.Status.RETURNED, CourierShipment.Status.CANCELLED):
        if order.fulfillment != "cancelled":
            order.fulfillment = "cancelled"
            order.save(update_fields=["fulfillment"])

    shipment.save(update_fields=update_fields)

    lifecycle_run = None
    if mapped_status == CourierShipment.Status.DELIVERED:
        lifecycle_run = run_lifecycle_marketing_workflow(order.id)

    return {
        "tracking_id": shipment.tracking_id,
        "shipment_status": shipment.status,
        "order_id": order.id,
        "order_fulfillment": order.fulfillment,
        "awaiting_cod_settlement": bool(
            shipment.is_cod and shipment.status == CourierShipment.Status.DELIVERED and not shipment.cod_settled
        ),
        "lifecycle_workflow_id": str(lifecycle_run.id) if lifecycle_run else None,
    }


def process_zoho_inbound_email(log_id: str) -> InboundEmailLog:
    """
    Push-and-Fetch worker for Zoho Mail Filter Deluge webhooks.
    Fetches full email body & PDF/image attachments via Zoho Mail REST API, extracts structured
    supplier invoice details via Gemini AI (with regex fallback), creates a WAITING_APPROVAL
    VendorBill + WorkflowRun, and notifies the admin via HITL escalation alert.
    """
    close_old_connections()
    log_entry = InboundEmailLog.objects.get(pk=log_id)
    log_entry.status = InboundEmailLog.Status.PROCESSING
    log_entry.save(update_fields=["status", "updated_at"])

    run, _ = WorkflowRun.objects.get_or_create(
        event_key=f"zoho_inbound:{log_entry.message_id}",
        defaults={
            "workflow_name": "zoho_inbound_bill_ingestion",
            "department": WorkflowRun.Department.EMAIL,
            "status": WorkflowRun.Status.RUNNING,
            "completed_steps": [],
            "context": {"inbound_log_id": str(log_entry.id), "message_id": log_entry.message_id},
        },
    )

    try:
        zoho = ZohoMailClient()
        content_text = ""
        attachments = []
        attachment_bytes = None
        attachment_mime = "application/pdf"
        attachment_name = ""

        if "fetch_zoho_message" not in (run.completed_steps or []):
            if zoho.is_configured and log_entry.folder_id:
                msg_data = zoho.get_message_content(log_entry.folder_id, log_entry.message_id)
                content_text = str(msg_data.get("content") or msg_data.get("summary") or "")
                attachments = zoho.get_attachment_info(log_entry.folder_id, log_entry.message_id)
                for att in attachments:
                    att_id = att.get("attachmentId")
                    att_name = str(att.get("attachmentName") or "")
                    lower = att_name.lower()
                    if att_id and (lower.endswith(".pdf") or lower.endswith(".png") or lower.endswith(".jpg") or lower.endswith(".jpeg")):
                        try:
                            attachment_bytes = zoho.download_attachment(
                                log_entry.folder_id, log_entry.message_id, str(att_id)
                            )
                            attachment_name = att_name
                            attachment_mime = (
                                "application/pdf"
                                if lower.endswith(".pdf")
                                else ("image/png" if lower.endswith(".png") else "image/jpeg")
                            )
                            break
                        except Exception:
                            logger.warning("Could not download Zoho attachment %s", att_id)
            else:
                raw = log_entry.raw_payload or {}
                content_text = str(raw.get("content") or raw.get("body") or raw.get("subject") or "")
                attachments = raw.get("attachments") if isinstance(raw.get("attachments"), list) else []

            log_entry.fetched_content_preview = content_text[:4000]
            log_entry.attachments = attachments
            log_entry.save(update_fields=["fetched_content_preview", "attachments", "updated_at"])
            _mark_step_complete(
                run,
                "fetch_zoho_message",
                {
                    "attachment_count": len(attachments),
                    "zoho_live_fetch": bool(zoho.is_configured and log_entry.folder_id),
                    "downloaded_attachment": attachment_name,
                },
            )

        if "create_draft_vendor_bill" not in (run.completed_steps or []):
            combined_text = f"From: {log_entry.sender}\nSubject: {log_entry.subject}\n\n{log_entry.fetched_content_preview}"
            extracted = extract_vendor_bill_with_ai(
                text_content=combined_text,
                file_bytes=attachment_bytes,
                mime_type=attachment_mime,
                filename=attachment_name,
            )

            seed_default_chart_of_accounts()
            suggested_code = extracted.get("suggested_account_code") or "5200"
            expense_acc = Account.objects.filter(code=suggested_code).first() or Account.objects.filter(code="5200").first()

            bill_num = (extracted.get("bill_number") or f"ZOHO-{log_entry.message_id[-12:]}")[:80]
            if VendorBill.objects.filter(bill_number=bill_num).exists():
                bill_num = f"{bill_num[:65]}-{log_entry.message_id[-8:]}"[:80]

            sender_fallback = (log_entry.sender or "Zoho Supplier").split("<")[0].strip() or "Zoho Supplier"
            vendor_name = (extracted.get("vendor_name") or sender_fallback)[:160]
            email_match = re.search(r"[\w.+-]+@[\w-]+\.[\w.-]+", log_entry.sender or "")
            vendor_email = email_match.group(0) if email_match else ""

            try:
                parsed_bill_date = date.fromisoformat(extracted["bill_date"])
            except Exception:
                parsed_bill_date = timezone.localdate()
            try:
                parsed_due_date = date.fromisoformat(extracted["due_date"])
            except Exception:
                parsed_due_date = parsed_bill_date + timedelta(days=30)

            parsed_amount = Decimal(str(extracted.get("total_amount") or "0.00")).quantize(Decimal("0.01"))

            bill, _ = VendorBill.objects.get_or_create(
                bill_number=bill_num,
                defaults={
                    "vendor_name": vendor_name,
                    "vendor_email": vendor_email,
                    "bill_date": parsed_bill_date,
                    "due_date": parsed_due_date,
                    "total_amount": parsed_amount,
                    "currency": str(extracted.get("currency") or "LKR")[:10],
                    "expense_account": expense_acc,
                    "status": VendorBill.Status.WAITING_APPROVAL,
                    "source_email_message_id": log_entry.message_id,
                    "attachment_metadata": log_entry.attachments,
                    "notes": (
                        f"AI Extraction ({extracted.get('extraction_method')}, confidence {extracted.get('confidence')}): "
                        f"{extracted.get('summary_notes') or log_entry.subject}\n\n"
                        f"{log_entry.fetched_content_preview[:600]}"
                    ),
                },
            )
            log_entry.vendor_bill = bill
            log_entry.workflow_run = run
            log_entry.status = InboundEmailLog.Status.PROCESSED
            log_entry.save(update_fields=["vendor_bill", "workflow_run", "status", "updated_at"])
            _mark_step_complete(
                run,
                "create_draft_vendor_bill",
                {
                    "vendor_bill_id": str(bill.id),
                    "bill_number": bill.bill_number,
                    "parsed_amount_lkr": str(bill.total_amount),
                    "extraction_method": extracted.get("extraction_method"),
                    "confidence": extracted.get("confidence"),
                },
            )

            send_hitl_escalation_alert(
                title=f"Supplier Bill Ready for HITL Approval: {bill.bill_number}",
                summary=(
                    f"Vendor: <b>{html.escape(bill.vendor_name)}</b><br/>"
                    f"Extracted Amount: <b>Rs. {bill.total_amount}</b> ({extracted.get('extraction_method')})<br/>"
                    f"Suggested Account: {expense_acc.code if expense_acc else '5200'}"
                ),
                department="EMAIL",
                event_key=run.event_key,
            )

        run.status = WorkflowRun.Status.WAITING_APPROVAL
        run.save(update_fields=["status", "updated_at"])
        return log_entry
    except Exception as exc:
        logger.exception("Failed processing Zoho inbound email log_id=%s", log_id)
        log_entry.status = InboundEmailLog.Status.FAILED
        log_entry.error_message = str(exc)[:1000]
        log_entry.save(update_fields=["status", "error_message", "updated_at"])
        _fail_run(run, exc)
        return log_entry


def dispatch_zoho_inbound_email_async(log_id: str):
    """Enqueue inbound Zoho REST fetch into the durable PostgreSQL BackgroundJob queue."""
    enqueue_job(
        job_type="zoho_inbound_email",
        payload={"log_id": str(log_id)},
        idempotency_key=f"zoho_inbound_email:{log_id}",
        max_attempts=4,
    )


def run_daily_ops_cron(*, actor=None, low_stock_threshold: int = 5, overdue_cod_days: int = 5) -> WorkflowRun:
    """
    Company Admin & Operations daily/month-end scheduled workflow:
      1. recover_stale_jobs        — reclaims interrupted BackgroundJobs & stale AI video jobs
      2. scan_low_stock            — flags products at or below reorder threshold
      3. draft_low_stock_pos       — auto-drafts WAITING_APPROVAL Supplier POs for HITL review
      4. flag_overdue_cod          — detects delivered COD shipments unsettled beyond SLA
      5. flag_unpaid_vendor_bills  — lists pending & overdue supplier bills
      6. run_replenishment_emails  — dispatches due 6-month customer replenishment reminders
      7. generate_finance_snapshot — captures Trial Balance, P&L, and Balance Sheet summary
    """
    from app.product.models import Product

    today = timezone.localdate()
    run, created = WorkflowRun.objects.get_or_create(
        event_key=f"daily_ops:{today.isoformat()}",
        defaults={
            "workflow_name": "daily_ops_audit",
            "department": WorkflowRun.Department.OPERATIONS,
            "status": WorkflowRun.Status.RUNNING,
            "completed_steps": [],
            "context": {"run_date": today.isoformat()},
        },
    )
    if not created:
        run.status = WorkflowRun.Status.RUNNING
        run.completed_steps = []
        run.save(update_fields=["status", "completed_steps", "updated_at"])

    try:
        seed_default_chart_of_accounts()

        recovery = recover_stale_jobs()
        _mark_step_complete(run, "recover_stale_jobs", {"recovery": recovery})

        low_stock_qs = Product.objects.filter(stock_quantity__lte=low_stock_threshold).order_by("stock_quantity")[:50]
        low_stock_items = [
            {
                "id": p.id,
                "sku": p.sku,
                "title": p.title,
                "stock_quantity": p.stock_quantity,
            }
            for p in low_stock_qs
        ]
        _mark_step_complete(
            run,
            "scan_low_stock",
            {
                "low_stock_threshold": low_stock_threshold,
                "low_stock_count": len(low_stock_items),
                "low_stock_items": low_stock_items[:20],
            },
        )

        drafted_pos = draft_low_stock_purchase_orders(low_stock_items, run_date=today)
        _mark_step_complete(
            run,
            "draft_low_stock_pos",
            {
                "drafted_po_count": len(drafted_pos),
                "drafted_po_numbers": [po.po_number for po in drafted_pos],
            },
        )

        cutoff = timezone.now() - timedelta(days=overdue_cod_days)
        overdue_cod_qs = CourierShipment.objects.filter(
            is_cod=True,
            cod_settled=False,
            status=CourierShipment.Status.DELIVERED,
            delivered_at__lte=cutoff,
        )
        all_unsettled_cod = CourierShipment.objects.filter(
            is_cod=True,
            cod_settled=False,
        ).exclude(status=CourierShipment.Status.CANCELLED)

        overdue_cod = [
            {
                "shipment_id": str(s.id),
                "order_id": s.order_id,
                "tracking_id": s.tracking_id,
                "cod_amount_lkr": str(s.cod_amount),
                "delivered_at": s.delivered_at.isoformat() if s.delivered_at else None,
            }
            for s in overdue_cod_qs[:25]
        ]
        _mark_step_complete(
            run,
            "flag_overdue_cod",
            {
                "overdue_cod_count": len(overdue_cod),
                "total_unsettled_cod_count": all_unsettled_cod.count(),
                "overdue_cod_items": overdue_cod,
            },
        )

        unpaid_bills_qs = VendorBill.objects.filter(
            status__in=[VendorBill.Status.WAITING_APPROVAL, VendorBill.Status.APPROVED]
        )
        unpaid_bills = [
            {
                "bill_id": str(b.id),
                "bill_number": b.bill_number,
                "vendor_name": b.vendor_name,
                "total_amount": str(b.total_amount),
                "status": b.status,
                "due_date": b.due_date.isoformat() if b.due_date else None,
            }
            for b in unpaid_bills_qs[:25]
        ]
        _mark_step_complete(
            run,
            "flag_unpaid_vendor_bills",
            {
                "unpaid_bills_count": unpaid_bills_qs.count(),
                "unpaid_bills": unpaid_bills,
            },
        )

        replenish_res = process_due_replenishment_reminders()
        _mark_step_complete(run, "run_replenishment_emails", {"replenishment": replenish_res})

        tb = compute_trial_balance()
        pnl = compute_profit_and_loss()
        bs = compute_balance_sheet()
        _mark_step_complete(
            run,
            "generate_finance_snapshot",
            {
                "trial_balance_balanced": tb["is_balanced"],
                "total_revenue_lkr": pnl["total_revenue"],
                "total_expenses_lkr": pnl["total_expenses"],
                "net_profit_lkr": pnl["net_profit"],
                "total_assets_lkr": bs["total_assets"],
                "total_liabilities_lkr": bs["total_liabilities"],
                "triggered_by": getattr(actor, "username", "system"),
            },
        )

        run.status = WorkflowRun.Status.COMPLETED
        run.save(update_fields=["status", "updated_at"])
        return run
    except Exception as exc:
        logger.exception("Daily ops cron workflow failed")
        _fail_run(run, exc)
        return run


def approve_workflow_run(run: WorkflowRun, *, actor=None) -> WorkflowRun:
    """Resume a WAITING_APPROVAL workflow run after admin sign-off."""
    if run.status != WorkflowRun.Status.WAITING_APPROVAL:
        return run

    if run.workflow_name == "zoho_inbound_bill_ingestion":
        bill_id = (run.context or {}).get("vendor_bill_id")
        if bill_id:
            bill = VendorBill.objects.filter(pk=bill_id).first()
            if bill and bill.total_amount > ZERO and bill.status != VendorBill.Status.APPROVED:
                post_vendor_bill_approval_journal(bill, created_by=actor)
                _mark_step_complete(run, "post_vendor_bill_ap", {"ap_posted": True})

    if run.workflow_name == "order_refund_hitl":
        from accounting.models import RefundRequest
        from accounting.services.automation_extensions import approve_refund_request

        refund = RefundRequest.objects.filter(workflow_run=run).first()
        if refund:
            approve_refund_request(refund, actor=actor)
            _mark_step_complete(run, "post_refund_journal", {"refund_number": refund.refund_number})

    run.status = WorkflowRun.Status.COMPLETED
    run.approved_by = actor
    run.approved_at = timezone.now()
    run.save(update_fields=["status", "approved_by", "approved_at", "updated_at"])
    return run


def reject_workflow_run(run: WorkflowRun, *, actor=None, reason: str = "") -> WorkflowRun:
    ctx = dict(run.context or {})
    if reason:
        ctx["rejection_reason"] = reason
    if run.workflow_name == "zoho_inbound_bill_ingestion":
        bill_id = ctx.get("vendor_bill_id")
        if bill_id:
            VendorBill.objects.filter(pk=bill_id).update(status=VendorBill.Status.REJECTED)
    if run.workflow_name == "order_refund_hitl":
        from accounting.models import RefundRequest
        from accounting.services.automation_extensions import reject_refund_request

        refund = RefundRequest.objects.filter(workflow_run=run).first()
        if refund:
            reject_refund_request(refund, actor=actor, reason=reason)

    run.status = WorkflowRun.Status.REJECTED
    run.approved_by = actor
    run.approved_at = timezone.now()
    run.context = ctx
    run.save(update_fields=["status", "approved_by", "approved_at", "context", "updated_at"])
    return run


def retry_workflow_run(run: WorkflowRun, *, actor=None) -> WorkflowRun:
    """Retry a failed or incomplete workflow from its last saved checkpoint."""
    ctx = run.context or {}
    if run.workflow_name == "order_fulfillment" and ctx.get("order_id"):
        return run_order_fulfillment_workflow(int(ctx["order_id"]), actor=actor)
    if run.workflow_name == "lifecycle_post_delivery" and ctx.get("order_id"):
        return run_lifecycle_marketing_workflow(int(ctx["order_id"]))
    if run.workflow_name == "daily_ops_audit":
        return run_daily_ops_cron(actor=actor)
    if run.workflow_name == "zoho_inbound_bill_ingestion" and ctx.get("inbound_log_id"):
        process_zoho_inbound_email(ctx["inbound_log_id"])
        run.refresh_from_db()
        return run
    return run
