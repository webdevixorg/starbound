import logging
from decimal import Decimal
from typing import Optional

from django.db.models import Q
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from ai_engine.models import (
    AIAuditLog,
    AIConfiguration,
    ProductBundle,
    PromotionRule,
    SUPPORTED_GEMINI_MODELS,
    SocialCampaign,
    SocialVideoJob,
)
from ai_engine.permissions import IsAdminOrStaff, IsSuperAdmin
from ai_engine.serializers import (
    AIAuditLogSerializer,
    AIChatRequestSerializer,
    AIConfigurationSerializer,
    AIPromotionsRequestSerializer,
    ProductBundleSerializer,
    PromoValidationRequestSerializer,
    PromotionRuleSerializer,
    SocialCampaignSerializer,
    SocialMarketingGenerateSerializer,
    SocialVideoGenerateSerializer,
    SocialVideoJobSerializer,
)
from ai_engine.services.gemini_service import (
    GeminiService,
    build_context_payload,
    build_personalized_pitch,
    build_share_url,
    build_social_proof_badge,
    evaluate_tiered_status,
)
from ai_engine.services.key_manager import KeyManager
from ai_engine.services.social_marketing_service import SocialMarketingService
from ai_engine.services.social_video_service import (
    SocialVideoService,
    build_detailing_video_prompts,
    get_video_presets_payload,
    resolve_product_public_image_url,
)
from ai_engine.throttling import AISalesAnonThrottle, AISalesUserThrottle
from app.product.models import Product

logger = logging.getLogger(__name__)


def _resolve_product(
    product_id: Optional[int] = None,
    product_slug: str = "",
    product_sku: str = "",
) -> Optional[Product]:
    qs = Product.objects.select_related("brand", "model").prefetch_related(
        "compatible_vehicles", "images"
    )
    if product_id:
        prod = qs.filter(id=product_id).first()
        if prod:
            return prod
    if product_slug:
        prod = qs.filter(slug=product_slug).first()
        if prod:
            return prod
    if product_sku:
        prod = qs.filter(sku__iexact=product_sku).first()
        if prod:
            return prod
    return None


