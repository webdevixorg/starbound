import hmac
import logging
import os
import uuid
from datetime import date, timedelta
from decimal import Decimal
from typing import Optional

from django.core.exceptions import ValidationError as DjangoValidationError
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from accounting.models import (
    Account,
    BackgroundJob,
    CourierShipment,
    InboundEmailLog,
    IntegrationSettings,
    JournalEntry,
    PurchaseOrder,
    RefundRequest,
    ReplenishmentSchedule,
    TaxInvoice,
    VendorBill,
    WorkflowRun,
)
from accounting.services.credentials_service import (
    get_automation_settings,
    get_courier_credentials,
    get_masked_integration_settings,
    get_zoho_credentials,
    resolve_zoho_region_urls,
)
from accounting.serializers import (
    AccountSerializer,
    BackgroundJobSerializer,
    CourierShipmentSerializer,
    InboundEmailLogSerializer,
    JournalEntryCreateSerializer,
    JournalEntrySerializer,
    PurchaseOrderSerializer,
    RefundRequestSerializer,
    ReplenishmentScheduleSerializer,
    TaxInvoiceSerializer,
    VendorBillSerializer,
    WorkflowRunSerializer,
)
from accounting.services.ai_bill_parser import extract_vendor_bill_with_ai
from accounting.services.automation_extensions import (
    approve_and_send_purchase_order,
    approve_refund_request,
    create_refund_request,
    process_due_replenishment_reminders,
    receive_purchase_order,
    reconcile_cod_csv_statement,
    reject_refund_request,
)
from accounting.services.invoice_service import (
    generate_order_tax_invoice,
    render_tax_invoice_pdf_bytes,
)
from accounting.services.job_queue import drain_due_jobs, recover_stale_jobs
from accounting.services.ledger_service import (
    compute_balance_sheet,
    compute_profit_and_loss,
    compute_trial_balance,
    post_balanced_journal,
    post_cod_settlement_journal,
    post_vendor_bill_approval_journal,
    post_vendor_bill_payment_journal,
    reverse_journal_entry,
    seed_default_chart_of_accounts,
)
from accounting.services.workflow_engine import (
    approve_workflow_run,
    dispatch_zoho_inbound_email_async,
    handle_courier_status_webhook,
    reject_workflow_run,
    retry_workflow_run,
    run_daily_ops_cron,
    run_order_fulfillment_workflow,
)
from ai_engine.permissions import IsAdminOrStaff
from integrations.zoho_mail import ZohoMailClient

logger = logging.getLogger(__name__)


def _parse_iso_date(value: Optional[str]) -> Optional[date]:
    if not value:
        return None
    try:
        return date.fromisoformat(value.strip())
    except ValueError:
        return None


def _err_msg(exc: Exception) -> str:
    if hasattr(exc, "messages") and exc.messages:
        return str(exc.messages[0])
    return str(exc)


class AccountViewSet(viewsets.ModelViewSet):
    queryset = Account.objects.all().order_by("code")
    serializer_class = AccountSerializer
    permission_classes = [IsAdminOrStaff]

    @action(detail=False, methods=["post"], url_path="seed")
    def seed(self, request):
        result = seed_default_chart_of_accounts()
        accounts = Account.objects.all().order_by("code")
        return Response(
            {
                **result,
                "accounts": AccountSerializer(accounts, many=True).data,
            },
            status=status.HTTP_200_OK,
        )


class JournalEntryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = JournalEntry.objects.prefetch_related("lines__account").select_related("created_by", "reversed_by")
    serializer_class = JournalEntrySerializer
    permission_classes = [IsAdminOrStaff]

    def get_queryset(self):
        qs = super().get_queryset()
        source_model = self.request.query_params.get("source_model")
        if source_model:
            qs = qs.filter(source_model=source_model)
        search = (self.request.query_params.get("q") or "").strip()
        if search:
            qs = qs.filter(reference__icontains=search) | qs.filter(description__icontains=search)
        return qs

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())[:200]
        return Response(self.get_serializer(queryset, many=True).data)

    def create(self, request):
        serializer = JournalEntryCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            entry, created = post_balanced_journal(
                reference=data["reference"],
                entry_date=data.get("date") or timezone.localdate(),
                description=data["description"],
                source_model=data.get("source_model") or "Manual",
                source_id=data.get("source_id") or "",
                lines=data["lines"],
                created_by=request.user,
            )
        except (DjangoValidationError, ValueError) as exc:
            return Response({"detail": _err_msg(exc)}, status=status.HTTP_400_BAD_REQUEST)

        entry = JournalEntry.objects.prefetch_related("lines__account").get(pk=entry.pk)
        return Response(
            {"created": created, "entry": JournalEntrySerializer(entry).data},
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="reverse")
    def reverse(self, request, pk=None):
        entry = self.get_object()
        reason = (request.data.get("reason") or "").strip()
        try:
            rev = reverse_journal_entry(entry, reason=reason, created_by=request.user)
        except (DjangoValidationError, ValueError) as exc:
            return Response({"detail": _err_msg(exc)}, status=status.HTTP_400_BAD_REQUEST)

        rev = JournalEntry.objects.prefetch_related("lines__account").get(pk=rev.pk)
        return Response(JournalEntrySerializer(rev).data, status=status.HTTP_201_CREATED)


