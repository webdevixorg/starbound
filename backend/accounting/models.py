import uuid
from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models


class Account(models.Model):
    """LKAS-compliant Chart of Accounts entry."""

    class AccountType(models.TextChoices):
        ASSET = "ASSET", "Asset"
        LIABILITY = "LIABILITY", "Liability"
        EQUITY = "EQUITY", "Equity"
        REVENUE = "REVENUE", "Revenue"
        EXPENSE = "EXPENSE", "Expense"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    code = models.CharField(max_length=20, unique=True, db_index=True)
    name = models.CharField(max_length=120)
    account_type = models.CharField(max_length=20, choices=AccountType.choices, db_index=True)
    description = models.TextField(blank=True, default="")
    is_system = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["code"]

    def __str__(self):
        return f"{self.code} - {self.name}"


class JournalEntry(models.Model):
    """
    Immutable double-entry accounting journal header.
    Unique `reference` acts as an idempotency lock against duplicate postings.
    Once `is_posted=True`, corrections must be posted as a separate reversing entry.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    reference = models.CharField(max_length=64, unique=True, db_index=True)
    date = models.DateField(db_index=True)
    description = models.CharField(max_length=255)
    source_model = models.CharField(max_length=50, default="Manual", db_index=True)
    source_id = models.CharField(max_length=64, blank=True, default="")
    is_posted = models.BooleanField(default=True)
    reversed_by = models.OneToOneField(
        "self",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="reverses_entry",
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="accounting_journal_entries",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date", "-created_at"]

    def save(self, *args, **kwargs):
        update_fields = kwargs.get("update_fields")
        # Allow linking the reversing entry pointer without mutating accounting data
        only_reversal_link = (
            update_fields is not None
            and set(update_fields) == {"reversed_by"}
        )
        if (
            self.pk
            and not only_reversal_link
            and JournalEntry.objects.filter(pk=self.pk, is_posted=True).exists()
        ):
            raise ValidationError(
                "Posted journal entries are immutable. Post a reversing entry."
            )
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        if self.is_posted:
            raise ValidationError(
                "Posted journal entries cannot be deleted. Post a reversing entry."
            )
        return super().delete(*args, **kwargs)

    def __str__(self):
        return f"{self.reference} ({self.date})"


class JournalLine(models.Model):
    """Individual debit or credit line belonging to a JournalEntry."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    entry = models.ForeignKey(
        JournalEntry,
        related_name="lines",
        on_delete=models.PROTECT,
    )
    account = models.ForeignKey(
        Account,
        related_name="journal_lines",
        on_delete=models.PROTECT,
    )
    debit = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    credit = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    memo = models.CharField(max_length=255, blank=True, default="")

    class Meta:
        ordering = ["account__code", "id"]

    def clean(self):
        if self.debit < Decimal("0.00") or self.credit < Decimal("0.00"):
            raise ValidationError("Debit and credit amounts must be non-negative.")
        if self.debit > Decimal("0.00") and self.credit > Decimal("0.00"):
            raise ValidationError("A single journal line cannot have both debit and credit.")
        if self.debit == Decimal("0.00") and self.credit == Decimal("0.00"):
            raise ValidationError("A journal line must have either a debit or credit amount.")

    def __str__(self):
        return f"{self.entry.reference} | {self.account.code} Dr:{self.debit} Cr:{self.credit}"


class WorkflowRun(models.Model):
    """Durable step-checkpointed execution log for internal automation workflows."""

    class Department(models.TextChoices):
        FINANCE = "FINANCE", "Finance & Bookkeeping"
        COURIER = "COURIER", "Courier & Delivery"
        EMAIL = "EMAIL", "Email Automation (Zoho)"
        OPERATIONS = "OPERATIONS", "Company Admin & Ops"
        MARKETING = "MARKETING", "Lifecycle Marketing"

    class Status(models.TextChoices):
        RUNNING = "RUNNING", "Running"
        WAITING_APPROVAL = "WAITING_APPROVAL", "Waiting Approval"
        COMPLETED = "COMPLETED", "Completed"
        FAILED = "FAILED", "Failed"
        REJECTED = "REJECTED", "Rejected"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    event_key = models.CharField(max_length=120, unique=True, db_index=True)
    workflow_name = models.CharField(max_length=80, db_index=True)
    department = models.CharField(
        max_length=40,
        choices=Department.choices,
        default=Department.OPERATIONS,
        db_index=True,
    )
    status = models.CharField(
        max_length=24,
        choices=Status.choices,
        default=Status.RUNNING,
        db_index=True,
    )
    completed_steps = models.JSONField(default=list)
    context = models.JSONField(default=dict)
    last_error = models.TextField(blank=True, default="")
    retry_count = models.PositiveIntegerField(default=0)
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="approved_workflow_runs",
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self):
        return f"{self.workflow_name} [{self.event_key}] - {self.status}"


