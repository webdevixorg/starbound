from rest_framework import serializers

from ai_engine.fields import mask_api_key
from ai_engine.models import (
    AIAuditLog,
    AIConfiguration,
    DEFAULT_GEMINI_MODEL,
    ProductBundle,
    PromotionRule,
    SUPPORTED_GEMINI_MODELS,
    SocialCampaign,
    SocialVideoJob,
)
from ai_engine.services.gemini_service import resolve_gemini_model
from app.product.models import Product


class MaskedAPIKeyField(serializers.CharField):
    """
    Accepts plaintext API keys on write (create/rotate) and ALWAYS emits a masked
    hint (e.g., AIzaSy...9xQp) on read so raw credentials never leave the server.
    """

    def to_representation(self, value):
        return mask_api_key(value)


class AIAuditLogSerializer(serializers.ModelSerializer):
    performed_by_username = serializers.SerializerMethodField()
    config_key_name = serializers.CharField(source="config.key_name", read_only=True)

    class Meta:
        model = AIAuditLog
        fields = [
            "id",
            "config",
            "config_key_name",
            "action",
            "performed_by",
            "performed_by_username",
            "details",
            "timestamp",
        ]
        read_only_fields = fields

    def get_performed_by_username(self, obj) -> str:
        user = obj.performed_by
        if not user:
            return "System"
        return getattr(user, "username", None) or getattr(user, "email", None) or str(user.pk)


class AIConfigurationSerializer(serializers.ModelSerializer):
    encrypted_api_key = MaskedAPIKeyField(required=False, allow_blank=False, trim_whitespace=True)
    api_key = serializers.CharField(
        write_only=True,
        required=False,
        allow_blank=False,
        trim_whitespace=True,
        help_text="Optional write alias for encrypted_api_key.",
    )
    verify_before_save = serializers.BooleanField(write_only=True, required=False, default=False)
    usage_percent = serializers.SerializerMethodField()
    resolved_model_name = serializers.SerializerMethodField()
    supported_models = serializers.SerializerMethodField()

    class Meta:
        model = AIConfiguration
        fields = [
            "id",
            "provider",
            "key_name",
            "encrypted_api_key",
            "api_key",
            "key_hint",
            "model_name",
            "resolved_model_name",
            "is_active",
            "daily_token_limit",
            "usage_count",
            "usage_percent",
            "usage_reset_date",
            "last_tested_at",
            "last_test_status",
            "last_test_latency_ms",
            "verify_before_save",
            "supported_models",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "key_hint",
            "usage_count",
            "usage_percent",
            "usage_reset_date",
            "last_tested_at",
            "last_test_status",
            "last_test_latency_ms",
            "resolved_model_name",
            "supported_models",
            "created_at",
            "updated_at",
        ]

    def get_usage_percent(self, obj) -> float:
        if not obj.daily_token_limit:
            return 0.0
        return round(min(100.0, (obj.usage_count / obj.daily_token_limit) * 100.0), 2)

    def get_resolved_model_name(self, obj) -> str:
        return resolve_gemini_model(obj.model_name)

    def get_supported_models(self, obj):
        return [{"value": val, "label": label} for val, label in SUPPORTED_GEMINI_MODELS]

    def validate(self, attrs):
        incoming_key = attrs.pop("api_key", None) or attrs.get("encrypted_api_key")
        if self.instance is None and not incoming_key:
            raise serializers.ValidationError(
                {"encrypted_api_key": "A Gemini API key is required when creating a configuration."}
            )
        if incoming_key:
            if len(incoming_key) < 12:
                raise serializers.ValidationError(
                    {"encrypted_api_key": "API key looks too short. Provide a valid Gemini API key."}
                )
            attrs["encrypted_api_key"] = incoming_key
            attrs["key_hint"] = mask_api_key(incoming_key)

        if "model_name" in attrs:
            attrs["model_name"] = resolve_gemini_model(attrs["model_name"])
        elif self.instance is None:
            attrs["model_name"] = DEFAULT_GEMINI_MODEL

        return attrs


class ProductSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Product
        fields = ["id", "title", "slug", "sku", "price", "sale_price", "stock_quantity"]


class ProductBundleSerializer(serializers.ModelSerializer):
    trigger_product_detail = ProductSummarySerializer(source="trigger_product", read_only=True)
    bundled_products_detail = ProductSummarySerializer(
        source="bundled_products", many=True, read_only=True
    )

    class Meta:
        model = ProductBundle
        fields = [
            "id",
            "bundle_name",
            "trigger_product",
            "trigger_product_detail",
            "bundled_products",
            "bundled_products_detail",
            "discount_percentage",
            "fixed_discount_lkr",
            "promo_code",
            "is_active",
            "active_from",
            "active_until",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class PromotionRuleSerializer(serializers.ModelSerializer):
    class Meta:
        model = PromotionRule
        fields = [
            "id",
            "rule_name",
            "rule_type",
            "promo_code",
            "min_items",
            "threshold_amount_lkr",
            "discount_value_lkr",
            "discount_percentage",
            "is_active",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class AIChatRequestSerializer(serializers.Serializer):
    product_id = serializers.IntegerField(required=False, allow_null=True)
    product_slug = serializers.CharField(required=False, allow_blank=True, max_length=255)
    product_sku = serializers.CharField(required=False, allow_blank=True, max_length=100)
    session_id = serializers.CharField(required=False, allow_blank=True, max_length=128)
    message = serializers.CharField(required=False, allow_blank=True, max_length=1500)
    trigger_type = serializers.ChoiceField(
        choices=("chat", "dwell", "add_to_cart", "exit_intent"),
        default="chat",
    )
    cart_items = serializers.ListField(
        child=serializers.DictField(),
        required=False,
        default=list,
    )
    selected_vehicle = serializers.DictField(required=False, allow_null=True)
    history = serializers.ListField(
        child=serializers.DictField(),
        required=False,
        default=list,
    )


class AIPromotionsRequestSerializer(serializers.Serializer):
    product_id = serializers.IntegerField(required=False, allow_null=True)
    product_slug = serializers.CharField(required=False, allow_blank=True, max_length=255)
    product_sku = serializers.CharField(required=False, allow_blank=True, max_length=100)
    trigger_type = serializers.ChoiceField(
        choices=("init", "dwell", "add_to_cart", "exit_intent"),
        default="init",
    )
    cart_items = serializers.ListField(
        child=serializers.DictField(),
        required=False,
        default=list,
    )
    selected_vehicle = serializers.DictField(required=False, allow_null=True)


class PromoValidationRequestSerializer(serializers.Serializer):
    promo_code = serializers.CharField(required=False, allow_blank=True, max_length=50)
    cart_items = serializers.ListField(
        child=serializers.DictField(),
        required=False,
        default=list,
    )
    subtotal_lkr = serializers.FloatField(required=False, min_value=0.0)


class SocialMarketingGenerateSerializer(serializers.Serializer):
    product_id = serializers.IntegerField(required=False, allow_null=True)
    product_slug = serializers.CharField(required=False, allow_blank=True, max_length=255)
    product_sku = serializers.CharField(required=False, allow_blank=True, max_length=100)
    campaign_goal = serializers.ChoiceField(
        choices=[c[0] for c in SocialCampaign.CAMPAIGN_GOALS],
        default="PRODUCT_SPOTLIGHT",
    )
    tone = serializers.ChoiceField(
        choices=[c[0] for c in SocialCampaign.TONE_CHOICES],
        default="TECHNICAL_TRUSTED",
    )
    platforms = serializers.ListField(
        child=serializers.ChoiceField(choices=("facebook", "instagram", "tiktok", "whatsapp")),
        required=False,
        default=lambda: ["facebook", "instagram", "tiktok", "whatsapp"],
    )
    target_vehicle = serializers.CharField(required=False, allow_blank=True, max_length=150)
    promo_code = serializers.CharField(required=False, allow_blank=True, max_length=50)
    custom_brief = serializers.CharField(required=False, allow_blank=True, max_length=1200)
    language = serializers.ChoiceField(choices=("en", "en_si"), default="en")


class SocialCampaignSerializer(serializers.ModelSerializer):
    product_detail = ProductSummarySerializer(source="product", read_only=True)
    created_by_username = serializers.SerializerMethodField()

    class Meta:
        model = SocialCampaign
        fields = [
            "id",
            "title",
            "product",
            "product_detail",
            "campaign_goal",
            "tone",
            "target_vehicle",
            "promo_code",
            "utm_url",
            "image_url",
            "platforms",
            "generated_copy",
            "status",
            "scheduled_for",
            "published_at",
            "model_used",
            "notes",
            "created_by",
            "created_by_username",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_by", "created_by_username", "created_at", "updated_at"]

    def get_created_by_username(self, obj) -> str:
        user = obj.created_by
        if not user:
            return "Admin"
        return getattr(user, "username", None) or getattr(user, "email", None) or str(user.pk)


class SocialVideoGenerateSerializer(serializers.Serializer):
    product_id = serializers.IntegerField(required=False, allow_null=True)
    product_slug = serializers.CharField(
        required=False, allow_blank=True, allow_null=True, max_length=255
    )
    product_image_url = serializers.CharField(
        required=False, allow_blank=True, allow_null=True, max_length=1000
    )
    category_key = serializers.CharField(max_length=64)
    service_key = serializers.CharField(max_length=64)
    target_vehicle = serializers.CharField(
        required=False, allow_blank=True, allow_null=True, max_length=150, default="Toyota Aqua NHP10"
    )
    sri_lanka_setting = serializers.CharField(
        required=False, allow_blank=True, allow_null=True, max_length=120, default="shaded_driveway"
    )
    hand_style = serializers.CharField(
        required=False, allow_blank=True, allow_null=True, max_length=40, default="black_nitrile_gloves"
    )
    duration_seconds = serializers.IntegerField(min_value=20, max_value=25, default=22)
    resolution = serializers.ChoiceField(choices=("720p", "1080p"), default="720p")
    include_text_overlay = serializers.BooleanField(default=False)
    custom_notes = serializers.CharField(
        required=False, allow_blank=True, allow_null=True, max_length=600
    )
    segment_1_prompt_override = serializers.CharField(
        required=False, allow_blank=True, allow_null=True, max_length=3000
    )
    segment_2_prompt_override = serializers.CharField(
        required=False, allow_blank=True, allow_null=True, max_length=3000
    )


class SocialVideoJobSerializer(serializers.ModelSerializer):
    product_detail = ProductSummarySerializer(source="product", read_only=True)
    created_by_username = serializers.SerializerMethodField()

    class Meta:
        model = SocialVideoJob
        fields = [
            "id",
            "title",
            "product",
            "product_detail",
            "category_key",
            "service_key",
            "target_vehicle",
            "sri_lanka_setting",
            "hand_style",
            "duration_seconds",
            "resolution",
            "aspect_ratio",
            "include_text_overlay",
            "custom_notes",
            "product_image_url",
            "segment_1_prompt",
            "segment_2_prompt",
            "status",
            "progress_percent",
            "progress_stage",
            "model_used",
            "video_url",
            "file_size_bytes",
            "error_message",
            "created_by",
            "created_by_username",
            "created_at",
            "updated_at",
            "completed_at",
        ]
        read_only_fields = fields

    def get_created_by_username(self, obj) -> str:
        user = obj.created_by
        if not user:
            return "Admin"
        return getattr(user, "username", None) or getattr(user, "email", None) or str(user.pk)
