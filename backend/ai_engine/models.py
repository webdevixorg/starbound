import uuid
from decimal import Decimal
from django.conf import settings
from django.db import models
from django.utils import timezone

from ai_engine.fields import EncryptedCharField, mask_api_key

DEFAULT_GEMINI_MODEL = "gemini-4-hydrogen"

SUPPORTED_GEMINI_MODELS = (
    ("gemini-4-hydrogen", "Gemini 4 Hydrogen (Recommended - Fast & Balanced)"),
    ("gemini-4-neon", "Gemini 4 Neon (Frontier Speed & Intelligence)"),
    ("gemini-4-carbon", "Gemini 4 Carbon (Deepest Reasoning)"),
    ("gemini-3.5-flash-lite", "Gemini 3.5 Flash-Lite (Ultra Low Latency)"),
    ("gemini-3.1-flash-lite", "Gemini 3.1 Flash-Lite (High Throughput)"),
)


class AIConfiguration(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    provider = models.CharField(max_length=50, default="google_gemini")
    key_name = models.CharField(max_length=100, help_text="e.g., Primary Production Key")
    encrypted_api_key = EncryptedCharField(help_text="Stored encrypted via Fernet FIELD_ENCRYPTION_KEY")
    key_hint = models.CharField(
        max_length=32,
        blank=True,
        default="",
        help_text="Stores masked key hint, e.g., AIzaSy...9xQp",
    )
    model_name = models.CharField(max_length=64, default=DEFAULT_GEMINI_MODEL)
    is_active = models.BooleanField(default=False)
    daily_token_limit = models.PositiveIntegerField(default=1000000)
    usage_count = models.PositiveIntegerField(default=0)
    usage_reset_date = models.DateField(default=timezone.localdate)
    last_tested_at = models.DateTimeField(null=True, blank=True)
    last_test_status = models.CharField(max_length=32, blank=True, default="")
    last_test_latency_ms = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "AI Configuration"
        verbose_name_plural = "AI Configurations"
        ordering = ["-is_active", "-updated_at"]

    def save(self, *args, **kwargs):
        if self.encrypted_api_key and not self.key_hint:
            self.key_hint = mask_api_key(self.encrypted_api_key)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.key_name} ({self.model_name}) - Active: {self.is_active}"


class AIAuditLog(models.Model):
    ACTION_CHOICES = (
        ("CREATED", "Key Created"),
        ("ROTATED", "Key Rotated"),
        ("ACTIVATED", "Key Activated"),
        ("DEACTIVATED", "Key Deactivated"),
        ("TESTED", "Key Tested"),
    )
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    config = models.ForeignKey(
        AIConfiguration,
        on_delete=models.CASCADE,
        related_name="audit_logs",
    )
    action = models.CharField(max_length=20, choices=ACTION_CHOICES)
    performed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )
    details = models.JSONField(default=dict, blank=True)
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "AI Audit Log"
        verbose_name_plural = "AI Audit Logs"
        ordering = ["-timestamp"]

    def __str__(self):
        return f"{self.action} on {self.config.key_name} at {self.timestamp}"


class ProductBundle(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    bundle_name = models.CharField(max_length=150)
    trigger_product = models.ForeignKey(
        "app.Product",
        on_delete=models.CASCADE,
        related_name="primary_bundles",
    )
    bundled_products = models.ManyToManyField(
        "app.Product",
        related_name="bundle_members",
        help_text="Restricted to courier-compatible items: filters, wipers, plugs, sensors.",
    )
    discount_percentage = models.DecimalField(
        max_digits=5, decimal_places=2, default=Decimal("0.00")
    )
    fixed_discount_lkr = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("0.00")
    )
    promo_code = models.CharField(max_length=50, unique=True)
    is_active = models.BooleanField(default=True)
    active_from = models.DateTimeField(default=timezone.now)
    active_until = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Product Bundle"
        verbose_name_plural = "Product Bundles"
        ordering = ["-created_at"]

    def is_currently_valid(self) -> bool:
        if not self.is_active:
            return False
        now_dt = timezone.now()
        if self.active_from and now_dt < self.active_from:
            return False
        if self.active_until and now_dt > self.active_until:
            return False
        return True

    def __str__(self):
        return f"{self.bundle_name} [{self.promo_code}]"


