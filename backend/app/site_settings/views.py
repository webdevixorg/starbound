from django.core.cache import cache
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, permissions
from .models import SiteSettings
from .serializers import SiteSettingsSerializer

SITE_SETTINGS_CACHE_KEY = 'site_settings_singleton_v1'
SITE_SETTINGS_CACHE_TTL = 300  # 5 minutes


class IsAdminOrReadOnly(permissions.BasePermission):
    """
    Custom permission to allow read-only access for any request,
    but write access only to authenticated staff/admin users.
    """
    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        return request.user and request.user.is_authenticated and (request.user.is_staff or getattr(request.user, 'role', '') == 'admin')


class SiteSettingsView(APIView):
    """
    API view to retrieve and update singleton site settings.
    """
    permission_classes = [IsAdminOrReadOnly]

    def get(self, request):
        data = cache.get(SITE_SETTINGS_CACHE_KEY)
        if data is None:
            settings_obj = SiteSettings.get_settings()
            data = SiteSettingsSerializer(settings_obj).data
            cache.set(SITE_SETTINGS_CACHE_KEY, data, SITE_SETTINGS_CACHE_TTL)
        response = Response(data, status=status.HTTP_200_OK)
        response['Cache-Control'] = 'public, max-age=60, stale-while-revalidate=300'
        return response

    def put(self, request):
        settings_obj = SiteSettings.get_settings()
        serializer = SiteSettingsSerializer(settings_obj, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            cache.delete(SITE_SETTINGS_CACHE_KEY)
            return Response(serializer.data, status=status.HTTP_200_OK)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def patch(self, request):
        return self.put(request)
