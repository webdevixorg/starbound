from django.utils.decorators import method_decorator
from django.views.decorators.cache import cache_page
from rest_framework import viewsets, permissions
from .models import Banner
from .serializers import BannerSerializer

class BannerViewSet(viewsets.ReadOnlyModelViewSet):
    """
    API endpoint that allows banners to be viewed.
    """
    queryset = Banner.objects.filter(active=True).prefetch_related('images')
    serializer_class = BannerSerializer
    permission_classes = [permissions.AllowAny]

    @method_decorator(cache_page(60 * 5))
    def list(self, request, *args, **kwargs):
        response = super().list(request, *args, **kwargs)
        response['Cache-Control'] = 'public, max-age=60, stale-while-revalidate=300'
        return response

    def get_queryset(self):
        queryset = super().get_queryset()
        position = self.request.query_params.get('position', None)
        if position is not None:
            queryset = queryset.filter(position=position)
        return queryset
