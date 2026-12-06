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
    
    def get_queryset(self):
        queryset = super().get_queryset()
        position = self.request.query_params.get('position', None)
        if position is not None:
            queryset = queryset.filter(position=position)
        return queryset
