import uuid
from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models

from ai_engine.fields import EncryptedCharField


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


class BackgroundJob(models.Model):
    """
    Durable PostgreSQL-backed task queue using SELECT FOR UPDATE SKIP LOCKED.
    Survives container restarts and retries transient failures with exponential backoff.
    """

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        RUNNING = "RUNNING", "Running"
        COMPLETED = "COMPLETED", "Completed"
        FAILED = "FAILED", "Failed (Retrying)"
        DEAD = "DEAD", "Dead Letter"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    job_type = models.CharField(max_length=80, db_index=True)
    idempotency_key = models.CharField(max_length=140, unique=True, db_index=True)
    payload = models.JSONField(default=dict)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    attempts = models.PositiveIntegerField(default=0)
    max_attempts = models.PositiveIntegerField(default=3)
    run_after = models.DateTimeField(db_index=True)
    locked_at = models.DateTimeField(null=True, blank=True)
    worker_id = models.CharField(max_length=80, blank=True, default="")
    last_error = models.TextField(blank=True, default="")
    result = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.job_type} [{self.idempotency_key}] ({self.status})"


class TaxInvoice(models.Model):
    """Branded LKAS Tax Invoice PDF record linked 1:1 with a customer Order."""

    class PaymentStatus(models.TextChoices):
        PAID = "PAID", "Paid"
        COD_PENDING = "COD_PENDING", "COD Pending"
        REFUNDED = "REFUNDED", "Refunded"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.OneToOneField(
        "orders.Order",
        on_delete=models.PROTECT,
        related_name="tax_invoice",
    )
    invoice_number = models.CharField(max_length=40, unique=True, db_index=True)
    issue_date = models.DateField(db_index=True)
    customer_name = models.CharField(max_length=160)
    customer_email = models.EmailField(blank=True, default="")
    customer_phone = models.CharField(max_length=40, blank=True, default="")
    billing_address = models.TextField(blank=True, default="")
    subtotal_lkr = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    tax_lkr = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    total_lkr = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    payment_status = models.CharField(
        max_length=20,
        choices=PaymentStatus.choices,
        default=PaymentStatus.PAID,
    )
    pdf_url = models.CharField(max_length=500, blank=True, default="")
    line_items = models.JSONField(default=list)
    journal_entry = models.ForeignKey(
        JournalEntry,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="tax_invoices",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.invoice_number} (Order #{self.order_id})"


class PurchaseOrder(models.Model):
    """Auto-drafted low-stock or manual supplier Purchase Order with HITL approval gate."""

    class Status(models.TextChoices):
        DRAFT = "DRAFT", "Draft"
        WAITING_APPROVAL = "WAITING_APPROVAL", "Waiting Approval"
        SENT = "SENT", "Approved & Sent to Supplier"
        RECEIVED = "RECEIVED", "Received into Inventory"
        CANCELLED = "CANCELLED", "Cancelled"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    po_number = models.CharField(max_length=60, unique=True, db_index=True)
    supplier_name = models.CharField(max_length=160)
    supplier_email = models.EmailField(blank=True, default="")
    supplier_profile = models.ForeignKey(
        "workflows.SupplierProfile",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="purchase_orders",
    )
    status = models.CharField(
        max_length=24,
        choices=Status.choices,
        default=Status.WAITING_APPROVAL,
        db_index=True,
    )
    items = models.JSONField(default=list)
    total_amount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    notes = models.TextField(blank=True, default="")
    zoho_message_id = models.CharField(max_length=140, blank=True, default="")
    inventory_journal_entry = models.ForeignKey(
        JournalEntry,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="purchase_orders",
    )
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="approved_purchase_orders",
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    sent_at = models.DateTimeField(null=True, blank=True)
    received_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.po_number} - {self.supplier_name} ({self.status})"


