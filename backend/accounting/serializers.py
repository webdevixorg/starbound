from decimal import Decimal
from django.utils import timezone
from rest_framework import serializers

from accounting.models import (
    Account,
    CourierShipment,
    InboundEmailLog,
    JournalEntry,
    JournalLine,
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
    created_by_username = serializers.CharField(source="created_by.username", read_only=True, default="")
    reversed_by_reference = serializers.CharField(source="reversed_by.reference", read_only=True, default="")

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


class WorkflowRunSerializer(serializers.ModelSerializer):
    approved_by_username = serializers.CharField(source="approved_by.username", read_only=True, default="")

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


class VendorBillSerializer(serializers.ModelSerializer):
    expense_account_code = serializers.CharField(source="expense_account.code", read_only=True, default="")
    expense_account_name = serializers.CharField(source="expense_account.name", read_only=True, default="")
    ap_journal_reference = serializers.CharField(source="ap_journal_entry.reference", read_only=True, default="")
    payment_journal_reference = serializers.CharField(source="payment_journal_entry.reference", read_only=True, default="")
    approved_by_username = serializers.CharField(source="approved_by.username", read_only=True, default="")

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


class CourierShipmentSerializer(serializers.ModelSerializer):
    order_fulfillment = serializers.CharField(source="order.fulfillment", read_only=True, default="")
    settlement_journal_reference = serializers.CharField(
        source="settlement_journal_entry.reference", read_only=True, default=""
    )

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


class InboundEmailLogSerializer(serializers.ModelSerializer):
    vendor_bill_number = serializers.CharField(source="vendor_bill.bill_number", read_only=True, default="")
    workflow_status = serializers.CharField(source="workflow_run.status", read_only=True, default="")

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
