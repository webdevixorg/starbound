from django.urls import include, path
from rest_framework.routers import DefaultRouter

from ai_engine.views import (
    AIChatAPIView,
    AIConfigurationViewSet,
    AIPromotionsAPIView,
    ProductBundleViewSet,
    PromotionRuleViewSet,
    ValidatePromoCodeAPIView,
)

router = DefaultRouter()
router.register(r"admin/ai-config", AIConfigurationViewSet, basename="admin-ai-config")
router.register(r"admin/ai-bundles", ProductBundleViewSet, basename="admin-ai-bundles")
router.register(r"admin/ai-promotions", PromotionRuleViewSet, basename="admin-ai-promotions")

urlpatterns = [
    path("", include(router.urls)),
    path("ai/chat/", AIChatAPIView.as_view(), name="ai-sales-chat"),
    path("ai/promotions/", AIPromotionsAPIView.as_view(), name="ai-promotions"),
    path("ai/promotions/validate/", ValidatePromoCodeAPIView.as_view(), name="ai-promotions-validate"),
]