class RefundRequest(models.Model):
    """
    Order cancellation & refund controller with automatic HITL approval threshold.
    Refunds above REFUND_HITL_THRESHOLD_LKR pause at WAITING_APPROVAL before reversing revenue.
    """

    class Status(models.TextChoices):
        WAITING_APPROVAL = "WAITING_APPROVAL", "Waiting Approval"
        APPROVED = "APPROVED", "Approved"
        PROCESSED = "PROCESSED", "Processed (Ledger Reversed)"
        REJECTED = "REJECTED", "Rejected"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.PROTECT,
        related_name="refund_requests",
    )
    refund_number = models.CharField(max_length=60, unique=True, db_index=True)
    amount_lkr = models.DecimalField(max_digits=14, decimal_places=2)
    reason = models.TextField(blank=True, default="")
    is_auto_approved = models.BooleanField(default=False)
    status = models.CharField(
        max_length=24,
        choices=Status.choices,
        default=Status.WAITING_APPROVAL,
        db_index=True,
    )
    reversal_journal_entry = models.ForeignKey(
        JournalEntry,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="refund_requests",
    )
    workflow_run = models.ForeignKey(
        WorkflowRun,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="refund_requests",
    )
    requested_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="requested_refunds",
    )
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="approved_refunds",
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.refund_number} (Order #{self.order_id} - Rs. {self.amount_lkr})"


class ReplenishmentSchedule(models.Model):
    """Scheduled 6-month post-delivery product replenishment email reminder."""

    class Status(models.TextChoices):
        SCHEDULED = "SCHEDULED", "Scheduled"
        SENT = "SENT", "Sent"
        SKIPPED = "SKIPPED", "Skipped"
        FAILED = "FAILED", "Failed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.OneToOneField(
        "orders.Order",
        on_delete=models.PROTECT,
        related_name="replenishment_schedule",
    )
    customer_name = models.CharField(max_length=160)
    customer_email = models.EmailField(blank=True, default="")
    product_summary = models.JSONField(default=list)
    send_after = models.DateField(db_index=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.SCHEDULED,
        db_index=True,
    )
    zoho_message_id = models.CharField(max_length=140, blank=True, default="")
    sent_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["send_after", "-created_at"]

    def __str__(self):
        return f"Replenish Order #{self.order_id} on {self.send_after} ({self.status})"