class PromotionRule(models.Model):
    DISCOUNT_TYPES = (
        ("TIERED", "Tiered Cart Threshold"),
        ("SOCIAL_SHARE", "Social Proof / Share Unlock"),
        ("EXIT_INTENT", "Hesitation Voucher"),
    )
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    rule_name = models.CharField(max_length=100)
    rule_type = models.CharField(max_length=20, choices=DISCOUNT_TYPES)
    promo_code = models.CharField(max_length=50, blank=True, default="", db_index=True)
    min_items = models.PositiveSmallIntegerField(default=0)
    threshold_amount_lkr = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("0.00")
    )
    discount_value_lkr = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("0.00")
    )
    discount_percentage = models.DecimalField(
        max_digits=5, decimal_places=2, default=Decimal("0.00")
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Promotion Rule"
        verbose_name_plural = "Promotion Rules"
        ordering = ["rule_type", "min_items", "threshold_amount_lkr"]

    def __str__(self):
        return f"{self.rule_name} ({self.rule_type})"


class SocialCampaign(models.Model):
    CAMPAIGN_GOALS = (
        ("PRODUCT_SPOTLIGHT", "Product Spotlight"),
        ("FLASH_SALE", "Flash Sale / Discount"),
        ("MAINTENANCE_TIP", "Maintenance Tip"),
        ("BUNDLE_DEAL", "Service Bundle Deal"),
        ("NEW_ARRIVAL", "New Arrival / Restock"),
        ("TRUST_PROOF", "Customer Trust & Fitment"),
    )
    TONE_CHOICES = (
        ("TECHNICAL_TRUSTED", "Technical & Trusted"),
        ("HIGH_ENERGY", "High-Energy Promo"),
        ("EDUCATIONAL", "Educational / Mechanic Tip"),
        ("URGENT", "Urgent / Limited Stock"),
    )
    STATUS_CHOICES = (
        ("DRAFT", "Draft"),
        ("SCHEDULED", "Scheduled"),
        ("PUBLISHED", "Published"),
        ("ARCHIVED", "Archived"),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title = models.CharField(max_length=200)
    product = models.ForeignKey(
        "app.Product",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="social_campaigns",
    )
    campaign_goal = models.CharField(
        max_length=32, choices=CAMPAIGN_GOALS, default="PRODUCT_SPOTLIGHT"
    )
    tone = models.CharField(
        max_length=32, choices=TONE_CHOICES, default="TECHNICAL_TRUSTED"
    )
    target_vehicle = models.CharField(max_length=150, blank=True, default="")
    promo_code = models.CharField(max_length=50, blank=True, default="")
    utm_url = models.URLField(max_length=500, blank=True, default="")
    image_url = models.CharField(max_length=500, blank=True, default="")
    platforms = models.JSONField(default=list, blank=True)
    generated_copy = models.JSONField(default=dict, blank=True)
    status = models.CharField(
        max_length=20, choices=STATUS_CHOICES, default="DRAFT", db_index=True
    )
    scheduled_for = models.DateTimeField(null=True, blank=True)
    published_at = models.DateTimeField(null=True, blank=True)
    model_used = models.CharField(max_length=64, blank=True, default="")
    notes = models.TextField(blank=True, default="")
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="social_campaigns",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Social Media Campaign"
        verbose_name_plural = "Social Media Campaigns"
        ordering = ["-updated_at"]

    def __str__(self):
        return f"{self.title} ({self.status})"


class SocialVideoJob(models.Model):
    STATUS_CHOICES = (
        ("QUEUED", "Queued"),
        ("PREPARING", "Preparing Reference Image"),
        ("GENERATING_BASE", "Generating Base Clip (0–15s)"),
        ("EXTENDING", "Extending to 20–25s & Reveal"),
        ("UPLOADING", "Saving Final MP4"),
        ("COMPLETED", "Completed"),
        ("FAILED", "Failed"),
    )
    RESOLUTION_CHOICES = (
        ("720p", "720p Vertical HD (720×1280)"),
        ("1080p", "1080p Vertical Full HD (1080×1920)"),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title = models.CharField(max_length=200)
    product = models.ForeignKey(
        "app.Product",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="social_videos",
    )
    category_key = models.CharField(max_length=64, db_index=True)
    service_key = models.CharField(max_length=64, db_index=True)
    target_vehicle = models.CharField(max_length=150, blank=True, default="Toyota Aqua NHP10")
    sri_lanka_setting = models.CharField(
        max_length=120, blank=True, default="shaded_driveway"
    )
    hand_style = models.CharField(max_length=40, blank=True, default="black_nitrile_gloves")
    duration_seconds = models.PositiveSmallIntegerField(default=22)
    resolution = models.CharField(
        max_length=16, choices=RESOLUTION_CHOICES, default="720p"
    )
    aspect_ratio = models.CharField(max_length=10, default="9:16")
    include_text_overlay = models.BooleanField(default=False)
    custom_notes = models.TextField(blank=True, default="")

    product_image_url = models.CharField(max_length=500, blank=True, default="")
    segment_1_prompt = models.TextField(blank=True, default="")
    segment_2_prompt = models.TextField(blank=True, default="")

    status = models.CharField(
        max_length=24, choices=STATUS_CHOICES, default="QUEUED", db_index=True
    )
    progress_percent = models.PositiveSmallIntegerField(default=0)
    progress_stage = models.CharField(max_length=200, blank=True, default="Queued")
    model_used = models.CharField(max_length=64, blank=True, default="gemini-omni-1.2-flash")
    base_interaction_id = models.CharField(max_length=160, blank=True, default="")
    final_interaction_id = models.CharField(max_length=160, blank=True, default="")

    video_url = models.CharField(max_length=600, blank=True, default="")
    file_size_bytes = models.PositiveBigIntegerField(default=0)
    error_message = models.TextField(blank=True, default="")

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="social_videos",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "Social AI Video Job"
        verbose_name_plural = "Social AI Video Jobs"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.title} [{self.status} - {self.duration_seconds}s]"
