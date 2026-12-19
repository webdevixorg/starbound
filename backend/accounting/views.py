import hmac
import logging
import os
from datetime import date
from decimal import Decimal
from typing import Optional

from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from accounting.models import (
    Account,
    CourierShipment,
    InboundEmailLog,
    JournalEntry,
    VendorBill,
    WorkflowRun,
)
from accounting.serializers import (
    AccountSerializer,
    CourierShipmentSerializer,
    InboundEmailLogSerializer,
    JournalEntryCreateSerializer,
    JournalEntrySerializer,
    VendorBillSerializer,
    WorkflowRunSerializer,
)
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
    """
    Immutable double-entry ledger endpoint.
    Supports listing, creating balanced manual entries, and posting reversing entries.
    Direct PUT/PATCH/DELETE are intentionally disallowed to preserve LKAS audit integrity.
    """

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
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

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
            msg = exc.messages[0] if hasattr(exc, "messages") and exc.messages else str(exc)
            return Response({"detail": msg}, status=status.HTTP_400_BAD_REQUEST)

        entry = JournalEntry.objects.prefetch_related("lines__account").get(pk=entry.pk)
        return Response(
            {
                "created": created,
                "entry": JournalEntrySerializer(entry).data,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="reverse")
    def reverse(self, request, pk=None):
        entry = self.get_object()
        reason = (request.data.get("reason") or "").strip()
        try:
            rev = reverse_journal_entry(entry, reason=reason, created_by=request.user)
        except (DjangoValidationError, ValueError) as exc:
            msg = exc.messages[0] if hasattr(exc, "messages") and exc.messages else str(exc)
            return Response({"detail": msg}, status=status.HTTP_400_BAD_REQUEST)

        rev = JournalEntry.objects.prefetch_related("lines__account").get(pk=rev.pk)
        return Response(JournalEntrySerializer(rev).data, status=status.HTTP_201_CREATED)


class FinancialReportsAPIView(APIView):
    """Returns Trial Balance, Profit & Loss, Balance Sheet, and live operational KPIs."""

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

        summary = {
            "accounts_count": Account.objects.filter(is_active=True).count(),
            "journal_entries_count": JournalEntry.objects.filter(is_posted=True).count(),
            "waiting_approvals_count": (
                WorkflowRun.objects.filter(status=WorkflowRun.Status.WAITING_APPROVAL).count()
                + VendorBill.objects.filter(status=VendorBill.Status.WAITING_APPROVAL).count()
            ),
            "failed_workflows_count": WorkflowRun.objects.filter(status=WorkflowRun.Status.FAILED).count(),
            "unsettled_cod_count": unsettled_cod_qs.count(),
            "unsettled_cod_total_lkr": str(unsettled_cod_total),
            "pending_vendor_bills_count": VendorBill.objects.filter(
                status__in=[VendorBill.Status.DRAFT, VendorBill.Status.WAITING_APPROVAL, VendorBill.Status.APPROVED]
            ).count(),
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
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=["post"], url_path="approve")
    def approve(self, request, pk=None):
        run = self.get_object()
        try:
            updated = approve_workflow_run(run, actor=request.user)
        except (DjangoValidationError, ValueError) as exc:
            msg = exc.messages[0] if hasattr(exc, "messages") and exc.messages else str(exc)
            return Response({"detail": msg}, status=status.HTTP_400_BAD_REQUEST)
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

    def get_queryset(self):
        qs = super().get_queryset()
        status_filter = self.request.query_params.get("status")
        if status_filter:
            qs = qs.filter(status=status_filter)
        return qs

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())[:200]
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=["post"], url_path="approve")
    def approve(self, request, pk=None):
        bill = self.get_object()
        try:
            post_vendor_bill_approval_journal(bill, created_by=request.user)
        except (DjangoValidationError, ValueError) as exc:
            msg = exc.messages[0] if hasattr(exc, "messages") and exc.messages else str(exc)
            return Response({"detail": msg}, status=status.HTTP_400_BAD_REQUEST)
        bill.refresh_from_db()
        return Response(VendorBillSerializer(bill).data)

    @action(detail=True, methods=["post"], url_path="mark-paid")
    def mark_paid(self, request, pk=None):
        bill = self.get_object()
        try:
            post_vendor_bill_payment_journal(bill, created_by=request.user)
        except (DjangoValidationError, ValueError) as exc:
            msg = exc.messages[0] if hasattr(exc, "messages") and exc.messages else str(exc)
            return Response({"detail": msg}, status=status.HTTP_400_BAD_REQUEST)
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
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=["post"], url_path="settle-cod")
    def settle_cod(self, request, pk=None):
        shipment = self.get_object()
        raw_fee = request.data.get("courier_fee_lkr")
        fee = Decimal(str(raw_fee)) if raw_fee not in (None, "") else None
        try:
            entry = post_cod_settlement_journal(
                shipment,
                courier_fee_lkr=fee,
                created_by=request.user,
            )
        except (DjangoValidationError, ValueError) as exc:
            msg = exc.messages[0] if hasattr(exc, "messages") and exc.messages else str(exc)
            return Response({"detail": msg}, status=status.HTTP_400_BAD_REQUEST)
        shipment.refresh_from_db()
        return Response(
            {
                "shipment": CourierShipmentSerializer(shipment).data,
                "journal_reference": entry.reference,
            }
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
        return Response(
            {
                "result": result,
                "shipment": CourierShipmentSerializer(shipment).data,
            }
        )


class ZohoIntegrationStatusAPIView(APIView):
    permission_classes = [IsAdminOrStaff]

    def get(self, request):
        client = ZohoMailClient()
        logs = InboundEmailLog.objects.select_related("vendor_bill", "workflow_run").all()[:50]
        return Response(
            {
                "zoho": client.config_summary(),
                "webhook_endpoint": "/api/webhooks/zoho-inbound/",
                "courier_webhook_endpoint": "/api/webhooks/courier-status/",
                "inbound_logs": InboundEmailLogSerializer(logs, many=True).data,
            }
        )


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
    """
    Forever-Free Zoho Mail Filter Deluge `invokeUrl` receiver.
    Validates X-Webhook-Secret, logs the raw request for diagnostics, returns immediate 200 OK
    (well inside Zoho's 40-second HTTP timeout), and enqueues asynchronous REST fetch.
    """

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        expected_secret = (os.environ.get("ZOHO_WEBHOOK_SECRET") or "").strip()
        provided_secret = (request.headers.get("X-Webhook-Secret") or "").strip()

        if expected_secret:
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

        # Dispatch asynchronous Push-and-Fetch worker and respond 200 OK immediately
        dispatch_zoho_inbound_email_async(str(log_entry.id))
        return Response(
            {
                "accepted": True,
                "log_id": str(log_entry.id),
                "message_id": log_entry.message_id,
            },
            status=status.HTTP_200_OK,
        )


class CourierStatusWebhookAPIView(APIView):
    """Inbound status webhook listener for Sri Lankan courier partners."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        expected_secret = (os.environ.get("COURIER_WEBHOOK_SECRET") or "").strip()
        provided_secret = (request.headers.get("X-Courier-Webhook-Secret") or "").strip()

        if expected_secret:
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
