import logging
import os
from decimal import Decimal
from typing import Any, Dict, Optional

from ai_engine.fields import mask_api_key

logger = logging.getLogger(__name__)

ZOHO_REGION_URLS = {
    "com": ("https://accounts.zoho.com/oauth/v2/token", "https://mail.zoho.com/api"),
    "in": ("https://accounts.zoho.in/oauth/v2/token", "https://mail.zoho.in/api"),
    "eu": ("https://accounts.zoho.eu/oauth/v2/token", "https://mail.zoho.eu/api"),
    "com.au": ("https://accounts.zoho.com.au/oauth/v2/token", "https://mail.zoho.com.au/api"),
    "jp": ("https://accounts.zoho.jp/oauth/v2/token", "https://mail.zoho.jp/api"),
}


def resolve_zoho_region_urls(region: str) -> tuple[str, str]:
    return ZOHO_REGION_URLS.get((region or "com").strip().lower(), ZOHO_REGION_URLS["com"])


def _load_db_settings():
    try:
        from accounting.models import IntegrationSettings

        return IntegrationSettings.objects.filter(singleton_key="default").first()
    except Exception:
        logger.warning(
            "IntegrationSettings table query failed; falling back to env vars.",
            exc_info=True,
        )
        return None


def _pick(db_val: Optional[str], env_name: str, default: str = "") -> str:
    val = (db_val or "").strip()
    if val:
        return val
    env_val = (os.environ.get(env_name) or "").strip()
    if env_val:
        return env_val
    return default


def _pick_bool(db_val: Optional[bool], env_name: str, default: bool = True) -> bool:
    if db_val is not None:
        return bool(db_val)
    env_raw = os.environ.get(env_name)
    if env_raw is not None and env_raw.strip() != "":
        return env_raw.strip().lower() in ("1", "true", "yes", "on")
    return default


def get_zoho_credentials() -> Dict[str, str]:
    db = _load_db_settings()
    region = (getattr(db, "zoho_region", "") or "com").strip().lower()
    default_token_url, default_mail_base = resolve_zoho_region_urls(region)

    token_url = _pick(getattr(db, "zoho_token_url", ""), "ZOHO_TOKEN_URL", default_token_url)
    mail_base = _pick(getattr(db, "zoho_mail_base", ""), "ZOHO_MAIL_BASE", default_mail_base).rstrip("/")

    return {
        "region": region,
        "client_id": _pick(getattr(db, "zoho_client_id", ""), "ZOHO_CLIENT_ID"),
        "client_secret": _pick(getattr(db, "zoho_client_secret", ""), "ZOHO_CLIENT_SECRET"),
        "refresh_token": _pick(getattr(db, "zoho_refresh_token", ""), "ZOHO_REFRESH_TOKEN"),
        "account_id": _pick(getattr(db, "zoho_account_id", ""), "ZOHO_ACCOUNT_ID"),
        "from_address": _pick(getattr(db, "zoho_from_address", ""), "ZOHO_FROM_ADDRESS", "orders@logivis.com"),
        "webhook_secret": _pick(getattr(db, "zoho_webhook_secret", ""), "ZOHO_WEBHOOK_SECRET"),
        "token_url": token_url,
        "mail_base": mail_base,
    }


def get_courier_credentials() -> Dict[str, str]:
    db = _load_db_settings()
    return {
        "partner_name": _pick(
            getattr(db, "courier_partner_name", ""),
            "COURIER_PARTNER_NAME",
            "Logivis Island-Wide Courier",
        ),
        "api_url": _pick(getattr(db, "courier_api_url", ""), "COURIER_API_URL").rstrip("/"),
        "api_key": _pick(getattr(db, "courier_api_key", ""), "COURIER_API_KEY"),
        "webhook_secret": _pick(getattr(db, "courier_webhook_secret", ""), "COURIER_WEBHOOK_SECRET"),
    }


def get_automation_settings() -> Dict[str, Any]:
    db = _load_db_settings()
    threshold = getattr(db, "refund_hitl_threshold_lkr", None)
    if threshold is None:
        try:
            threshold = Decimal(os.environ.get("REFUND_HITL_THRESHOLD_LKR", "10000.00"))
        except Exception:
            threshold = Decimal("10000.00")

    return {
        "admin_alert_email": _pick(
            getattr(db, "admin_alert_email", ""), "ADMIN_ALERT_EMAIL", "info@logivis.com"
        ),
        "refund_hitl_threshold_lkr": Decimal(str(threshold)).quantize(Decimal("0.01")),
        "automation_cron_secret": _pick(
            getattr(db, "automation_cron_secret", ""), "AUTOMATION_CRON_SECRET"
        ),
    }


