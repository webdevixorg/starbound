from django.urls import include, path
from rest_framework.routers import DefaultRouter

from ai_engine.views import (
    AIChatAPIView,
    AIConfigurationViewSet,
    AIPromotionsAPIView,
    ProductBundleViewSet,
    PromotionRuleViewSet,
    SocialCampaignViewSet,
    SocialMarketingGenerateAPIView,
    SocialVideoJobViewSet,
    SocialVideoPresetsAPIView,
    SocialVideoPromptPreviewAPIView,
    ValidatePromoCodeAPIView,
)

router = DefaultRouter()
router.register(r"admin/ai-config", AIConfigurationViewSet, basename="admin-ai-config")
router.register(r"admin/ai-bundles", ProductBundleViewSet, basename="admin-ai-bundles")
router.register(r"admin/ai-promotions", PromotionRuleViewSet, basename="admin-ai-promotions")
router.register(r"admin/social-campaigns", SocialCampaignViewSet, basename="admin-social-campaigns")
router.register(r"admin/social-videos", SocialVideoJobViewSet, basename="admin-social-videos")

urlpatterns = [
    path(
        "admin/social-videos/presets/",
        SocialVideoPresetsAPIView.as_view(),
        name="admin-social-videos-presets",
    ),
    path(
        "admin/social-videos/preview-prompt/",
        SocialVideoPromptPreviewAPIView.as_view(),
        name="admin-social-videos-preview-prompt",
    ),
    path("", include(router.urls)),
    path(
        "admin/social-marketing/generate/",
        SocialMarketingGenerateAPIView.as_view(),
        name="admin-social-marketing-generate",
    ),
    path("ai/chat/", AIChatAPIView.as_view(), name="ai-sales-chat"),
    path("ai/promotions/", AIPromotionsAPIView.as_view(), name="ai-promotions"),
    path("ai/promotions/validate/", ValidatePromoCodeAPIView.as_view(), name="ai-promotions-validate"),
]
