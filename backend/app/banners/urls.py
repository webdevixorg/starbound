from django.urls import path, include
from rest_framework.routers import SimpleRouter
from .views import BannerViewSet

router = SimpleRouter()
router.register(r'', BannerViewSet, basename='banner')

urlpatterns = [
    path('', include(router.urls)),
]
