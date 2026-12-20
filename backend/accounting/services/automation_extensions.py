import csv
import html
import io
import logging
import os
from datetime import date
from decimal import Decimal
from typing import Any, Dict, List, Optional

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from accounting.models import (
    CourierShipment,
    JournalEntry,
    PurchaseOrder,
    RefundRequest,
    ReplenishmentSchedule,
    TaxInvoice,
    WorkflowRun,
)
from accounting.services.ledger_service import (
    ZERO,
    extract_order_financials,
    post_balanced_journal,
    post_cod_settlement_journal,
    seed_default_chart_of_accounts,
)
from integrations.zoho_mail import ZohoMailClient

logger = logging.getLogger(__name__)

DEFAULT_REFUND_HITL_THRESHOLD_LKR = Decimal(
    os.environ.get("REFUND_HITL_THRESHOLD_LKR", "10000.00")
)
COD_FEE_TOLERANCE_LKR = Decimal("150.00")


def send_hitl_escalation_alert(
    *,
    title: str,
    summary: str,
    department: str = "OPERATIONS",
    event_key: str = "",
) -> Dict[str, Any]:
    """Dispatch an email alert to the Logivis admin whenever a workflow needs HITL sign-off or fails."""
    admin_url = (
        os.environ.get("FRONTEND_BASE_URL") or "https://www.logivis.com"
    ).rstrip("/") + "/admin/accounting"
    body = (
        f"<h3>{html.escape(title)}</h3>"
        f"<p><b>Department:</b> {html.escape(department)}</p>"
        f"{f'<p><b>Event Key:</b> <code>{html.escape(event_key)}</code></p>' if event_key else ''}"
        f"<p>{summary}</p>"
        f"<p><a href='{admin_url}'>Open Logivis Accounting &amp; Workflow Approval Queue</a></p>"
    )
    try:
        return ZohoMailClient().send_admin_alert(subject=title, html_content=body)
    except Exception as exc:
        logger.warning("Failed sending HITL escalation alert: %s", exc)
        return {"error": str(exc)}