class IntegrationSettings(models.Model):
    """
    Singleton Fernet-encrypted integration credentials stored in Neon PostgreSQL.
    Managed via the Admin UI so Zoho Mail, Courier, and Cron secrets are never hardcoded.
    """

    class ZohoRegion(models.TextChoices):
        COM = "com", "United States / Global (.com)"
        IN = "in", "India (.in)"
        EU = "eu", "Europe (.eu)"
        AU = "com.au", "Australia (.com.au)"
        JP = "jp", "Japan (.jp)"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    singleton_key = models.CharField(max_length=32, unique=True, default="default")

    # Zoho Mail Forever-Free OAuth & Deluge Webhook
    zoho_region = models.CharField(
        max_length=12, choices=ZohoRegion.choices, default=ZohoRegion.COM
    )
    zoho_client_id = EncryptedCharField(blank=True, default="")
    zoho_client_secret = EncryptedCharField(blank=True, default="")
    zoho_refresh_token = EncryptedCharField(blank=True, default="")
    zoho_account_id = models.CharField(max_length=80, blank=True, default="")
    zoho_from_address = models.EmailField(blank=True, default="orders@logivis.com")
    zoho_webhook_secret = EncryptedCharField(blank=True, default="")
    zoho_token_url = models.CharField(max_length=255, blank=True, default="")
    zoho_mail_base = models.CharField(max_length=255, blank=True, default="")

    # Courier Partner Bridge
    courier_partner_name = models.CharField(
        max_length=120, blank=True, default="Logivis Island-Wide Courier"
    )
    courier_api_url = models.CharField(max_length=255, blank=True, default="")
    courier_api_key = EncryptedCharField(blank=True, default="")
    courier_webhook_secret = EncryptedCharField(blank=True, default="")

    class SmsProvider(models.TextChoices):
        DIALOG_ESMS = "dialog_esms", "Dialog eSMS (Sri Lanka)"

    # HITL & Scheduled Cron Settings
    admin_alert_email = models.EmailField(blank=True, default="info@logivis.com")
    refund_hitl_threshold_lkr = models.DecimalField(
        max_digits=14, decimal_places=2, default=Decimal("10000.00")
    )
    automation_cron_secret = EncryptedCharField(blank=True, default="")

    # Sri Lankan Payment Gateways — PayHere + Koko + Mintpay BNPL
    payhere_merchant_id = models.CharField(max_length=80, blank=True, default="")
    payhere_merchant_secret = EncryptedCharField(blank=True, default="")
    payhere_sandbox = models.BooleanField(default=True)

    koko_merchant_id = models.CharField(max_length=80, blank=True, default="")
    koko_api_key = EncryptedCharField(blank=True, default="")
    koko_private_key = EncryptedCharField(blank=True, default="")
    koko_sandbox = models.BooleanField(default=True)

    mintpay_merchant_id = models.CharField(max_length=80, blank=True, default="")
    mintpay_secret_key = EncryptedCharField(blank=True, default="")
    mintpay_sandbox = models.BooleanField(default=True)

    # WhatsApp Business Cloud API & Sri Lankan SMS Gateway
    whatsapp_phone_number_id = models.CharField(max_length=80, blank=True, default="")
    whatsapp_business_account_id = models.CharField(max_length=80, blank=True, default="")
    whatsapp_access_token = EncryptedCharField(blank=True, default="")
    whatsapp_verify_token = EncryptedCharField(blank=True, default="")

    sms_provider = models.CharField(
        max_length=24, choices=SmsProvider.choices, default=SmsProvider.DIALOG_ESMS
    )
    sms_user_id = models.CharField(max_length=80, blank=True, default="")
    sms_api_key = EncryptedCharField(blank=True, default="")
    sms_sender_id = models.CharField(max_length=32, blank=True, default="Logivis")

    # Google Sign-In OAuth
    google_oauth_client_id = models.CharField(max_length=255, blank=True, default="")
    google_oauth_client_secret = EncryptedCharField(blank=True, default="")

    # Analytics & Ad Attribution (GA4 + Meta Pixel & Conversions API)
    ga4_measurement_id = models.CharField(max_length=64, blank=True, default="")
    meta_pixel_id = models.CharField(max_length=64, blank=True, default="")
    meta_capi_access_token = EncryptedCharField(blank=True, default="")

    # Meta Graph API (Facebook Page & Instagram Auto-Publishing)
    meta_page_id = models.CharField(max_length=80, blank=True, default="")
    meta_instagram_account_id = models.CharField(max_length=80, blank=True, default="")
    meta_page_access_token = EncryptedCharField(blank=True, default="")

    # Sentry Error Monitoring
    sentry_dsn_backend = models.CharField(max_length=255, blank=True, default="")
    sentry_dsn_frontend = models.CharField(max_length=255, blank=True, default="")
    sentry_environment = models.CharField(max_length=40, blank=True, default="production")

    # Customizable Automated Order Notification Templates (Zoho Mail + WhatsApp/Dialog eSMS)
    order_notification_templates = models.JSONField(default=dict, blank=True)

    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="updated_integration_settings",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Integration Settings"
        verbose_name_plural = "Integration Settings"

    @classmethod
    def get_solo(cls) -> "IntegrationSettings":
        from django.db import connection
        from django.db.utils import OperationalError, ProgrammingError

        try:
            obj, _ = cls.objects.get_or_create(singleton_key="default")
            return obj
        except (OperationalError, ProgrammingError) as exc:
            if "order_notification_templates" not in str(exc):
                raise
            with connection.cursor() as cursor:
                if connection.vendor == "postgresql":
                    cursor.execute(
                        "ALTER TABLE accounting_integrationsettings "
                        "ADD COLUMN IF NOT EXISTS order_notification_templates jsonb NOT NULL DEFAULT '{}'::jsonb"
                    )
                else:
                    cursor.execute(
                        "ALTER TABLE accounting_integrationsettings "
                        "ADD COLUMN order_notification_templates TEXT NOT NULL DEFAULT '{}'"
                    )
            obj, _ = cls.objects.get_or_create(singleton_key="default")
            return obj

    def __str__(self):
        return f"Logivis Integration Settings ({self.zoho_region})"


