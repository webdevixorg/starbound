from decimal import Decimal
from django.utils import timezone
from rest_framework import serializers

from accounting.models import (
    Account,
    BackgroundJob,
    CourierShipment,
    InboundEmailLog,
    JournalEntry,
    JournalLine,
    PurchaseOrder,
    RefundRequest,
    ReplenishmentSchedule,
    TaxInvoice,
    VendorBill,
    WorkflowRun,
)


class AccountSerializer(serializers.ModelSerializer):
    class Meta:
        model = Account
        fields = [
            "id",
            "code",
            "name",
            "account_type",
            "description",
            "is_system",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "is_system", "created_at", "updated_at"]


class JournalLineSerializer(serializers.ModelSerializer):
    account_code = serializers.CharField(source="account.code", read_only=True)
    account_name = serializers.CharField(source="account.name", read_only=True)
    account_type = serializers.CharField(source="account.account_type", read_only=True)

    class Meta:
        model = JournalLine
        fields = [
            "id",
            "account",
            "account_code",
            "account_name",
            "account_type",
            "debit",
            "credit",
            "memo",
        ]


class JournalLineInputSerializer(serializers.Serializer):
    account_code = serializers.CharField(required=False, allow_blank=True)
    account_id = serializers.UUIDField(required=False, allow_null=True)
    debit = serializers.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    credit = serializers.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    memo = serializers.CharField(required=False, allow_blank=True, default="", max_length=255)


class JournalEntryCreateSerializer(serializers.Serializer):
    reference = serializers.CharField(max_length=64)
    date = serializers.DateField(required=False, default=timezone.localdate)
    description = serializers.CharField(max_length=255)
    source_model = serializers.CharField(required=False, default="Manual", max_length=50)
    source_id = serializers.CharField(required=False, allow_blank=True, default="", max_length=64)
    lines = JournalLineInputSerializer(many=True)


class JournalEntrySerializer(serializers.ModelSerializer):
    lines = JournalLineSerializer(many=True, read_only=True)
    total_debit = serializers.SerializerMethodField()
    total_credit = serializers.SerializerMethodField()
    created_by_username = serializers.SerializerMethodField()
    reversed_by_reference = serializers.SerializerMethodField()

    class Meta:
        model = JournalEntry
        fields = [
            "id",
            "reference",
            "date",
            "description",
            "source_model",
            "source_id",
            "is_posted",
            "reversed_by",
            "reversed_by_reference",
            "created_by",
            "created_by_username",
            "total_debit",
            "total_credit",
            "lines",
            "created_at",
        ]

    def get_total_debit(self, obj: JournalEntry) -> str:
        total = sum((line.debit for line in obj.lines.all()), Decimal("0.00"))
        return str(total.quantize(Decimal("0.01")))

    def get_total_credit(self, obj: JournalEntry) -> str:
        total = sum((line.credit for line in obj.lines.all()), Decimal("0.00"))
        return str(total.quantize(Decimal("0.01")))

    def get_created_by_username(self, obj: JournalEntry) -> str:
        return obj.created_by.username if obj.created_by_id and obj.created_by else ""

    def get_reversed_by_reference(self, obj: JournalEntry) -> str:
        return obj.reversed_by.reference if obj.reversed_by_id and obj.reversed_by else ""


class WorkflowRunSerializer(serializers.ModelSerializer):
    approved_by_username = serializers.SerializerMethodField()

    class Meta:
        model = WorkflowRun
        fields = [
            "id",
            "event_key",
            "workflow_name",
            "department",
            "status",
            "completed_steps",
            "context",
            "last_error",
            "retry_count",
            "approved_by",
            "approved_by_username",
            "approved_at",
            "created_at",
            "updated_at",
        ]

    def get_approved_by_username(self, obj: WorkflowRun) -> str:
        return obj.approved_by.username if obj.approved_by_id and obj.approved_by else ""