def draft_low_stock_purchase_orders(
    low_stock_items: List[Dict[str, Any]],
    *,
    run_date: Optional[date] = None,
    target_stock_level: int = 15,
) -> List[PurchaseOrder]:
    """
    Group low-stock products by mapped SupplierProfile (via workflows.SupplierInventory)
    and auto-draft idempotent WAITING_APPROVAL PurchaseOrder records for HITL review.
    """
    from app.product.models import Product
    from workflows.models import SupplierInventory

    if not low_stock_items:
        return []

    today = run_date or timezone.localdate()
    product_ids = [int(i["id"]) for i in low_stock_items if i.get("id")]
    products = {p.id: p for p in Product.objects.filter(id__in=product_ids)}
    inventories = {
        inv.product_id: inv
        for inv in SupplierInventory.objects.select_related("supplier__user").filter(
            product_id__in=product_ids
        )
    }

    grouped: Dict[str, Dict[str, Any]] = {}
    for item in low_stock_items:
        pid = int(item["id"])
        product = products.get(pid)
        if not product:
            continue
        inv = inventories.get(pid)
        if inv and inv.supplier:
            key = f"SUP-{inv.supplier.id}"
            sup_name = inv.supplier.shop_name
            sup_email = getattr(inv.supplier.user, "email", "") or ""
            sup_profile = inv.supplier
            unit_cost = Decimal(str(inv.cost_price or "0.00")).quantize(Decimal("0.01"))
        else:
            key = "GENERAL"
            sup_name = "Logivis Preferred Parts Distributor"
            sup_email = (os.environ.get("DEFAULT_SUPPLIER_EMAIL") or "").strip()
            sup_profile = None
            base_price = Decimal(str(product.price or "0.00"))
            unit_cost = (base_price * Decimal("0.65")).quantize(Decimal("0.01"))

        current_qty = max(0, int(product.stock_quantity or 0))
        order_qty = max(5, target_stock_level - current_qty)
        line_total = (unit_cost * order_qty).quantize(Decimal("0.01"))

        bucket = grouped.setdefault(
            key,
            {
                "supplier_name": sup_name,
                "supplier_email": sup_email,
                "supplier_profile": sup_profile,
                "items": [],
                "total": ZERO,
            },
        )
        bucket["items"].append(
            {
                "product_id": product.id,
                "sku": product.sku or f"SKU-{product.id}",
                "title": product.title,
                "current_stock": current_qty,
                "qty": order_qty,
                "unit_cost_lkr": str(unit_cost),
                "line_total_lkr": str(line_total),
            }
        )
        bucket["total"] = (bucket["total"] + line_total).quantize(Decimal("0.01"))

    created_pos: List[PurchaseOrder] = []
    for key, bucket in grouped.items():
        po_number = f"PO-{today.strftime('%Y%m%d')}-{key}"[:60]
        po, created = PurchaseOrder.objects.get_or_create(
            po_number=po_number,
            defaults={
                "supplier_name": bucket["supplier_name"][:160],
                "supplier_email": bucket["supplier_email"][:254],
                "supplier_profile": bucket["supplier_profile"],
                "status": PurchaseOrder.Status.WAITING_APPROVAL,
                "items": bucket["items"],
                "total_amount": bucket["total"],
                "notes": f"Auto-drafted by Daily Ops Audit on {today.isoformat()} for low-stock SKUs.",
            },
        )
        if created:
            created_pos.append(po)

    if created_pos:
        send_hitl_escalation_alert(
            title=f"{len(created_pos)} Low-Stock Purchase Order(s) Awaiting Approval",
            summary=(
                f"Daily Ops detected {len(low_stock_items)} low-stock SKU(s) and drafted "
                f"{len(created_pos)} supplier Purchase Order(s) for HITL review."
            ),
            department="OPERATIONS",
            event_key=f"daily_po:{today.isoformat()}",
        )

    return created_pos


def approve_and_send_purchase_order(po: PurchaseOrder, *, actor=None) -> PurchaseOrder:
    """Human-in-the-loop approval of a supplier PO: emails formatted PO via Zoho Mail and marks SENT."""
    if po.status in (PurchaseOrder.Status.CANCELLED, PurchaseOrder.Status.RECEIVED):
        raise ValidationError(f"Purchase order in status {po.status} cannot be approved/sent.")

    rows_html = "".join(
        f"<tr><td>{html.escape(str(i.get('sku', '')))}</td>"
        f"<td>{html.escape(str(i.get('title', '')))}</td>"
        f"<td>{i.get('qty', 1)}</td>"
        f"<td>Rs. {i.get('unit_cost_lkr', '0.00')}</td>"
        f"<td>Rs. {i.get('line_total_lkr', '0.00')}</td></tr>"
        for i in (po.items or [])
    )

    msg_id = po.zoho_message_id
    if po.supplier_email:
        res = ZohoMailClient().send_email(
            to_address=po.supplier_email,
            subject=f"Purchase Order {po.po_number} — Logivis Automotive",
            html_content=(
                f"<h2>Purchase Order: {html.escape(po.po_number)}</h2>"
                f"<p>Dear {html.escape(po.supplier_name)},</p>"
                f"<p>Please confirm availability and dispatch timeline for the items below:</p>"
                f"<table border='1' cellpadding='6' cellspacing='0'>"
                f"<tr><th>SKU</th><th>Product</th><th>Qty</th><th>Unit Cost</th><th>Total</th></tr>"
                f"{rows_html}</table>"
                f"<p><b>Estimated Total: Rs. {po.total_amount}</b></p>"
                f"<p>{html.escape(po.notes or '')}</p>"
                f"<p>Logivis Automotive Procurement | 077 3700 121</p>"
            ),
            allow_dry_run=True,
        )
        msg_id = str(res.get("messageId") or "")[:140]

    po.status = PurchaseOrder.Status.SENT
    po.zoho_message_id = msg_id
    po.approved_by = actor
    po.approved_at = timezone.now()
    po.sent_at = timezone.now()
    po.save(
        update_fields=[
            "status",
            "zoho_message_id",
            "approved_by",
            "approved_at",
            "sent_at",
            "updated_at",
        ]
    )
    return po