def get_payment_credentials() -> Dict[str, Any]:
    db = _load_db_settings()
    return {
        "payhere": {
            "merchant_id": _pick(getattr(db, "payhere_merchant_id", ""), "PAYHERE_MERCHANT_ID"),
            "merchant_secret": _pick(getattr(db, "payhere_merchant_secret", ""), "PAYHERE_MERCHANT_SECRET"),
            "sandbox": _pick_bool(getattr(db, "payhere_sandbox", None), "PAYHERE_SANDBOX", True),
        },
        "koko": {
            "merchant_id": _pick(getattr(db, "koko_merchant_id", ""), "KOKO_MERCHANT_ID"),
            "api_key": _pick(getattr(db, "koko_api_key", ""), "KOKO_API_KEY"),
            "private_key": _pick(getattr(db, "koko_private_key", ""), "KOKO_PRIVATE_KEY"),
            "sandbox": _pick_bool(getattr(db, "koko_sandbox", None), "KOKO_SANDBOX", True),
        },
        "mintpay": {
            "merchant_id": _pick(getattr(db, "mintpay_merchant_id", ""), "MINTPAY_MERCHANT_ID"),
            "secret_key": _pick(getattr(db, "mintpay_secret_key", ""), "MINTPAY_SECRET_KEY"),
            "sandbox": _pick_bool(getattr(db, "mintpay_sandbox", None), "MINTPAY_SANDBOX", True),
        },
    }


def get_messaging_credentials() -> Dict[str, Any]:
    db = _load_db_settings()
    return {
        "whatsapp": {
            "phone_number_id": _pick(
                getattr(db, "whatsapp_phone_number_id", ""), "WHATSAPP_PHONE_NUMBER_ID"
            ),
            "business_account_id": _pick(
                getattr(db, "whatsapp_business_account_id", ""), "WHATSAPP_BUSINESS_ACCOUNT_ID"
            ),
            "access_token": _pick(
                getattr(db, "whatsapp_access_token", ""), "WHATSAPP_ACCESS_TOKEN"
            ),
            "verify_token": _pick(
                getattr(db, "whatsapp_verify_token", ""), "WHATSAPP_VERIFY_TOKEN"
            ),
        },
        "sms": {
            "provider": "dialog_esms",
            "user_id": _pick(getattr(db, "sms_user_id", ""), "SMS_USER_ID"),
            "api_key": _pick(getattr(db, "sms_api_key", ""), "SMS_API_KEY"),
            "sender_id": _pick(getattr(db, "sms_sender_id", ""), "SMS_SENDER_ID", "Logivis"),
        },
    }


def get_google_oauth_credentials() -> Dict[str, str]:
    db = _load_db_settings()
    return {
        "client_id": _pick(getattr(db, "google_oauth_client_id", ""), "GOOGLE_OAUTH_CLIENT_ID"),
        "client_secret": _pick(
            getattr(db, "google_oauth_client_secret", ""), "GOOGLE_OAUTH_CLIENT_SECRET"
        ),
    }


def get_analytics_credentials() -> Dict[str, str]:
    db = _load_db_settings()
    return {
        "ga4_measurement_id": _pick(getattr(db, "ga4_measurement_id", ""), "GA4_MEASUREMENT_ID"),
        "meta_pixel_id": _pick(getattr(db, "meta_pixel_id", ""), "META_PIXEL_ID"),
        "meta_capi_access_token": _pick(
            getattr(db, "meta_capi_access_token", ""), "META_CAPI_ACCESS_TOKEN"
        ),
    }


def get_meta_social_credentials() -> Dict[str, str]:
    db = _load_db_settings()
    return {
        "page_id": _pick(getattr(db, "meta_page_id", ""), "META_PAGE_ID"),
        "instagram_account_id": _pick(
            getattr(db, "meta_instagram_account_id", ""), "META_INSTAGRAM_ACCOUNT_ID"
        ),
        "page_access_token": _pick(
            getattr(db, "meta_page_access_token", ""), "META_PAGE_ACCESS_TOKEN"
        ),
    }