class VendorBillSerializer(serializers.ModelSerializer):
    expense_account_code = serializers.SerializerMethodField()
    expense_account_name = serializers.SerializerMethodField()
    ap_journal_reference = serializers.SerializerMethodField()
    payment_journal_reference = serializers.SerializerMethodField()
    approved_by_username = serializers.SerializerMethodField()

    class Meta:
        model = VendorBill
        fields = [
            "id",
            "bill_number",
            "vendor_name",
            "vendor_email",
            "bill_date",
            "due_date",
            "total_amount",
            "currency",
            "expense_account",
            "expense_account_code",
            "expense_account_name",
            "status",
            "source_email_message_id",
            "attachment_metadata",
            "notes",
            "ap_journal_entry",
            "ap_journal_reference",
            "payment_journal_entry",
            "payment_journal_reference",
            "approved_by",
            "approved_by_username",
            "approved_at",
            "paid_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "ap_journal_entry",
            "payment_journal_entry",
            "approved_by",
            "approved_at",
            "paid_at",
            "created_at",
            "updated_at",
        ]

    def get_expense_account_code(self, obj: VendorBill) -> str:
        return obj.expense_account.code if obj.expense_account_id and obj.expense_account else ""

    def get_expense_account_name(self, obj: VendorBill) -> str:
        return obj.expense_account.name if obj.expense_account_id and obj.expense_account else ""

    def get_ap_journal_reference(self, obj: VendorBill) -> str:
        return obj.ap_journal_entry.reference if obj.ap_journal_entry_id and obj.ap_journal_entry else ""

    def get_payment_journal_reference(self, obj: VendorBill) -> str:
        return (
            obj.payment_journal_entry.reference
            if obj.payment_journal_entry_id and obj.payment_journal_entry
            else ""
        )

    def get_approved_by_username(self, obj: VendorBill) -> str:
        return obj.approved_by.username if obj.approved_by_id and obj.approved_by else ""


class CourierShipmentSerializer(serializers.ModelSerializer):
    order_fulfillment = serializers.SerializerMethodField()
    settlement_journal_reference = serializers.SerializerMethodField()

    class Meta:
        model = CourierShipment
        fields = [
            "id",
            "order",
            "order_fulfillment",
            "courier_partner",
            "tracking_id",
            "waybill_url",
            "recipient_name",
            "recipient_phone",
            "shipping_address",
            "weight_kg",
            "is_cod",
            "cod_amount",
            "courier_fee_lkr",
            "status",
            "cod_settled",
            "cod_settled_at",
            "settlement_journal_entry",
            "settlement_journal_reference",
            "webhook_history",
            "dispatched_at",
            "delivered_at",
            "created_at",
            "updated_at",
        ]

    def get_order_fulfillment(self, obj: CourierShipment) -> str:
        return obj.order.fulfillment if obj.order_id and obj.order else ""

    def get_settlement_journal_reference(self, obj: CourierShipment) -> str:
        return (
            obj.settlement_journal_entry.reference
            if obj.settlement_journal_entry_id and obj.settlement_journal_entry
            else ""
        )


class InboundEmailLogSerializer(serializers.ModelSerializer):
    vendor_bill_number = serializers.SerializerMethodField()
    workflow_status = serializers.SerializerMethodField()

    class Meta:
        model = InboundEmailLog
        fields = [
            "id",
            "message_id",
            "folder_id",
            "sender",
            "subject",
            "fetched_content_preview",
            "attachments",
            "status",
            "error_message",
            "vendor_bill",
            "vendor_bill_number",
            "workflow_run",
            "workflow_status",
            "created_at",
            "updated_at",
        ]

    def get_vendor_bill_number(self, obj: InboundEmailLog) -> str:
        return obj.vendor_bill.bill_number if obj.vendor_bill_id and obj.vendor_bill else ""

    def get_workflow_status(self, obj: InboundEmailLog) -> str:
        return obj.workflow_run.status if obj.workflow_run_id and obj.workflow_run else ""


