from rest_framework.permissions import BasePermission


class IsSuperAdmin(BasePermission):
    """Restricts AI key management and audit log routes strictly to superadmins."""

    message = "Superadmin privileges are required to manage AI engine configurations."

    def has_permission(self, request, view):
        user = getattr(request, "user", None)
        return bool(user and user.is_authenticated and getattr(user, "is_superuser", False))