def receive_purchase_order(po: PurchaseOrder, *, actor=None) -> PurchaseOrder:
    """
    Mark a SENT PO as RECEIVED: atomically increments Product.stock_quantity
    and posts Debit 1200 Inventory / Credit 2000 Accounts Payable.
    """
    from app.product.models import Product

    if po.status == PurchaseOrder.Status.RECEIVED and po.inventory_journal_entry_id:
        return po
    if po.status == PurchaseOrder.Status.CANCELLED:
        raise ValidationError("Cancelled purchase orders cannot be received.")

    seed_default_chart_of_accounts()
    amount = Decimal(str(po.total_amount or "0.00")).quantize(Decimal("0.01"))

    with transaction.atomic():
        for item in po.items or []:
            pid = item.get("product_id")
            qty = int(item.get("qty") or 0)
            if pid and qty > 0:
                product = Product.objects.select_for_update().filter(id=pid).first()
                if product:
                    product.stock_quantity = (product.stock_quantity or 0) + qty
                    product.save(update_fields=["stock_quantity"])

        entry = None
        if amount > ZERO:
            entry, _ = post_balanced_journal(
                reference=f"PO-RCV-{po.po_number}"[:64],
                entry_date=timezone.localdate(),
                description=f"Inventory Received — {po.po_number} ({po.supplier_name})",
                source_model="PurchaseOrder",
                source_id=str(po.id),
                created_by=actor,
                lines=[
                    {
                        "account_code": "1200",
                        "debit": amount,
                        "credit": ZERO,
                        "memo": f"Stock received from {po.supplier_name} ({po.po_number})",
                    },
                    {
                        "account_code": "2000",
                        "debit": ZERO,
                        "credit": amount,
                        "memo": f"Accounts payable for {po.po_number}",
                    },
                ],
            )

        po.inventory_journal_entry = entry
        po.status = PurchaseOrder.Status.RECEIVED
        po.received_at = timezone.now()
        po.save(update_fields=["inventory_journal_entry", "status", "received_at", "updated_at"])
        return po


def _post_refund_journal(refund: RefundRequest, *, actor=None) -> JournalEntry:
    seed_default_chart_of_accounts()
    order = refund.order
    fin = extract_order_financials(order)
    shipment = CourierShipment.objects.filter(order=order).first()
    # Credit 1020 COD Receivable if COD hasn't settled yet; otherwise credit 1010 Operating Bank
    credit_code = "1020" if (fin["is_cod"] and (not shipment or not shipment.cod_settled)) else "1010"

    with transaction.atomic():
        entry, _ = post_balanced_journal(
            reference=f"REFUND-{refund.refund_number}"[:64],
            entry_date=timezone.localdate(),
            description=f"Refund {refund.refund_number} for Order #{order.id}",
            source_model="Refund",
            source_id=str(refund.id),
            created_by=actor,
            lines=[
                {
                    "account_code": "4100",
                    "debit": refund.amount_lkr,
                    "credit": ZERO,
                    "memo": f"Sales return/refund for Order #{order.id}: {refund.reason[:120]}",
                },
                {
                    "account_code": credit_code,
                    "debit": ZERO,
                    "credit": refund.amount_lkr,
                    "memo": f"{'Cancel COD receivable' if credit_code == '1020' else 'Bank refund'} for Order #{order.id}",
                },
            ],
        )
        refund.reversal_journal_entry = entry
        refund.status = RefundRequest.Status.PROCESSED
        refund.approved_by = actor
        refund.approved_at = timezone.now()
        refund.save(
            update_fields=[
                "reversal_journal_entry",
                "status",
                "approved_by",
                "approved_at",
                "updated_at",
            ]
        )
        TaxInvoice.objects.filter(order=order).update(
            payment_status=TaxInvoice.PaymentStatus.REFUNDED,
            updated_at=timezone.now(),
        )
        if refund.workflow_run_id:
            WorkflowRun.objects.filter(pk=refund.workflow_run_id).update(
                status=WorkflowRun.Status.COMPLETED,
                approved_by=actor,
                approved_at=timezone.now(),
                updated_at=timezone.now(),
            )
        return entry


