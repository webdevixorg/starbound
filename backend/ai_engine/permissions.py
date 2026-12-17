from rest_framework.permissions import BasePermission


class IsSuperAdmin(BasePermission):
    """Restricts AI key management and audit log routes strictly to superadmins."""

    message = "Superadmin privileges are required to manage AI engine configurations."

    def has_permission(self, request, view):
        user = getattr(request, "user", None)
        return bool(user and user.is_authenticated and getattr(user, "is_superuser", False))


class IsAdminOrStaff(BasePermission):
    """Allows authenticated admin, superuser, or staff users to manage marketing tools."""

    message = "Admin or staff privileges are required to access social media marketing tools."

    def has_permission(self, request, view):
        user = getattr(request, "user", None)
        if not user or not user.is_authenticated:
            return False
        role = (getattr(user, "role", "") or "").lower()
        return bool(
            getattr(user, "is_superuser", False)
            or getattr(user, "is_staff", False)
            or role in ("admin", "staff")
        )
