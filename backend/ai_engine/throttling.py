from rest_framework.throttling import AnonRateThrottle, UserRateThrottle


class AISalesAnonThrottle(AnonRateThrottle):
    """Limits anonymous storefront AI requests (default 20 requests/minute/IP)."""

    scope = "ai_anon"


class AISalesUserThrottle(UserRateThrottle):
    """Limits authenticated storefront AI requests (default 60 requests/minute/user)."""

    scope = "ai_user"
