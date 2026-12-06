from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, permissions
from .models import SiteSettings
from .serializers import SiteSettingsSerializer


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
        settings_obj = SiteSettings.get_settings()
        serializer = SiteSettingsSerializer(settings_obj)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def put(self, request):
        settings_obj = SiteSettings.get_settings()
        serializer = SiteSettingsSerializer(settings_obj, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_200_OK)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def patch(self, request):
        return self.put(request)