def create_refund_request(
    order,
    *,
    amount_lkr: Optional[Decimal] = None,
    reason: str = "",
    requested_by=None,
) -> RefundRequest:
    """
    Create a refund request with automatic HITL policy:
      - amount <= REFUND_HITL_THRESHOLD_LKR (default Rs. 10,000): auto-approved & reversed immediately.
      - amount > threshold: pauses at WAITING_APPROVAL + sends HITL escalation email.
    """
    fin = extract_order_financials(order)
    amount = (
        Decimal(str(amount_lkr)).quantize(Decimal("0.01"))
        if amount_lkr not in (None, "")
        else fin["total_amount"]
    )
    if amount <= ZERO:
        raise ValidationError("Refund amount must be greater than zero.")

    refund_num = f"RFD-ORD-{order.id}"
    existing = RefundRequest.objects.filter(refund_number=refund_num).first()
    if existing:
        return existing

    from accounting.services.credentials_service import get_automation_settings

    threshold = get_automation_settings()["refund_hitl_threshold_lkr"]
    auto_approve = amount <= threshold

    wf_run, _ = WorkflowRun.objects.get_or_create(
        event_key=f"order_refund:{order.id}",
        defaults={
            "workflow_name": "order_refund_hitl",
            "department": WorkflowRun.Department.FINANCE,
            "status": WorkflowRun.Status.RUNNING if auto_approve else WorkflowRun.Status.WAITING_APPROVAL,
            "completed_steps": ["validate_refund"],
            "context": {
                "order_id": order.id,
                "amount_lkr": str(amount),
                "threshold_lkr": str(threshold),
                "reason": reason,
            },
        },
    )

    refund = RefundRequest.objects.create(
        order=order,
        refund_number=refund_num,
        amount_lkr=amount,
        reason=(reason or "Order cancellation / customer refund")[:500],
        is_auto_approved=auto_approve,
        status=RefundRequest.Status.APPROVED if auto_approve else RefundRequest.Status.WAITING_APPROVAL,
        workflow_run=wf_run,
        requested_by=requested_by,
    )

    if auto_approve:
        _post_refund_journal(refund, actor=requested_by)
    else:
        send_hitl_escalation_alert(
            title=f"High-Value Refund Approval Needed: Order #{order.id} (Rs. {amount})",
            summary=(
                f"Refund <b>{refund.refund_number}</b> for Rs. {amount} exceeds the auto-approval "
                f"threshold of Rs. {threshold}. Reason: {html.escape(refund.reason)}"
            ),
            department="FINANCE",
            event_key=wf_run.event_key,
        )

    return refund


def approve_refund_request(refund: RefundRequest, *, actor=None) -> RefundRequest:
    if refund.status == RefundRequest.Status.PROCESSED:
        return refund
    if refund.status == RefundRequest.Status.REJECTED:
        raise ValidationError("Rejected refund requests cannot be approved.")
    _post_refund_journal(refund, actor=actor)
    refund.refresh_from_db()
    return refund


def reject_refund_request(refund: RefundRequest, *, actor=None, reason: str = "") -> RefundRequest:
    if refund.status == RefundRequest.Status.PROCESSED:
        raise ValidationError("Processed refund requests cannot be rejected.")
    refund.status = RefundRequest.Status.REJECTED
    refund.approved_by = actor
    refund.approved_at = timezone.now()
    if reason:
        refund.reason = f"{refund.reason} | Rejected: {reason}"[:500]
    refund.save(update_fields=["status", "approved_by", "approved_at", "reason", "updated_at"])
    if refund.workflow_run_id:
        WorkflowRun.objects.filter(pk=refund.workflow_run_id).update(
            status=WorkflowRun.Status.REJECTED,
            approved_by=actor,
            approved_at=timezone.now(),
            updated_at=timezone.now(),
        )
    return refund