def get_sentry_credentials() -> Dict[str, str]:
    db = _load_db_settings()
    return {
        "dsn_backend": _pick(getattr(db, "sentry_dsn_backend", ""), "SENTRY_DSN"),
        "dsn_frontend": _pick(getattr(db, "sentry_dsn_frontend", ""), "SENTRY_DSN_FRONTEND"),
        "environment": _pick(getattr(db, "sentry_environment", ""), "SENTRY_ENVIRONMENT", "production"),
    }


def get_public_integration_config() -> Dict[str, Any]:
    """
    Browser-safe, non-secret public runtime config for storefront & auth screens.
    NEVER exposes secret keys, access tokens, or private keys.
    """
    payments = get_payment_credentials()
    messaging = get_messaging_credentials()
    google = get_google_oauth_credentials()
    analytics = get_analytics_credentials()
    sentry = get_sentry_credentials()

    payhere = payments["payhere"]
    koko = payments["koko"]
    mintpay = payments["mintpay"]
    wa = messaging["whatsapp"]
    sms = messaging["sms"]

    return {
        "payments": {
            "payhere": {
                "enabled": bool(payhere["merchant_id"] and payhere["merchant_secret"]),
                "sandbox": bool(payhere["sandbox"]),
            },
            "koko": {
                "enabled": bool(koko["merchant_id"] and (koko["api_key"] or koko["private_key"])),
                "sandbox": bool(koko["sandbox"]),
            },
            "mintpay": {
                "enabled": bool(mintpay["merchant_id"] and mintpay["secret_key"]),
                "sandbox": bool(mintpay["sandbox"]),
            },
        },
        "google_oauth": {
            "enabled": bool(google["client_id"]),
            "client_id": google["client_id"],
        },
        "analytics": {
            "ga4_measurement_id": analytics["ga4_measurement_id"],
            "meta_pixel_id": analytics["meta_pixel_id"],
        },
        "sentry": {
            "dsn": sentry["dsn_frontend"],
            "environment": sentry["environment"],
        },
        "messaging": {
            "whatsapp_enabled": bool(wa["phone_number_id"] and wa["access_token"]),
            "sms_enabled": bool(sms["api_key"]),
            "sms_provider": sms["provider"],
        },
    }


def _load_order_notification_templates() -> Dict[str, Dict[str, str]]:
    from accounting.services.order_notifications import get_order_notification_templates

    return get_order_notification_templates()


def _load_default_order_notification_templates() -> Dict[str, Dict[str, str]]:
    import copy
    from accounting.services.order_notifications import DEFAULT_ORDER_NOTIFICATION_TEMPLATES

    return copy.deepcopy(DEFAULT_ORDER_NOTIFICATION_TEMPLATES)


