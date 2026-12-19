from django.contrib import admin
from ai_engine.models import (
    AIConfiguration,
    AIAuditLog,
    ProductBundle,
    PromotionRule,
    SocialCampaign,
    SocialVideoJob,
)


@admin.register(AIConfiguration)
class AIConfigurationAdmin(admin.ModelAdmin):
    list_display = (
        "key_name",
        "provider",
        "model_name",
        "key_hint",
        "is_active",
        "usage_count",
        "daily_token_limit",
        "updated_at",
    )
    list_filter = ("provider", "is_active", "model_name")
    readonly_fields = ("key_hint", "usage_count", "last_tested_at", "last_test_status", "last_test_latency_ms")


@admin.register(AIAuditLog)
class AIAuditLogAdmin(admin.ModelAdmin):
    list_display = ("action", "config", "performed_by", "timestamp")
    list_filter = ("action",)
    readonly_fields = ("config", "action", "performed_by", "details", "timestamp")


@admin.register(ProductBundle)
class ProductBundleAdmin(admin.ModelAdmin):
    list_display = (
        "bundle_name",
        "trigger_product",
        "promo_code",
        "discount_percentage",
        "fixed_discount_lkr",
        "is_active",
    )
    list_filter = ("is_active",)
    search_fields = ("bundle_name", "promo_code")


@admin.register(PromotionRule)
class PromotionRuleAdmin(admin.ModelAdmin):
    list_display = (
        "rule_name",
        "rule_type",
        "promo_code",
        "min_items",
        "threshold_amount_lkr",
        "discount_percentage",
        "discount_value_lkr",
        "is_active",
    )
    list_filter = ("rule_type", "is_active")


@admin.register(SocialCampaign)
class SocialCampaignAdmin(admin.ModelAdmin):
    list_display = (
        "title",
        "campaign_goal",
        "status",
        "promo_code",
        "scheduled_for",
        "updated_at",
    )
    list_filter = ("status", "campaign_goal", "tone")
    search_fields = ("title", "target_vehicle", "promo_code")


@admin.register(SocialVideoJob)
class SocialVideoJobAdmin(admin.ModelAdmin):
    list_display = (
        "title",
        "category_key",
        "service_key",
        "duration_seconds",
        "resolution",
        "status",
        "progress_percent",
        "created_at",
    )
    list_filter = ("status", "category_key", "resolution")
    search_fields = ("title", "target_vehicle", "service_key")