def reconcile_cod_csv_statement(csv_text: str, *, actor=None) -> Dict[str, Any]:
    """
    Batch-reconcile a courier COD remittance CSV (`tracking_id,cod_collected,courier_fee`):
      - Exact COD match & fee within tolerance (<= Rs. 150 variance) -> auto-settled into 1010 + 5100.
      - Mismatches / unknown tracking IDs -> flagged in a WAITING_APPROVAL WorkflowRun for HITL review.
    """
    reader = csv.DictReader(io.StringIO((csv_text or "").strip()))
    if not reader.fieldnames:
        raise ValidationError("CSV must include a header row: tracking_id,cod_collected,courier_fee")

    auto_settled: List[Dict[str, Any]] = []
    discrepancies: List[Dict[str, Any]] = []
    already_settled: List[Dict[str, Any]] = []

    for row_num, raw in enumerate(reader, start=2):
        norm = {str(k or "").strip().lower(): str(v or "").strip() for k, v in raw.items()}
        tracking_id = norm.get("tracking_id") or norm.get("waybill_no") or norm.get("waybill") or ""
        if not tracking_id:
            continue

        try:
            collected = Decimal(
                (norm.get("cod_collected") or norm.get("cod_amount") or norm.get("amount") or "0").replace(",", "")
            ).quantize(Decimal("0.01"))
            fee = Decimal(
                (norm.get("courier_fee") or norm.get("fee") or norm.get("delivery_fee") or "0").replace(",", "")
            ).quantize(Decimal("0.01"))
        except Exception:
            discrepancies.append(
                {"row": row_num, "tracking_id": tracking_id, "issue": "Invalid numeric amount or fee"}
            )
            continue

        shipment = CourierShipment.objects.filter(tracking_id=tracking_id).first()
        if not shipment:
            discrepancies.append(
                {"row": row_num, "tracking_id": tracking_id, "issue": "Tracking ID not found in system"}
            )
            continue

        if not shipment.is_cod:
            discrepancies.append(
                {"row": row_num, "tracking_id": tracking_id, "issue": "Shipment is marked prepaid, not COD"}
            )
            continue

        if shipment.cod_settled:
            already_settled.append({"row": row_num, "tracking_id": tracking_id})
            continue

        expected_cod = Decimal(str(shipment.cod_amount or "0.00")).quantize(Decimal("0.01"))
        expected_fee = Decimal(str(shipment.courier_fee_lkr or "0.00")).quantize(Decimal("0.01"))
        fee_variance = abs(fee - expected_fee)

        if collected != expected_cod:
            discrepancies.append(
                {
                    "row": row_num,
                    "tracking_id": tracking_id,
                    "order_id": shipment.order_id,
                    "expected_cod": str(expected_cod),
                    "reported_cod": str(collected),
                    "reported_fee": str(fee),
                    "issue": f"COD mismatch: expected Rs. {expected_cod}, statement reported Rs. {collected}",
                }
            )
            continue

        if expected_fee > ZERO and fee_variance > COD_FEE_TOLERANCE_LKR:
            discrepancies.append(
                {
                    "row": row_num,
                    "tracking_id": tracking_id,
                    "order_id": shipment.order_id,
                    "expected_fee": str(expected_fee),
                    "reported_fee": str(fee),
                    "issue": f"Courier fee variance (Rs. {fee_variance}) exceeds Rs. {COD_FEE_TOLERANCE_LKR} tolerance",
                }
            )
            continue

        entry = post_cod_settlement_journal(shipment, courier_fee_lkr=fee, created_by=actor)
        auto_settled.append(
            {
                "row": row_num,
                "tracking_id": tracking_id,
                "order_id": shipment.order_id,
                "cod_amount": str(collected),
                "courier_fee": str(fee),
                "journal_reference": entry.reference,
            }
        )

    workflow_run = None
    if discrepancies:
        stamp = timezone.now().strftime("%Y%m%d%H%M%S")
        workflow_run = WorkflowRun.objects.create(
            event_key=f"cod_reconcile_discrepancy:{stamp}",
            workflow_name="cod_batch_reconciliation",
            department=WorkflowRun.Department.COURIER,
            status=WorkflowRun.Status.WAITING_APPROVAL,
            completed_steps=["parse_statement", "auto_settle_exact_matches"],
            context={
                "auto_settled_count": len(auto_settled),
                "discrepancies_count": len(discrepancies),
                "discrepancies": discrepancies[:50],
            },
        )
        send_hitl_escalation_alert(
            title=f"COD Statement Discrepancies Found ({len(discrepancies)} row(s))",
            summary=(
                f"Auto-settled {len(auto_settled)} exact COD match(es), but {len(discrepancies)} "
                f"row(s) had amount/fee mismatches and require manual reconciliation."
            ),
            department="COURIER",
            event_key=workflow_run.event_key,
        )

    return {
        "auto_settled_count": len(auto_settled),
        "already_settled_count": len(already_settled),
        "discrepancies_count": len(discrepancies),
        "auto_settled": auto_settled,
        "discrepancies": discrepancies,
        "workflow_run_id": str(workflow_run.id) if workflow_run else None,
    }


