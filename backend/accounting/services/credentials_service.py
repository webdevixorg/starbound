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
        logger.debug("IntegrationSettings table unavailable; falling back to env vars.", exc_info=True)
        return None


def _pick(db_val: Optional[str], env_name: str, default: str = "") -> str:
    val = (db_val or "").strip()
    if val:
        return val
    env_val = (os.environ.get(env_name) or "").strip()
    if env_val:
        return env_val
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


def get_masked_integration_settings() -> Dict[str, Any]:
    """Return safe masked hints and configuration flags for the Admin UI (never raw secrets)."""
    db = _load_db_settings()
    zoho = get_zoho_credentials()
    courier = get_courier_credentials()
    auto = get_automation_settings()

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
    }