class FinancialReportsAPIView(APIView):
    permission_classes = [IsAdminOrStaff]

    def get(self, request):
        seed_default_chart_of_accounts()
        date_from = _parse_iso_date(request.query_params.get("date_from"))
        date_to = _parse_iso_date(request.query_params.get("date_to"))

        trial_balance = compute_trial_balance(date_from=date_from, date_to=date_to)
        profit_and_loss = compute_profit_and_loss(date_from=date_from, date_to=date_to)
        balance_sheet = compute_balance_sheet(as_of=date_to)

        unsettled_cod_qs = CourierShipment.objects.filter(
            is_cod=True, cod_settled=False
        ).exclude(status=CourierShipment.Status.CANCELLED)
        unsettled_cod_total = sum(
            (s.cod_amount for s in unsettled_cod_qs), Decimal("0.00")
        ).quantize(Decimal("0.01"))

        pending_pos = PurchaseOrder.objects.filter(status=PurchaseOrder.Status.WAITING_APPROVAL).count()
        pending_refunds = RefundRequest.objects.filter(status=RefundRequest.Status.WAITING_APPROVAL).count()
        pending_bills = VendorBill.objects.filter(status=VendorBill.Status.WAITING_APPROVAL).count()
        waiting_wfs = WorkflowRun.objects.filter(status=WorkflowRun.Status.WAITING_APPROVAL).count()

        summary = {
            "accounts_count": Account.objects.filter(is_active=True).count(),
            "journal_entries_count": JournalEntry.objects.filter(is_posted=True).count(),
            "waiting_approvals_count": waiting_wfs + pending_bills + pending_pos + pending_refunds,
            "failed_workflows_count": WorkflowRun.objects.filter(status=WorkflowRun.Status.FAILED).count(),
            "unsettled_cod_count": unsettled_cod_qs.count(),
            "unsettled_cod_total_lkr": str(unsettled_cod_total),
            "pending_vendor_bills_count": VendorBill.objects.filter(
                status__in=[VendorBill.Status.DRAFT, VendorBill.Status.WAITING_APPROVAL, VendorBill.Status.APPROVED]
            ).count(),
            "pending_purchase_orders_count": pending_pos,
            "pending_refunds_count": pending_refunds,
            "pending_background_jobs_count": BackgroundJob.objects.filter(
                status__in=[BackgroundJob.Status.PENDING, BackgroundJob.Status.FAILED, BackgroundJob.Status.RUNNING]
            ).count(),
            "invoices_count": TaxInvoice.objects.count(),
        }

        return Response(
            {
                "date_from": date_from.isoformat() if date_from else None,
                "date_to": date_to.isoformat() if date_to else None,
                "summary": summary,
                "trial_balance": trial_balance,
                "profit_and_loss": profit_and_loss,
                "balance_sheet": balance_sheet,
            }
        )


class WorkflowRunViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = WorkflowRun.objects.select_related("approved_by").all()
    serializer_class = WorkflowRunSerializer
    permission_classes = [IsAdminOrStaff]

    def get_queryset(self):
        qs = super().get_queryset()
        status_filter = self.request.query_params.get("status")
        dept_filter = self.request.query_params.get("department")
        if status_filter:
            qs = qs.filter(status=status_filter)
        if dept_filter:
            qs = qs.filter(department=dept_filter)
        return qs

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())[:200]
        return Response(self.get_serializer(queryset, many=True).data)

    @action(detail=True, methods=["post"], url_path="approve")
    def approve(self, request, pk=None):
        run = self.get_object()
        try:
            updated = approve_workflow_run(run, actor=request.user)
        except (DjangoValidationError, ValueError) as exc:
            return Response({"detail": _err_msg(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(WorkflowRunSerializer(updated).data)

    @action(detail=True, methods=["post"], url_path="reject")
    def reject(self, request, pk=None):
        run = self.get_object()
        reason = (request.data.get("reason") or "").strip()
        updated = reject_workflow_run(run, actor=request.user, reason=reason)
        return Response(WorkflowRunSerializer(updated).data)

    @action(detail=True, methods=["post"], url_path="retry")
    def retry(self, request, pk=None):
        run = self.get_object()
        updated = retry_workflow_run(run, actor=request.user)
        return Response(WorkflowRunSerializer(updated).data)


class BackgroundJobViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = BackgroundJob.objects.all()
    serializer_class = BackgroundJobSerializer
    permission_classes = [IsAdminOrStaff]

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())[:100]
        return Response(self.get_serializer(queryset, many=True).data)

    @action(detail=False, methods=["post"], url_path="drain")
    def drain(self, request):
        res = drain_due_jobs(max_jobs=20, worker_id=f"admin-{request.user.username}"[:80])
        return Response(res, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"], url_path="requeue")
    def requeue(self, request, pk=None):
        job = self.get_object()
        job.status = BackgroundJob.Status.PENDING
        job.attempts = 0
        job.run_after = timezone.now()
        job.locked_at = None
        job.last_error = ""
        job.save(update_fields=["status", "attempts", "run_after", "locked_at", "last_error", "updated_at"])
        return Response(BackgroundJobSerializer(job).data)


class TriggerOrderFulfillmentAPIView(APIView):
    permission_classes = [IsAdminOrStaff]

    def post(self, request):
        order_id = request.data.get("order_id")
        if not order_id:
            return Response({"detail": "order_id is required."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            order_id_int = int(order_id)
        except (ValueError, TypeError):
            return Response({"detail": "order_id must be an integer."}, status=status.HTTP_400_BAD_REQUEST)

        run = run_order_fulfillment_workflow(order_id_int, actor=request.user)
        return Response(WorkflowRunSerializer(run).data, status=status.HTTP_200_OK)


class RunDailyOpsAPIView(APIView):
    permission_classes = [IsAdminOrStaff]

    def post(self, request):
        low_stock_threshold = int(request.data.get("low_stock_threshold") or 5)
        overdue_cod_days = int(request.data.get("overdue_cod_days") or 5)
        run = run_daily_ops_cron(
            actor=request.user,
            low_stock_threshold=low_stock_threshold,
            overdue_cod_days=overdue_cod_days,
        )
        return Response(WorkflowRunSerializer(run).data, status=status.HTTP_200_OK)


class VendorBillViewSet(viewsets.ModelViewSet):
    queryset = VendorBill.objects.select_related(
        "expense_account", "ap_journal_entry", "payment_journal_entry", "approved_by"
    ).all()
    serializer_class = VendorBillSerializer
    permission_classes = [IsAdminOrStaff]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get_queryset(self):
        qs = super().get_queryset()
        status_filter = self.request.query_params.get("status")
        if status_filter:
            qs = qs.filter(status=status_filter)
        return qs

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())[:200]
        return Response(self.get_serializer(queryset, many=True).data)

    @action(detail=False, methods=["post"], url_path="parse-document")
    def parse_document(self, request):
        """Upload a supplier PDF/image invoice or raw text -> Gemini extracts -> queues WAITING_APPROVAL VendorBill."""
        uploaded = request.FILES.get("file")
        raw_text = str(request.data.get("text") or "").strip()
        if not uploaded and not raw_text:
            return Response(
                {"detail": "Upload a supplier PDF/image file or provide invoice text."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        file_bytes = uploaded.read() if uploaded else None
        mime_type = getattr(uploaded, "content_type", "application/pdf") if uploaded else "text/plain"
        filename = getattr(uploaded, "name", "") if uploaded else ""

        extracted = extract_vendor_bill_with_ai(
            text_content=raw_text,
            file_bytes=file_bytes,
            mime_type=mime_type,
            filename=filename,
        )

        seed_default_chart_of_accounts()
        code = extracted.get("suggested_account_code") or "5200"
        expense_acc = Account.objects.filter(code=code).first() or Account.objects.filter(code="5200").first()

        bill_num = (extracted.get("bill_number") or f"AI-{uuid.uuid4().hex[:8].upper()}")[:80]
        if VendorBill.objects.filter(bill_number=bill_num).exists():
            bill_num = f"{bill_num[:68]}-{uuid.uuid4().hex[:6].upper()}"[:80]

        try:
            bill_date = date.fromisoformat(extracted["bill_date"])
        except Exception:
            bill_date = timezone.localdate()
        try:
            due_date = date.fromisoformat(extracted["due_date"])
        except Exception:
            due_date = bill_date + timedelta(days=30)

        bill = VendorBill.objects.create(
            bill_number=bill_num,
            vendor_name=(extracted.get("vendor_name") or "AI-Parsed Supplier")[:160],
            bill_date=bill_date,
            due_date=due_date,
            total_amount=Decimal(str(extracted.get("total_amount") or "0.00")).quantize(Decimal("0.01")),
            currency=str(extracted.get("currency") or "LKR")[:10],
            expense_account=expense_acc,
            status=VendorBill.Status.WAITING_APPROVAL,
            attachment_metadata=[{"filename": filename, "mime_type": mime_type}] if filename else [],
            notes=(
                f"AI Extraction ({extracted.get('extraction_method')}, confidence {extracted.get('confidence')}): "
                f"{extracted.get('summary_notes') or 'Review extracted figures before approval.'}"
            ),
        )
        return Response(
            {"extraction": extracted, "bill": VendorBillSerializer(bill).data},
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"], url_path="approve")
    def approve(self, request, pk=None):
        bill = self.get_object()
        try:
            post_vendor_bill_approval_journal(bill, created_by=request.user)
        except (DjangoValidationError, ValueError) as exc:
            return Response({"detail": _err_msg(exc)}, status=status.HTTP_400_BAD_REQUEST)
        bill.refresh_from_db()
        return Response(VendorBillSerializer(bill).data)

    @action(detail=True, methods=["post"], url_path="mark-paid")
    def mark_paid(self, request, pk=None):
        bill = self.get_object()
        try:
            post_vendor_bill_payment_journal(bill, created_by=request.user)
        except (DjangoValidationError, ValueError) as exc:
            return Response({"detail": _err_msg(exc)}, status=status.HTTP_400_BAD_REQUEST)
        bill.refresh_from_db()
        return Response(VendorBillSerializer(bill).data)

    @action(detail=True, methods=["post"], url_path="reject")
    def reject(self, request, pk=None):
        bill = self.get_object()
        if bill.status in (VendorBill.Status.APPROVED, VendorBill.Status.PAID):
            return Response(
                {"detail": "Approved or paid bills cannot be rejected; post a reversing journal entry instead."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        bill.status = VendorBill.Status.REJECTED
        bill.save(update_fields=["status", "updated_at"])
        return Response(VendorBillSerializer(bill).data)


class CourierShipmentViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = CourierShipment.objects.select_related("order", "settlement_journal_entry").all()
    serializer_class = CourierShipmentSerializer
    permission_classes = [IsAdminOrStaff]

    def get_queryset(self):
        qs = super().get_queryset()
        cod_only = self.request.query_params.get("cod_only")
        unsettled = self.request.query_params.get("unsettled")
        if cod_only == "true":
            qs = qs.filter(is_cod=True)
        if unsettled == "true":
            qs = qs.filter(is_cod=True, cod_settled=False)
        return qs

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())[:200]
        return Response(self.get_serializer(queryset, many=True).data)

    @action(detail=False, methods=["post"], url_path="reconcile-csv")
    def reconcile_csv(self, request):
        csv_text = str(request.data.get("csv_text") or "").strip()
        if not csv_text and request.FILES.get("file"):
            csv_text = request.FILES["file"].read().decode("utf-8", errors="ignore")
        if not csv_text:
            return Response(
                {"detail": "Provide csv_text or upload a CSV statement (tracking_id,cod_collected,courier_fee)."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            result = reconcile_cod_csv_statement(csv_text, actor=request.user)
        except (DjangoValidationError, ValueError) as exc:
            return Response({"detail": _err_msg(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(result, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"], url_path="settle-cod")
    def settle_cod(self, request, pk=None):
        shipment = self.get_object()
        raw_fee = request.data.get("courier_fee_lkr")
        fee = Decimal(str(raw_fee)) if raw_fee not in (None, "") else None
        try:
            entry = post_cod_settlement_journal(shipment, courier_fee_lkr=fee, created_by=request.user)
        except (DjangoValidationError, ValueError) as exc:
            return Response({"detail": _err_msg(exc)}, status=status.HTTP_400_BAD_REQUEST)
        shipment.refresh_from_db()
        return Response(
            {"shipment": CourierShipmentSerializer(shipment).data, "journal_reference": entry.reference}
        )

    @action(detail=True, methods=["post"], url_path="update-status")
    def update_status(self, request, pk=None):
        shipment = self.get_object()
        event_status = request.data.get("status")
        if not event_status:
            return Response({"detail": "status is required."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            result = handle_courier_status_webhook(
                tracking_id=shipment.tracking_id,
                event_status=event_status,
                payload={"source": "admin_manual_update", "by": request.user.username},
            )
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        shipment.refresh_from_db()
        return Response({"result": result, "shipment": CourierShipmentSerializer(shipment).data})


class TaxInvoiceViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = TaxInvoice.objects.select_related("order", "journal_entry").all()
    serializer_class = TaxInvoiceSerializer
    permission_classes = [IsAdminOrStaff]

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())[:200]
        return Response(self.get_serializer(queryset, many=True).data)

    @action(detail=False, methods=["post"], url_path="generate")
    def generate(self, request):
        from orders.models import Order

        order_id = request.data.get("order_id")
        if not order_id:
            return Response({"detail": "order_id is required."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            order = Order.objects.select_related("user").get(pk=int(order_id))
        except Exception:
            return Response({"detail": f"Order #{order_id} was not found."}, status=status.HTTP_404_NOT_FOUND)

        sale_entry = JournalEntry.objects.filter(reference=f"ORD-{order.id}-SALE").first()
        invoice = generate_order_tax_invoice(order, journal_entry=sale_entry)
        return Response(TaxInvoiceSerializer(invoice).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"], url_path="download")
    def download(self, request, pk=None):
        invoice = self.get_object()
        pdf_bytes = render_tax_invoice_pdf_bytes(invoice)
        response = HttpResponse(pdf_bytes, content_type="application/pdf")
        response["Content-Disposition"] = f'attachment; filename="{invoice.invoice_number}.pdf"'
        return response


class PurchaseOrderViewSet(viewsets.ModelViewSet):
    queryset = PurchaseOrder.objects.select_related(
        "supplier_profile", "inventory_journal_entry", "approved_by"
    ).all()
    serializer_class = PurchaseOrderSerializer
    permission_classes = [IsAdminOrStaff]

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())[:200]
        return Response(self.get_serializer(queryset, many=True).data)

    @action(detail=True, methods=["post"], url_path="approve-send")
    def approve_send(self, request, pk=None):
        po = self.get_object()
        try:
            updated = approve_and_send_purchase_order(po, actor=request.user)
        except (DjangoValidationError, ValueError) as exc:
            return Response({"detail": _err_msg(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(PurchaseOrderSerializer(updated).data)

    @action(detail=True, methods=["post"], url_path="receive")
    def receive(self, request, pk=None):
        po = self.get_object()
        try:
            updated = receive_purchase_order(po, actor=request.user)
        except (DjangoValidationError, ValueError) as exc:
            return Response({"detail": _err_msg(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(PurchaseOrderSerializer(updated).data)

    @action(detail=True, methods=["post"], url_path="cancel")
    def cancel(self, request, pk=None):
        po = self.get_object()
        if po.status == PurchaseOrder.Status.RECEIVED:
            return Response(
                {"detail": "Received purchase orders cannot be cancelled."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        po.status = PurchaseOrder.Status.CANCELLED
        po.save(update_fields=["status", "updated_at"])
        return Response(PurchaseOrderSerializer(po).data)


class RefundRequestViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = RefundRequest.objects.select_related(
        "order", "reversal_journal_entry", "workflow_run", "requested_by", "approved_by"
    ).all()
    serializer_class = RefundRequestSerializer
    permission_classes = [IsAdminOrStaff]

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())[:200]
        return Response(self.get_serializer(queryset, many=True).data)

    @action(detail=False, methods=["post"], url_path="request-refund")
    def request_refund(self, request):
        from orders.models import Order

        order_id = request.data.get("order_id")
        if not order_id:
            return Response({"detail": "order_id is required."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            order = Order.objects.select_related("user").get(pk=int(order_id))
        except Exception:
            return Response({"detail": f"Order #{order_id} was not found."}, status=status.HTTP_404_NOT_FOUND)

        raw_amount = request.data.get("amount_lkr")
        reason = str(request.data.get("reason") or "").strip()
        try:
            refund = create_refund_request(
                order,
                amount_lkr=Decimal(str(raw_amount)) if raw_amount not in (None, "") else None,
                reason=reason,
                requested_by=request.user,
            )
        except (DjangoValidationError, ValueError) as exc:
            return Response({"detail": _err_msg(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(RefundRequestSerializer(refund).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="approve")
    def approve(self, request, pk=None):
        refund = self.get_object()
        try:
            updated = approve_refund_request(refund, actor=request.user)
        except (DjangoValidationError, ValueError) as exc:
            return Response({"detail": _err_msg(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(RefundRequestSerializer(updated).data)

    @action(detail=True, methods=["post"], url_path="reject")
    def reject(self, request, pk=None):
        refund = self.get_object()
        reason = str(request.data.get("reason") or "").strip()
        try:
            updated = reject_refund_request(refund, actor=request.user, reason=reason)
        except (DjangoValidationError, ValueError) as exc:
            return Response({"detail": _err_msg(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(RefundRequestSerializer(updated).data)


class ReplenishmentScheduleViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = ReplenishmentSchedule.objects.select_related("order").all()
    serializer_class = ReplenishmentScheduleSerializer
    permission_classes = [IsAdminOrStaff]

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())[:200]
        return Response(self.get_serializer(queryset, many=True).data)

    @action(detail=False, methods=["post"], url_path="run-due")
    def run_due(self, request):
        res = process_due_replenishment_reminders()
        return Response(res, status=status.HTTP_200_OK)


class ZohoIntegrationStatusAPIView(APIView):
    permission_classes = [IsAdminOrStaff]

    def get(self, request):
        client = ZohoMailClient()
        logs = InboundEmailLog.objects.select_related("vendor_bill", "workflow_run").all()[:50]
        return Response(
            {
                "zoho": client.config_summary(),
                "credentials": get_masked_integration_settings(),
                "webhook_endpoint": "/api/webhooks/zoho-inbound/",
                "courier_webhook_endpoint": "/api/webhooks/courier-status/",
                "daily_cron_endpoint": "/api/webhooks/daily-ops-cron/",
                "inbound_logs": InboundEmailLogSerializer(logs, many=True).data,
            }
        )


class IntegrationCredentialsAPIView(APIView):
    """
    Admin UI endpoint for saving Fernet-encrypted Zoho Mail, Courier, and HITL keys
    directly in Neon PostgreSQL. GET returns only masked hints (never raw secrets).
    """

    permission_classes = [IsAdminOrStaff]

    def get(self, request):
        return Response(get_masked_integration_settings(), status=status.HTTP_200_OK)

    def put(self, request):
        return self._save(request)

    def patch(self, request):
        return self._save(request)

    def _save(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        settings_obj = IntegrationSettings.get_solo()

        if "zoho_region" in data and str(data["zoho_region"]).strip():
            region = str(data["zoho_region"]).strip().lower()
            if region in ("com", "in", "eu", "com.au", "jp"):
                settings_obj.zoho_region = region
                token_url, mail_base = resolve_zoho_region_urls(region)
                if not str(data.get("zoho_token_url") or "").strip():
                    settings_obj.zoho_token_url = token_url
                if not str(data.get("zoho_mail_base") or "").strip():
                    settings_obj.zoho_mail_base = mail_base

        for plain_field in (
            "zoho_account_id",
            "zoho_from_address",
            "zoho_token_url",
            "zoho_mail_base",
            "courier_partner_name",
            "courier_api_url",
            "admin_alert_email",
            "payhere_merchant_id",
            "koko_merchant_id",
            "mintpay_merchant_id",
            "whatsapp_phone_number_id",
            "whatsapp_business_account_id",
            "sms_provider",
            "sms_user_id",
            "sms_sender_id",
            "google_oauth_client_id",
            "ga4_measurement_id",
            "meta_pixel_id",
            "meta_page_id",
            "meta_instagram_account_id",
            "sentry_dsn_backend",
            "sentry_dsn_frontend",
            "sentry_environment",
        ):
            if plain_field in data and data[plain_field] is not None:
                setattr(settings_obj, plain_field, str(data[plain_field]).strip())

        for bool_field in (
            "payhere_sandbox",
            "koko_sandbox",
            "mintpay_sandbox",
        ):
            if bool_field in data and data[bool_field] is not None:
                raw_bool = data[bool_field]
                if isinstance(raw_bool, bool):
                    setattr(settings_obj, bool_field, raw_bool)
                else:
                    setattr(
                        settings_obj,
                        bool_field,
                        str(raw_bool).strip().lower() in ("1", "true", "yes", "on"),
                    )

        if "refund_hitl_threshold_lkr" in data and data["refund_hitl_threshold_lkr"] not in (None, ""):
            try:
                val = Decimal(str(data["refund_hitl_threshold_lkr"])).quantize(Decimal("0.01"))
                if val >= Decimal("0.00"):
                    settings_obj.refund_hitl_threshold_lkr = val
            except Exception:
                return Response(
                    {"detail": "refund_hitl_threshold_lkr must be a valid non-negative number."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        for secret_field in (
            "zoho_client_id",
            "zoho_client_secret",
            "zoho_refresh_token",
            "zoho_webhook_secret",
            "courier_api_key",
            "courier_webhook_secret",
            "automation_cron_secret",
            "payhere_merchant_secret",
            "koko_api_key",
            "koko_private_key",
            "mintpay_secret_key",
            "whatsapp_access_token",
            "whatsapp_verify_token",
            "sms_api_key",
            "google_oauth_client_secret",
            "meta_capi_access_token",
            "meta_page_access_token",
        ):
            if data.get(f"clear_{secret_field}") is True:
                setattr(settings_obj, secret_field, "")
                continue
            incoming = data.get(secret_field)
            if isinstance(incoming, str) and incoming.strip():
                setattr(settings_obj, secret_field, incoming.strip())

        if "order_notification_templates" in data and isinstance(data["order_notification_templates"], dict):
            from accounting.services.order_notifications import sanitize_notification_templates

            settings_obj.order_notification_templates = sanitize_notification_templates(
                data["order_notification_templates"]
            )

        settings_obj.updated_by = request.user
        settings_obj.save()
        return Response(
            {
                "saved": True,
                "credentials": get_masked_integration_settings(),
            },
            status=status.HTTP_200_OK,
        )


class ZohoExchangeCodeAPIView(APIView):
    """
    1-Click Self-Client OAuth setup: exchanges a 10-minute Zoho authorization code
    for a permanent refresh_token, auto-detects accountId & primary email, and saves
    everything encrypted in Neon PostgreSQL.
    """

    permission_classes = [IsAdminOrStaff]

    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        settings_obj = IntegrationSettings.get_solo()
        existing = get_zoho_credentials()

        region = (str(data.get("zoho_region") or settings_obj.zoho_region or "com")).strip().lower()
        client_id = (str(data.get("zoho_client_id") or "")).strip() or existing["client_id"]
        client_secret = (str(data.get("zoho_client_secret") or "")).strip() or existing["client_secret"]
        grant_code = (str(data.get("grant_code") or "")).strip()

        if not client_id or not client_secret or not grant_code:
            return Response(
                {"detail": "zoho_client_id, zoho_client_secret, and grant_code are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            exchanged = ZohoMailClient.exchange_grant_code(
                client_id=client_id,
                client_secret=client_secret,
                grant_code=grant_code,
                region=region,
            )
        except Exception as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        settings_obj.zoho_region = region if region in ("com", "in", "eu", "com.au", "jp") else "com"
        settings_obj.zoho_client_id = client_id
        settings_obj.zoho_client_secret = client_secret
        settings_obj.zoho_refresh_token = exchanged["refresh_token"]
        settings_obj.zoho_token_url = exchanged["token_url"]
        settings_obj.zoho_mail_base = exchanged["mail_base"]
        if exchanged.get("account_id"):
            settings_obj.zoho_account_id = exchanged["account_id"]
        if exchanged.get("primary_email") and not str(data.get("keep_from_address") or "").strip():
            settings_obj.zoho_from_address = exchanged["primary_email"]
        settings_obj.updated_by = request.user
        settings_obj.save()

        return Response(
            {
                "exchanged": True,
                "account_id": settings_obj.zoho_account_id,
                "from_address": settings_obj.zoho_from_address,
                "accounts_found": exchanged.get("accounts_found", 0),
                "credentials": get_masked_integration_settings(),
            },
            status=status.HTTP_200_OK,
        )


class ZohoTestConnectionAPIView(APIView):
    permission_classes = [IsAdminOrStaff]

    def post(self, request):
        try:
            result = ZohoMailClient().test_connection()
            return Response(result, status=status.HTTP_200_OK)
        except Exception as exc:
            return Response({"ok": False, "detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)


class ZohoSendTestEmailAPIView(APIView):
    permission_classes = [IsAdminOrStaff]

    def post(self, request):
        to_address = (request.data.get("to_address") or "").strip()
        subject = (request.data.get("subject") or "Logivis Zoho Mail Automation Verification").strip()
        html_content = (
            request.data.get("html_content")
            or "<p>This is an automated test email sent from the Logivis In-App Accounting & Workflow hub.</p>"
        )
        reply_to = (request.data.get("reply_to_message_id") or "").strip() or None
        if not to_address:
            return Response({"detail": "to_address is required."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            result = ZohoMailClient().send_email(
                to_address=to_address,
                subject=subject,
                html_content=html_content,
                reply_to_message_id=reply_to,
                allow_dry_run=True,
            )
            return Response(result, status=status.HTTP_200_OK)
        except Exception as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)


class ZohoInboundWebhookAPIView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        expected_secret = get_zoho_credentials()["webhook_secret"]
        provided_secret = (request.headers.get("X-Webhook-Secret") or "").strip()

        if not expected_secret:
            logger.warning("Rejected Zoho inbound webhook because webhook_secret is not configured")
            return Response(
                {"detail": "Zoho webhook secret is not configured."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        if not provided_secret or not hmac.compare_digest(provided_secret, expected_secret):
            logger.warning("Rejected Zoho inbound webhook due to invalid X-Webhook-Secret")
            return Response({"detail": "Invalid webhook secret."}, status=status.HTTP_403_FORBIDDEN)

        payload = request.data if isinstance(request.data, dict) else {}
        message_id = str(payload.get("message_id") or payload.get("mail_messageId") or "").strip()
        if not message_id:
            return Response({"detail": "message_id is required."}, status=status.HTTP_400_BAD_REQUEST)

        log_entry = InboundEmailLog.objects.create(
            message_id=message_id[:140],
            folder_id=str(payload.get("folder_id") or payload.get("folderId") or "")[:120],
            sender=str(payload.get("sender") or payload.get("from") or "")[:255],
            subject=str(payload.get("subject") or "")[:255],
            raw_payload=payload,
            status=InboundEmailLog.Status.RECEIVED,
        )

        dispatch_zoho_inbound_email_async(str(log_entry.id))
        return Response(
            {"accepted": True, "log_id": str(log_entry.id), "message_id": log_entry.message_id},
            status=status.HTTP_200_OK,
        )


class CourierStatusWebhookAPIView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        expected_secret = get_courier_credentials()["webhook_secret"]
        provided_secret = (
            request.headers.get("X-Courier-Webhook-Secret")
            or request.headers.get("X-Webhook-Secret")
            or ""
        ).strip()

        if not expected_secret:
            logger.warning("Rejected courier webhook because webhook_secret is not configured")
            return Response(
                {"detail": "Courier webhook secret is not configured."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        if not provided_secret or not hmac.compare_digest(provided_secret, expected_secret):
            return Response({"detail": "Invalid courier webhook secret."}, status=status.HTTP_403_FORBIDDEN)

        payload = request.data if isinstance(request.data, dict) else {}
        tracking_id = str(payload.get("tracking_id") or payload.get("waybill_no") or "").strip()
        event_status = str(payload.get("status") or payload.get("event") or "").strip()

        if not tracking_id or not event_status:
            return Response(
                {"detail": "tracking_id and status are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            result = handle_courier_status_webhook(
                tracking_id=tracking_id,
                event_status=event_status,
                payload=payload,
            )
            return Response(result, status=status.HTTP_200_OK)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_404_NOT_FOUND)


class DailyOpsCronWebhookAPIView(APIView):
    """Secret-protected webhook for external schedulers (Railway Cron / GitHub Actions at 08:00 LKT)."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        expected_secret = get_automation_settings()["automation_cron_secret"]
        provided_secret = (request.headers.get("X-Cron-Secret") or "").strip()
        if not expected_secret:
            return Response(
                {"detail": "Automation Cron Secret is not configured in Admin Integration Keys or env."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        if not provided_secret or not hmac.compare_digest(provided_secret, expected_secret):
            return Response({"detail": "Invalid cron secret."}, status=status.HTTP_403_FORBIDDEN)

        recovery = recover_stale_jobs()
        drained = drain_due_jobs(max_jobs=25, worker_id="cron-webhook")
        run = run_daily_ops_cron()
        maintenance_summary = {}
        try:
            from workflows.maintenance_reminders import dispatch_daily_maintenance_reminders
            maintenance_summary = dispatch_daily_maintenance_reminders()
        except Exception as exc:
            maintenance_summary = {"error": str(exc)}
        return Response(
            {
                "recovery": recovery,
                "drained_jobs": drained["processed_count"],
                "daily_ops_status": run.status,
                "daily_ops_steps": run.completed_steps,
                "maintenance_reminders": maintenance_summary,
            },
            status=status.HTTP_200_OK,
        )