def process_due_replenishment_reminders() -> Dict[str, Any]:
    """Send 6-month replenishment emails for all due ReplenishmentSchedule entries."""
    today = timezone.localdate()
    due_qs = ReplenishmentSchedule.objects.filter(
        status=ReplenishmentSchedule.Status.SCHEDULED,
        send_after__lte=today,
    )[:50]

    sent_count = 0
    skipped_count = 0
    failed_count = 0
    zoho = ZohoMailClient()

    for sched in due_qs:
        if not sched.customer_email:
            sched.status = ReplenishmentSchedule.Status.SKIPPED
            sched.save(update_fields=["status", "updated_at"])
            skipped_count += 1
            continue

        items_list = "".join(
            f"<li>{html.escape(str(item))}</li>" for item in (sched.product_summary or [])
        ) or "<li>Your automotive maintenance essentials</li>"

        try:
            res = zoho.send_email(
                to_address=sched.customer_email,
                subject="Time for your 6-Month Vehicle Care Refresh — Logivis Automotive",
                html_content=(
                    f"<h3>Hi {html.escape(sched.customer_name)},</h3>"
                    f"<p>It has been 6 months since your Logivis order (#{sched.order_id}). "
                    f"Sri Lanka's tropical heat and monsoon rains wear down consumables fast!</p>"
                    f"<p>Consider refreshing:</p><ul>{items_list}</ul>"
                    f"<p>Shop genuine OEM &amp; detailing essentials at "
                    f"<a href='https://www.logivis.com/shop'>logivis.com/shop</a> "
                    f"or WhatsApp 077 3700 121 for instant fitment checks.</p>"
                ),
                allow_dry_run=True,
            )
            sched.status = ReplenishmentSchedule.Status.SENT
            sched.zoho_message_id = str(res.get("messageId") or "")[:140]
            sched.sent_at = timezone.now()
            sched.save(update_fields=["status", "zoho_message_id", "sent_at", "updated_at"])
            sent_count += 1
        except Exception:
            logger.exception("Failed sending replenishment reminder %s", sched.id)
            sched.status = ReplenishmentSchedule.Status.FAILED
            sched.save(update_fields=["status", "updated_at"])
            failed_count += 1

    return {
        "date": today.isoformat(),
        "sent_count": sent_count,
        "skipped_count": skipped_count,
        "failed_count": failed_count,
    }