class VendorBill(models.Model):
    """Supplier bill captured manually or via inbound Zoho Mail webhook awaiting approval."""

    class Status(models.TextChoices):
        DRAFT = "DRAFT", "Draft"
        WAITING_APPROVAL = "WAITING_APPROVAL", "Waiting Approval"
        APPROVED = "APPROVED", "Approved (Posted to AP)"
        PAID = "PAID", "Paid"
        REJECTED = "REJECTED", "Rejected"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    bill_number = models.CharField(max_length=80, unique=True, db_index=True)
    vendor_name = models.CharField(max_length=160)
    vendor_email = models.EmailField(blank=True, default="")
    bill_date = models.DateField(db_index=True)
    due_date = models.DateField(null=True, blank=True)
    total_amount = models.DecimalField(max_digits=14, decimal_places=2)
    currency = models.CharField(max_length=10, default="LKR")
    expense_account = models.ForeignKey(
        Account,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="vendor_bills",
    )
    status = models.CharField(
        max_length=24,
        choices=Status.choices,
        default=Status.WAITING_APPROVAL,
        db_index=True,
    )
    source_email_message_id = models.CharField(max_length=120, blank=True, default="")
    attachment_metadata = models.JSONField(default=list)
    notes = models.TextField(blank=True, default="")
    ap_journal_entry = models.ForeignKey(
        JournalEntry,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="ap_vendor_bills",
    )
    payment_journal_entry = models.ForeignKey(
        JournalEntry,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="paid_vendor_bills",
    )
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="approved_vendor_bills",
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.bill_number} - {self.vendor_name} ({self.total_amount} {self.currency})"


class CourierShipment(models.Model):
    """Waybill, delivery status, and COD reconciliation tracking linked to an Order."""

    class Status(models.TextChoices):
        BOOKED = "BOOKED", "Booked"
        PICKED_UP = "PICKED_UP", "Picked Up"
        IN_TRANSIT = "IN_TRANSIT", "In Transit"
        DELIVERED = "DELIVERED", "Delivered"
        RETURNED = "RETURNED", "Returned"
        CANCELLED = "CANCELLED", "Cancelled"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.OneToOneField(
        "orders.Order",
        on_delete=models.PROTECT,
        related_name="courier_shipment",
    )
    courier_partner = models.CharField(max_length=100, default="Logivis Island-Wide Courier")
    tracking_id = models.CharField(max_length=80, unique=True, db_index=True)
    waybill_url = models.URLField(max_length=500, blank=True, default="")
    recipient_name = models.CharField(max_length=160)
    recipient_phone = models.CharField(max_length=40, blank=True, default="")
    shipping_address = models.TextField()
    weight_kg = models.DecimalField(max_digits=8, decimal_places=2, default=Decimal("1.50"))
    is_cod = models.BooleanField(default=False)
    cod_amount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    courier_fee_lkr = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    status = models.CharField(
        max_length=24,
        choices=Status.choices,
        default=Status.BOOKED,
        db_index=True,
    )
    cod_settled = models.BooleanField(default=False)
    cod_settled_at = models.DateTimeField(null=True, blank=True)
    settlement_journal_entry = models.ForeignKey(
        JournalEntry,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="cod_shipments",
    )
    webhook_history = models.JSONField(default=list)
    dispatched_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Order #{self.order_id} | {self.tracking_id} ({self.status})"


class InboundEmailLog(models.Model):
    """Diagnostic log of raw Zoho Mail Filter Deluge inbound webhook deliveries."""

    class Status(models.TextChoices):
        RECEIVED = "RECEIVED", "Received"
        PROCESSING = "PROCESSING", "Processing"
        PROCESSED = "PROCESSED", "Processed"
        FAILED = "FAILED", "Failed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    message_id = models.CharField(max_length=140, db_index=True)
    folder_id = models.CharField(max_length=120, blank=True, default="")
    sender = models.CharField(max_length=255, blank=True, default="")
    subject = models.CharField(max_length=255, blank=True, default="")
    raw_payload = models.JSONField(default=dict)
    fetched_content_preview = models.TextField(blank=True, default="")
    attachments = models.JSONField(default=list)
    status = models.CharField(
        max_length=24,
        choices=Status.choices,
        default=Status.RECEIVED,
        db_index=True,
    )
    error_message = models.TextField(blank=True, default="")
    vendor_bill = models.ForeignKey(
        VendorBill,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="email_logs",
    )
    workflow_run = models.ForeignKey(
        WorkflowRun,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="email_logs",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"ZohoMsg {self.message_id} ({self.status})"