def get_masked_integration_settings() -> Dict[str, Any]:
    """Return safe masked hints and configuration flags for the Admin UI (never raw secrets)."""
    db = _load_db_settings()
    zoho = get_zoho_credentials()
    courier = get_courier_credentials()
    auto = get_automation_settings()
    payments = get_payment_credentials()
    messaging = get_messaging_credentials()
    google = get_google_oauth_credentials()
    analytics = get_analytics_credentials()
    meta_social = get_meta_social_credentials()
    sentry = get_sentry_credentials()

    ph = payments["payhere"]
    kk = payments["koko"]
    mp = payments["mintpay"]
    wa = messaging["whatsapp"]
    sms = messaging["sms"]

    return {
        "storage_backend": "neon_db_encrypted",
        "updated_at": db.updated_at.isoformat() if db and db.updated_at else None,
        "updated_by": db.updated_by.username if db and db.updated_by_id and db.updated_by else "",
        "zoho": {
            "region": zoho["region"],
            "configured": bool(
                zoho["client_id"]
                and zoho["client_secret"]
                and zoho["refresh_token"]
                and zoho["account_id"]
            ),
            "client_id_hint": mask_api_key(zoho["client_id"]),
            "client_secret_hint": mask_api_key(zoho["client_secret"]),
            "refresh_token_hint": mask_api_key(zoho["refresh_token"]),
            "webhook_secret_hint": mask_api_key(zoho["webhook_secret"]),
            "has_client_id": bool(zoho["client_id"]),
            "has_client_secret": bool(zoho["client_secret"]),
            "has_refresh_token": bool(zoho["refresh_token"]),
            "has_account_id": bool(zoho["account_id"]),
            "has_webhook_secret": bool(zoho["webhook_secret"]),
            "account_id": zoho["account_id"],
            "from_address": zoho["from_address"],
            "token_url": zoho["token_url"],
            "mail_base": zoho["mail_base"],
        },
        "courier": {
            "configured": bool(courier["api_url"] and courier["api_key"]),
            "partner_name": courier["partner_name"],
            "api_url": courier["api_url"],
            "api_key_hint": mask_api_key(courier["api_key"]),
            "webhook_secret_hint": mask_api_key(courier["webhook_secret"]),
            "has_api_key": bool(courier["api_key"]),
            "has_webhook_secret": bool(courier["webhook_secret"]),
        },
        "automation": {
            "admin_alert_email": auto["admin_alert_email"],
            "refund_hitl_threshold_lkr": str(auto["refund_hitl_threshold_lkr"]),
            "has_cron_secret": bool(auto["automation_cron_secret"]),
            "cron_secret_hint": mask_api_key(auto["automation_cron_secret"]),
        },
        "payments": {
            "payhere": {
                "configured": bool(ph["merchant_id"] and ph["merchant_secret"]),
                "merchant_id": ph["merchant_id"],
                "sandbox": bool(ph["sandbox"]),
                "has_merchant_secret": bool(ph["merchant_secret"]),
                "merchant_secret_hint": mask_api_key(ph["merchant_secret"]),
            },
            "koko": {
                "configured": bool(kk["merchant_id"] and (kk["api_key"] or kk["private_key"])),
                "merchant_id": kk["merchant_id"],
                "sandbox": bool(kk["sandbox"]),
                "has_api_key": bool(kk["api_key"]),
                "api_key_hint": mask_api_key(kk["api_key"]),
                "has_private_key": bool(kk["private_key"]),
                "private_key_hint": mask_api_key(kk["private_key"]),
            },
            "mintpay": {
                "configured": bool(mp["merchant_id"] and mp["secret_key"]),
                "merchant_id": mp["merchant_id"],
                "sandbox": bool(mp["sandbox"]),
                "has_secret_key": bool(mp["secret_key"]),
                "secret_key_hint": mask_api_key(mp["secret_key"]),
            },
        },
        "messaging": {
            "whatsapp": {
                "configured": bool(wa["phone_number_id"] and wa["access_token"]),
                "phone_number_id": wa["phone_number_id"],
                "business_account_id": wa["business_account_id"],
                "has_access_token": bool(wa["access_token"]),
                "access_token_hint": mask_api_key(wa["access_token"]),
                "has_verify_token": bool(wa["verify_token"]),
                "verify_token_hint": mask_api_key(wa["verify_token"]),
            },
            "sms": {
                "configured": bool(sms["api_key"]),
                "provider": sms["provider"],
                "user_id": sms["user_id"],
                "sender_id": sms["sender_id"],
                "has_api_key": bool(sms["api_key"]),
                "api_key_hint": mask_api_key(sms["api_key"]),
            },
            "templates": _load_order_notification_templates(),
            "default_templates": _load_default_order_notification_templates(),
        },
        "google_oauth": {
            "configured": bool(google["client_id"]),
            "client_id": google["client_id"],
            "has_client_secret": bool(google["client_secret"]),
            "client_secret_hint": mask_api_key(google["client_secret"]),
        },
        "analytics": {
            "configured": bool(analytics["ga4_measurement_id"] or analytics["meta_pixel_id"]),
            "ga4_measurement_id": analytics["ga4_measurement_id"],
            "meta_pixel_id": analytics["meta_pixel_id"],
            "has_meta_capi_token": bool(analytics["meta_capi_access_token"]),
            "meta_capi_token_hint": mask_api_key(analytics["meta_capi_access_token"]),
        },
        "meta_social": {
            "configured": bool(meta_social["page_id"] and meta_social["page_access_token"]),
            "page_id": meta_social["page_id"],
            "instagram_account_id": meta_social["instagram_account_id"],
            "has_page_access_token": bool(meta_social["page_access_token"]),
            "page_access_token_hint": mask_api_key(meta_social["page_access_token"]),
        },
        "sentry": {
            "configured": bool(sentry["dsn_backend"] or sentry["dsn_frontend"]),
            "dsn_backend": sentry["dsn_backend"],
            "dsn_frontend": sentry["dsn_frontend"],
            "environment": sentry["environment"],
        },
    }