class BackgroundJobSerializer(serializers.ModelSerializer):
    class Meta:
        model = BackgroundJob
        fields = [
            "id",
            "job_type",
            "idempotency_key",
            "payload",
            "status",
            "attempts",
            "max_attempts",
            "run_after",
            "locked_at",
            "worker_id",
            "last_error",
            "result",
            "created_at",
            "updated_at",
        ]


class TaxInvoiceSerializer(serializers.ModelSerializer):
    journal_reference = serializers.SerializerMethodField()

    class Meta:
        model = TaxInvoice
        fields = [
            "id",
            "order",
            "invoice_number",
            "issue_date",
            "customer_name",
            "customer_email",
            "customer_phone",
            "billing_address",
            "subtotal_lkr",
            "tax_lkr",
            "total_lkr",
            "payment_status",
            "pdf_url",
            "line_items",
            "journal_entry",
            "journal_reference",
            "created_at",
            "updated_at",
        ]

    def get_journal_reference(self, obj: TaxInvoice) -> str:
        return obj.journal_entry.reference if obj.journal_entry_id and obj.journal_entry else ""


class PurchaseOrderSerializer(serializers.ModelSerializer):
    inventory_journal_reference = serializers.SerializerMethodField()
    approved_by_username = serializers.SerializerMethodField()

    class Meta:
        model = PurchaseOrder
        fields = [
            "id",
            "po_number",
            "supplier_name",
            "supplier_email",
            "supplier_profile",
            "status",
            "items",
            "total_amount",
            "notes",
            "zoho_message_id",
            "inventory_journal_entry",
            "inventory_journal_reference",
            "approved_by",
            "approved_by_username",
            "approved_at",
            "sent_at",
            "received_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "zoho_message_id",
            "inventory_journal_entry",
            "approved_by",
            "approved_at",
            "sent_at",
            "received_at",
            "created_at",
            "updated_at",
        ]

    def get_inventory_journal_reference(self, obj: PurchaseOrder) -> str:
        return (
            obj.inventory_journal_entry.reference
            if obj.inventory_journal_entry_id and obj.inventory_journal_entry
            else ""
        )

    def get_approved_by_username(self, obj: PurchaseOrder) -> str:
        return obj.approved_by.username if obj.approved_by_id and obj.approved_by else ""


class RefundRequestSerializer(serializers.ModelSerializer):
    reversal_journal_reference = serializers.SerializerMethodField()
    requested_by_username = serializers.SerializerMethodField()
    approved_by_username = serializers.SerializerMethodField()

    class Meta:
        model = RefundRequest
        fields = [
            "id",
            "order",
            "refund_number",
            "amount_lkr",
            "reason",
            "is_auto_approved",
            "status",
            "reversal_journal_entry",
            "reversal_journal_reference",
            "workflow_run",
            "requested_by",
            "requested_by_username",
            "approved_by",
            "approved_by_username",
            "approved_at",
            "created_at",
            "updated_at",
        ]

    def get_reversal_journal_reference(self, obj: RefundRequest) -> str:
        return (
            obj.reversal_journal_entry.reference
            if obj.reversal_journal_entry_id and obj.reversal_journal_entry
            else ""
        )

    def get_requested_by_username(self, obj: RefundRequest) -> str:
        return obj.requested_by.username if obj.requested_by_id and obj.requested_by else ""

    def get_approved_by_username(self, obj: RefundRequest) -> str:
        return obj.approved_by.username if obj.approved_by_id and obj.approved_by else ""


class ReplenishmentScheduleSerializer(serializers.ModelSerializer):
    class Meta:
        model = ReplenishmentSchedule
        fields = [
            "id",
            "order",
            "customer_name",
            "customer_email",
            "product_summary",
            "send_after",
            "status",
            "zoho_message_id",
            "sent_at",
            "created_at",
            "updated_at",
        ]