class AIConfigurationViewSet(viewsets.ModelViewSet):
    """
    Superadmin control plane for managing encrypted Gemini API keys,
    toggling active keys (instant kill-switch & zero-downtime rotation),
    adjusting model/token budgets, running diagnostics, and reading audit logs.
    """

    queryset = AIConfiguration.objects.all().order_by("-is_active", "-updated_at")
    serializer_class = AIConfigurationSerializer
    permission_classes = [IsSuperAdmin]
    pagination_class = None

    def list(self, request, *args, **kwargs):
        queryset = self.get_queryset()
        serializer = self.get_serializer(queryset, many=True)
        recent_logs = AIAuditLog.objects.select_related("config", "performed_by")[:50]
        return Response(
            {
                "results": serializer.data,
                "audit_logs": AIAuditLogSerializer(recent_logs, many=True).data,
                "supported_models": [
                    {"value": val, "label": label} for val, label in SUPPORTED_GEMINI_MODELS
                ],
            }
        )

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        verify_before_save = serializer.validated_data.pop("verify_before_save", False)

        if verify_before_save:
            # Verify connectivity before persisting to Neon DB
            temp_cfg = AIConfiguration(**serializer.validated_data)
            try:
                output_text, tokens_used, used_model = GeminiService._invoke_interactions_api(
                    api_key=temp_cfg.encrypted_api_key,
                    model_name=temp_cfg.model_name,
                    user_input="Respond with the single word: ONLINE",
                )
            except Exception as exc:
                return Response(
                    {
                        "detail": f"Connectivity verification failed before save: {str(exc)[:240]}",
                        "verified": False,
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

        instance = serializer.save()
        AIAuditLog.objects.create(
            config=instance,
            action="CREATED",
            performed_by=request.user,
            details={
                "model_name": instance.model_name,
                "key_hint": instance.key_hint,
                "is_active": instance.is_active,
                "verified_on_create": bool(verify_before_save),
            },
        )
        KeyManager.invalidate_cache()
        output = self.get_serializer(instance)
        return Response(output.data, status=status.HTTP_201_CREATED)

    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()
        was_active = instance.is_active
        key_rotated = bool(request.data.get("encrypted_api_key") or request.data.get("api_key"))

        serializer = self.get_serializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.validated_data.pop("verify_before_save", None)
        updated = serializer.save()

        actions_logged = []
        if key_rotated:
            AIAuditLog.objects.create(
                config=updated,
                action="ROTATED",
                performed_by=request.user,
                details={"new_key_hint": updated.key_hint, "model_name": updated.model_name},
            )
            actions_logged.append("ROTATED")

        if updated.is_active != was_active:
            action_name = "ACTIVATED" if updated.is_active else "DEACTIVATED"
            AIAuditLog.objects.create(
                config=updated,
                action=action_name,
                performed_by=request.user,
                details={
                    "model_name": updated.model_name,
                    "daily_token_limit": updated.daily_token_limit,
                },
            )
            actions_logged.append(action_name)

        if not actions_logged:
            AIAuditLog.objects.create(
                config=updated,
                action="ROTATED",
                performed_by=request.user,
                details={
                    "updated_fields": sorted(
                        [k for k in request.data.keys() if k not in ("encrypted_api_key", "api_key")]
                    ),
                    "model_name": updated.model_name,
                    "daily_token_limit": updated.daily_token_limit,
                },
            )

        KeyManager.invalidate_cache()
        return Response(self.get_serializer(updated).data)

    @action(detail=True, methods=["post"], url_path="test")
    def test_connection(self, request, pk=None):
        config = self.get_object()
        result = GeminiService.test_connection(config)
        AIAuditLog.objects.create(
            config=config,
            action="TESTED",
            performed_by=request.user,
            details={
                "status": result.get("status"),
                "latency_ms": result.get("latency_ms"),
                "model_used": result.get("model_used"),
                "tokens_used": result.get("tokens_used", 0),
                "error": result.get("error", ""),
            },
        )
        config.refresh_from_db()
        return Response(
            {
                **result,
                "config": self.get_serializer(config).data,
            },
            status=status.HTTP_200_OK if result.get("ok") else status.HTTP_502_BAD_GATEWAY,
        )

    @action(detail=False, methods=["get"], url_path="audit-logs")
    def audit_logs(self, request):
        logs = AIAuditLog.objects.select_related("config", "performed_by")[:100]
        return Response(AIAuditLogSerializer(logs, many=True).data)


class ProductBundleViewSet(viewsets.ModelViewSet):
    queryset = ProductBundle.objects.select_related("trigger_product").prefetch_related(
        "bundled_products"
    )
    serializer_class = ProductBundleSerializer
    permission_classes = [IsSuperAdmin]
    pagination_class = None


class PromotionRuleViewSet(viewsets.ModelViewSet):
    queryset = PromotionRule.objects.all()
    serializer_class = PromotionRuleSerializer
    permission_classes = [IsSuperAdmin]
    pagination_class = None


class AIChatAPIView(APIView):
    """
    Public/Authenticated AI Sales Assistant gateway.
    POST /api/ai/chat/
    """

    permission_classes = [AllowAny]
    throttle_classes = [AISalesAnonThrottle, AISalesUserThrottle]

    def post(self, request):
        serializer = AIChatRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        product = _resolve_product(
            product_id=data.get("product_id"),
            product_slug=data.get("product_slug", ""),
            product_sku=data.get("product_sku", ""),
        )
        trigger_type = data.get("trigger_type", "chat")
        message = (data.get("message") or "").strip()
        if not message:
            if trigger_type == "dwell":
                message = "Checking fitment for this part. Can you help confirm compatibility and recommend a service bundle?"
            elif trigger_type == "add_to_cart":
                message = "I just added this item to my cart. Is there a courier-compatible bundle deal I can pair with it?"
            elif trigger_type == "exit_intent":
                message = "I am hesitating before completing checkout. What dispatch speed or bundle incentive is available?"
            else:
                message = "Can you advise on fitment and recommended maintenance bundle options for this part?"

        payload = GeminiService.generate_sales_response(
            product=product,
            message=message,
            trigger_type=trigger_type,
            cart_items=data.get("cart_items", []),
            selected_vehicle=data.get("selected_vehicle"),
            history=data.get("history", []),
        )
        return Response(payload, status=status.HTTP_200_OK)


class AIPromotionsAPIView(APIView):
    """
    Fast DB-backed promotional & behavioral trigger hydration endpoint.
    POST /api/ai/promotions/
    """

    permission_classes = [AllowAny]
    throttle_classes = [AISalesAnonThrottle, AISalesUserThrottle]

    def post(self, request):
        serializer = AIPromotionsRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        product = _resolve_product(
            product_id=data.get("product_id"),
            product_slug=data.get("product_slug", ""),
            product_sku=data.get("product_sku", ""),
        )
        cart_items = data.get("cart_items", [])
        selected_vehicle = data.get("selected_vehicle")
        _, promotions = build_context_payload(product, cart_items, selected_vehicle)

        total_qty = sum(int(i.get("quantity", 1) or 1) for i in cart_items)
        subtotal_lkr = sum(
            float(i.get("price", 0) or 0) * int(i.get("quantity", 1) or 1)
            for i in cart_items
        )

        primary = promotions[0] if promotions else None
        tier_status = evaluate_tiered_status(total_qty, subtotal_lkr)
        bundle_offer = (
            {
                "is_available": True,
                "bundle_id": primary["bundle_id"],
                "title": primary["name"],
                "savings_label": primary["savings_label"],
                "discounted_total_lkr": primary["discounted_total_lkr"],
                "promo_code": primary["promo_code"],
                "items": primary["items"],
            }
            if primary
            else {"is_available": False}
        )

        social_share_card = {
            "should_display": bool(product),
            "share_title": f"Share & Unlock Extra 5% Off ({product.sku if product else 'CREW5'})",
            "share_summary": (
                "Share this verified OEM deal to your Sri Lankan car club (Aqua / Vezel / Wagon R Crew) "
                "and apply code CREW5 at checkout."
            ),
            "share_url": build_share_url(product, "CREW5"),
            "promo_code": "CREW5",
            "platforms": ["whatsapp", "copy"],
        }

        personalized_pitch = build_personalized_pitch(
            product=product,
            selected_vehicle=selected_vehicle,
            primary_bundle=primary,
            tier_status=tier_status,
        )

        return Response(
            {
                "bundle_offer": bundle_offer,
                "social_share_card": social_share_card,
                "social_proof_badge": build_social_proof_badge(product),
                "tier_status": tier_status,
                "personalized_pitch": personalized_pitch,
                "trigger_prompts": {
                    "dwell": "Checking fitment for your vehicle? Let me confirm compatibility with your chassis code.",
                    "add_to_cart": (
                        f"Add {primary['bundled_title']} into the same parcel for {primary['savings_label']}!"
                        if primary
                        else "Add a second lightweight maintenance part to unlock 8% instant rebate!"
                    ),
                    "exit_intent": "Finalizing your maintenance kit today? Complete order within 2 hours for prioritized Island-wide Courier Dispatch.",
                },
            },
            status=status.HTTP_200_OK,
        )


class ValidatePromoCodeAPIView(APIView):
    """
    Validates dynamic AI bundle promo codes, social-share codes (e.g., CREW5),
    and automatic tiered cart rebates for checkout.
    POST /api/ai/promotions/validate/
    """

    permission_classes = [AllowAny]
    throttle_classes = [AISalesAnonThrottle, AISalesUserThrottle]

    def post(self, request):
        serializer = PromoValidationRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        code = (data.get("promo_code") or "").strip().upper()
        cart_items = data.get("cart_items") or []

        total_qty = sum(int(i.get("quantity", 1) or 1) for i in cart_items)
        computed_subtotal = sum(
            float(i.get("price", 0) or 0) * int(i.get("quantity", 1) or 1)
            for i in cart_items
        )
        subtotal = float(data.get("subtotal_lkr") if data.get("subtotal_lkr") is not None else computed_subtotal)

        tier = evaluate_tiered_status(total_qty, subtotal)
        tier_discount_lkr = round(subtotal * (tier["discount_percent"] / 100.0), 2)

        promo_valid = False
        promo_discount_lkr = 0.0
        promo_label = ""
        promo_percent = 0.0
        message = ""

        if code:
            # 1. Check active ProductBundle promo codes
            bundle = ProductBundle.objects.filter(promo_code__iexact=code, is_active=True).first()
            if bundle and bundle.is_currently_valid():
                pct = float(bundle.discount_percentage or Decimal("0"))
                fixed = float(bundle.fixed_discount_lkr or Decimal("0"))
                promo_discount_lkr = round((subtotal * pct / 100.0) + fixed, 2)
                promo_percent = pct
                promo_valid = True
                promo_label = f"{bundle.bundle_name} ({code})"
                message = f"Bundle code {code} applied!"
            else:
                # 2. Check active PromotionRule promo codes
                rule = PromotionRule.objects.filter(
                    Q(promo_code__iexact=code),
                    is_active=True,
                ).first()
                if rule and subtotal >= float(rule.threshold_amount_lkr or Decimal("0")):
                    pct = float(rule.discount_percentage or Decimal("0"))
                    fixed = float(rule.discount_value_lkr or Decimal("0"))
                    promo_discount_lkr = round((subtotal * pct / 100.0) + fixed, 2)
                    promo_percent = pct
                    promo_valid = True
                    promo_label = f"{rule.rule_name} ({code})"
                    message = f"Promo code {code} applied!"
                elif code == "COMBO10" and total_qty >= 2:
                    promo_percent = 10.0
                    promo_discount_lkr = round(subtotal * 0.10, 2)
                    promo_valid = True
                    promo_label = "Smart Service Combo (COMBO10 — 10% Off)"
                    message = "10% Smart Bundle discount applied!"
                elif code == "COMBO10" and total_qty < 2:
                    message = "Add at least 2 items to your cart to activate COMBO10."
                elif code == "CREW5":
                    promo_percent = 5.0
                    promo_discount_lkr = round(subtotal * 0.05, 2)
                    promo_valid = True
                    promo_label = "Car Club Share Unlock (CREW5 — 5% Off)"
                    message = "5% Social Share discount (CREW5) applied!"
                elif code == "EXPRESS5":
                    promo_percent = 5.0
                    promo_discount_lkr = round(subtotal * 0.05, 2)
                    promo_valid = True
                    promo_label = "Priority Dispatch Voucher (EXPRESS5 — 5% Off)"
                    message = "5% Priority Dispatch voucher applied!"
                else:
                    message = f"Promo code '{code}' is invalid or inactive."

        # Choose the highest customer-favorable discount (or stack CREW5 + tiered up to 15% cap)
        if promo_valid and code == "CREW5" and tier_discount_lkr > 0:
            combined_pct = min(15.0, tier["discount_percent"] + promo_percent)
            final_discount_lkr = round(subtotal * (combined_pct / 100.0), 2)
            applied_label = f"{tier['label']} + {promo_label}"
        elif promo_valid and promo_discount_lkr >= tier_discount_lkr:
            final_discount_lkr = promo_discount_lkr
            applied_label = promo_label
        elif tier_discount_lkr > 0:
            final_discount_lkr = tier_discount_lkr
            applied_label = tier["label"]
            if not code:
                message = tier["label"]
        else:
            final_discount_lkr = 0.0
            applied_label = ""

        return Response(
            {
                "valid": promo_valid if code else True,
                "promo_code": code if promo_valid else "",
                "discount_lkr": round(min(subtotal, final_discount_lkr), 2),
                "applied_label": applied_label,
                "message": message,
                "tier_status": tier,
                "express_delivery_subsidized": bool(tier.get("express_delivery_subsidized")),
            },
            status=status.HTTP_200_OK,
        )


class SocialMarketingGenerateAPIView(APIView):
    """
    Admin Social Media Marketing AI Generator.
    POST /api/admin/social-marketing/generate/
    """

    permission_classes = [IsAdminOrStaff]

    def post(self, request):
        serializer = SocialMarketingGenerateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        product = _resolve_product(
            product_id=data.get("product_id"),
            product_slug=data.get("product_slug", ""),
            product_sku=data.get("product_sku", ""),
        )
        payload = SocialMarketingService.generate_campaign_kit(
            product=product,
            campaign_goal=data.get("campaign_goal", "PRODUCT_SPOTLIGHT"),
            tone=data.get("tone", "TECHNICAL_TRUSTED"),
            platforms=data.get("platforms"),
            target_vehicle=data.get("target_vehicle", ""),
            promo_code=data.get("promo_code", ""),
            custom_brief=data.get("custom_brief", ""),
            language=data.get("language", "en"),
        )
        return Response(payload, status=status.HTTP_200_OK)


class SocialCampaignViewSet(viewsets.ModelViewSet):
    """
    Admin CRUD, scheduling, duplication, and publication tracking for social media campaigns.
    /api/admin/social-campaigns/
    """

    queryset = SocialCampaign.objects.select_related("product", "created_by").all()
    serializer_class = SocialCampaignSerializer
    permission_classes = [IsAdminOrStaff]
    pagination_class = None

    def get_queryset(self):
        qs = super().get_queryset()
        status_filter = (self.request.query_params.get("status") or "").strip().upper()
        if status_filter and status_filter != "ALL":
            qs = qs.filter(status=status_filter)
        search = (self.request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(
                Q(title__icontains=search)
                | Q(promo_code__icontains=search)
                | Q(target_vehicle__icontains=search)
            )
        return qs

    def perform_create(self, serializer):
        scheduled_for = serializer.validated_data.get("scheduled_for")
        status_val = serializer.validated_data.get("status", "DRAFT")
        published_at = timezone.now() if status_val == "PUBLISHED" else None
        if scheduled_for and status_val == "DRAFT":
            status_val = "SCHEDULED"
        serializer.save(
            created_by=self.request.user,
            status=status_val,
            published_at=published_at,
        )

    @action(detail=True, methods=["post"], url_path="mark-published")
    def mark_published(self, request, pk=None):
        campaign = self.get_object()
        campaign.status = "PUBLISHED"
        campaign.published_at = timezone.now()
        campaign.save(update_fields=["status", "published_at", "updated_at"])
        return Response(self.get_serializer(campaign).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"], url_path="duplicate")
    def duplicate(self, request, pk=None):
        original = self.get_object()
        clone = SocialCampaign.objects.create(
            title=f"{original.title} (Copy)"[:200],
            product=original.product,
            campaign_goal=original.campaign_goal,
            tone=original.tone,
            target_vehicle=original.target_vehicle,
            promo_code=original.promo_code,
            utm_url=original.utm_url,
            image_url=original.image_url,
            platforms=list(original.platforms or []),
            generated_copy=dict(original.generated_copy or {}),
            status="DRAFT",
            scheduled_for=None,
            published_at=None,
            model_used=original.model_used,
            notes=original.notes,
            created_by=request.user,
        )
        return Response(self.get_serializer(clone).data, status=status.HTTP_201_CREATED)


class SocialVideoPresetsAPIView(APIView):
    """
    Returns detailing categories, sub-services, Sri Lankan settings, hand styles,
    and platform options for the AI Short Video Studio.
    GET /api/admin/social-videos/presets/
    """

    permission_classes = [IsAdminOrStaff]

    def get(self, request):
        return Response(get_video_presets_payload(), status=status.HTTP_200_OK)


class SocialVideoPromptPreviewAPIView(APIView):
    """
    Builds and previews the exact 15s + 5–10s vertical detailing prompts before generation.
    POST /api/admin/social-videos/preview-prompt/
    """

    permission_classes = [IsAdminOrStaff]

    def post(self, request):
        serializer = SocialVideoGenerateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        product = _resolve_product(
            product_id=data.get("product_id"),
            product_slug=data.get("product_slug") or "",
        )
        image_url = resolve_product_public_image_url(
            product, override_url=data.get("product_image_url") or ""
        )
        target_vehicle = (data.get("target_vehicle") or "Toyota Aqua NHP10").strip() or "Toyota Aqua NHP10"
        sri_lanka_setting = (data.get("sri_lanka_setting") or "shaded_driveway").strip() or "shaded_driveway"
        hand_style = (data.get("hand_style") or "black_nitrile_gloves").strip() or "black_nitrile_gloves"
        custom_notes = data.get("custom_notes") or ""
        title, seg1, seg2 = build_detailing_video_prompts(
            product=product,
            category_key=data["category_key"],
            service_key=data["service_key"],
            target_vehicle=target_vehicle,
            sri_lanka_setting=sri_lanka_setting,
            hand_style=hand_style,
            duration_seconds=data.get("duration_seconds", 22),
            include_text_overlay=bool(data.get("include_text_overlay", False)),
            custom_notes=custom_notes,
            has_product_reference_image=bool(image_url),
        )
        return Response(
            {
                "title": title,
                "product_image_url": image_url,
                "segment_1_prompt": seg1,
                "segment_2_prompt": seg2,
                "duration_seconds": data.get("duration_seconds", 22),
                "aspect_ratio": "9:16",
            },
            status=status.HTTP_200_OK,
        )


class SocialVideoJobViewSet(viewsets.ModelViewSet):
    """
    Lists, creates (launches async Gemini Omni 1.2 Flash generation), polls,
    retries, and deletes 20–25s vertical detailing short video jobs.
    /api/admin/social-videos/
    """

    queryset = SocialVideoJob.objects.select_related("product", "created_by").all()
    serializer_class = SocialVideoJobSerializer
    permission_classes = [IsAdminOrStaff]
    pagination_class = None
    http_method_names = ["get", "post", "delete", "head", "options"]

    def get_queryset(self):
        qs = super().get_queryset()
        status_filter = (self.request.query_params.get("status") or "").strip().upper()
        if status_filter and status_filter != "ALL":
            qs = qs.filter(status=status_filter)
        return qs

    def _recover_stale_video_jobs(self):
        try:
            from accounting.services.job_queue import recover_stale_jobs

            recover_stale_jobs(stale_minutes=15)
        except Exception:
            pass

    def list(self, request, *args, **kwargs):
        self._recover_stale_video_jobs()
        queryset = self.filter_queryset(self.get_queryset())[:40]
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

    def retrieve(self, request, *args, **kwargs):
        self._recover_stale_video_jobs()
        return super().retrieve(request, *args, **kwargs)

    def create(self, request, *args, **kwargs):
        serializer = SocialVideoGenerateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        product = _resolve_product(
            product_id=data.get("product_id"),
            product_slug=data.get("product_slug") or "",
        )
        image_url = resolve_product_public_image_url(
            product, override_url=data.get("product_image_url") or ""
        )
        target_vehicle = (data.get("target_vehicle") or "Toyota Aqua NHP10").strip() or "Toyota Aqua NHP10"
        sri_lanka_setting = (data.get("sri_lanka_setting") or "shaded_driveway").strip() or "shaded_driveway"
        hand_style = (data.get("hand_style") or "black_nitrile_gloves").strip() or "black_nitrile_gloves"
        custom_notes = data.get("custom_notes") or ""

        title, default_seg1, default_seg2 = build_detailing_video_prompts(
            product=product,
            category_key=data["category_key"],
            service_key=data["service_key"],
            target_vehicle=target_vehicle,
            sri_lanka_setting=sri_lanka_setting,
            hand_style=hand_style,
            duration_seconds=data.get("duration_seconds", 22),
            include_text_overlay=bool(data.get("include_text_overlay", False)),
            custom_notes=custom_notes,
            has_product_reference_image=bool(image_url),
        )

        seg1 = (data.get("segment_1_prompt_override") or "").strip() or default_seg1
        seg2 = (data.get("segment_2_prompt_override") or "").strip() or default_seg2

        job = SocialVideoJob.objects.create(
            title=title,
            product=product,
            category_key=data["category_key"],
            service_key=data["service_key"],
            target_vehicle=target_vehicle[:150],
            sri_lanka_setting=sri_lanka_setting[:120],
            hand_style=hand_style[:40],
            duration_seconds=data.get("duration_seconds", 22),
            resolution=data.get("resolution", "720p"),
            aspect_ratio="9:16",
            include_text_overlay=bool(data.get("include_text_overlay", False)),
            custom_notes=custom_notes,
            product_image_url=(image_url or "")[:500],
            segment_1_prompt=seg1,
            segment_2_prompt=seg2,
            status="QUEUED",
            progress_percent=5,
            progress_stage="Queued for Gemini Omni 1.2 Flash video generation...",
            created_by=request.user,
        )

        SocialVideoService.launch_background_job(str(job.id))
        return Response(
            self.get_serializer(job).data,
            status=status.HTTP_202_ACCEPTED,
        )

    @action(detail=True, methods=["post"], url_path="retry")
    def retry(self, request, pk=None):
        job = self.get_object()
        job.status = "QUEUED"
        job.progress_percent = 5
        job.progress_stage = "Re-queued for Gemini Omni 1.2 Flash video generation..."
        job.error_message = ""
        job.video_url = ""
        job.completed_at = None
        job.save(
            update_fields=[
                "status",
                "progress_percent",
                "progress_stage",
                "error_message",
                "video_url",
                "completed_at",
                "updated_at",
            ]
        )
        SocialVideoService.launch_background_job(str(job.id))
        return Response(self.get_serializer(job).data, status=status.HTTP_202_ACCEPTED)
