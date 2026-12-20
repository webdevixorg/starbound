import logging
import re
import secrets
from typing import Any, Dict, List, Optional

import requests
from django.core.cache import cache

from accounting.services.credentials_service import get_messaging_credentials

logger = logging.getLogger(__name__)

GRAPH_API_VERSION = "v21.0"


def normalize_sri_lanka_phone(raw_phone: str) -> str:
    """
    Normalize Sri Lankan mobile numbers to E.164 digits without '+' (e.g. '94773700121').
    Accepts '077 370 0121', '+94773700121', '94773700121', or '773700121'.
    """
    digits = re.sub(r"\D+", "", str(raw_phone or "").strip())
    if not digits:
        return ""
    if digits.startswith("0094"):
        return digits[2:]
    if digits.startswith("94") and len(digits) == 11:
        return digits
    if digits.startswith("0") and len(digits) == 10:
        return f"94{digits[1:]}"
    if len(digits) == 9 and digits.startswith("7"):
        return f"94{digits}"
    return digits


class WhatsAppCloudClient:
    """Meta WhatsApp Business Cloud API client for order alerts, COD OTPs, and service updates."""

    def __init__(self):
        creds = get_messaging_credentials()["whatsapp"]
        self.phone_number_id = creds["phone_number_id"]
        self.business_account_id = creds["business_account_id"]
        self.access_token = creds["access_token"]
        self.verify_token = creds["verify_token"]

    @property
    def is_configured(self) -> bool:
        return bool(self.phone_number_id and self.access_token)

    def _endpoint(self) -> str:
        return f"https://graph.facebook.com/{GRAPH_API_VERSION}/{self.phone_number_id}/messages"

    def send_text(
        self,
        to_phone: str,
        body: str,
        *,
        preview_url: bool = False,
        allow_dry_run: bool = True,
    ) -> Dict[str, Any]:
        msisdn = normalize_sri_lanka_phone(to_phone)
        if not msisdn:
            raise ValueError("Valid recipient phone number is required.")

        if not self.is_configured:
            if allow_dry_run:
                logger.info("WhatsApp Cloud API not configured; dry-run text to=%s", msisdn)
                return {"dry_run": True, "to": msisdn, "message_id": f"wa-dryrun-{msisdn[-4:]}"}
            raise RuntimeError(
                "WhatsApp Cloud API is not configured. Add Phone Number ID & Access Token in Admin → Integrations & Keys."
            )

        resp = requests.post(
            self._endpoint(),
            json={
                "messaging_product": "whatsapp",
                "recipient_type": "individual",
                "to": msisdn,
                "type": "text",
                "text": {"preview_url": preview_url, "body": body[:4096]},
            },
            headers={
                "Authorization": f"Bearer {self.access_token}",
                "Content-Type": "application/json",
            },
            timeout=15,
        )
        if not resp.ok:
            raise RuntimeError(f"WhatsApp API HTTP {resp.status_code}: {resp.text[:260]}")
        data = resp.json() if resp.content else {}
        msgs = data.get("messages") if isinstance(data, dict) else []
        msg_id = msgs[0].get("id", "") if isinstance(msgs, list) and msgs else ""
        return {"dry_run": False, "to": msisdn, "message_id": msg_id, "raw": data}

    def send_template(
        self,
        to_phone: str,
        template_name: str,
        *,
        language_code: str = "en_US",
        body_params: Optional[List[str]] = None,
        allow_dry_run: bool = True,
    ) -> Dict[str, Any]:
        msisdn = normalize_sri_lanka_phone(to_phone)
        if not msisdn:
            raise ValueError("Valid recipient phone number is required.")

        if not self.is_configured:
            if allow_dry_run:
                logger.info(
                    "WhatsApp Cloud API not configured; dry-run template=%s to=%s",
                    template_name,
                    msisdn,
                )
                return {"dry_run": True, "to": msisdn, "message_id": f"wa-dryrun-{msisdn[-4:]}"}
            raise RuntimeError("WhatsApp Cloud API is not configured.")

        template_obj: Dict[str, Any] = {
            "name": template_name,
            "language": {"code": language_code},
        }
        if body_params:
            template_obj["components"] = [
                {
                    "type": "body",
                    "parameters": [{"type": "text", "text": str(p)} for p in body_params],
                }
            ]

        resp = requests.post(
            self._endpoint(),
            json={
                "messaging_product": "whatsapp",
                "to": msisdn,
                "type": "template",
                "template": template_obj,
            },
            headers={
                "Authorization": f"Bearer {self.access_token}",
                "Content-Type": "application/json",
            },
            timeout=15,
        )
        if not resp.ok:
            raise RuntimeError(f"WhatsApp Template API HTTP {resp.status_code}: {resp.text[:260]}")
        data = resp.json() if resp.content else {}
        msgs = data.get("messages") if isinstance(data, dict) else []
        msg_id = msgs[0].get("id", "") if isinstance(msgs, list) and msgs else ""
        return {"dry_run": False, "to": msisdn, "message_id": msg_id, "raw": data}


class SriLankaSMSClient:
    """
    Unified Sri Lankan SMS Gateway Client supporting:
      - Notify.lk  (https://app.notify.lk/api/v1/send)
      - Text.lk    (https://app.text.lk/api/v3/sms/send)
      - Dialog eSMS (https://e-sms.dialog.lk/api/v2/message-via-url/create/url-campaign)
    """

    def __init__(self):
        creds = get_messaging_credentials()["sms"]
        self.provider = creds["provider"] or "notify_lk"
        self.user_id = creds["user_id"]
        self.api_key = creds["api_key"]
        self.sender_id = creds["sender_id"] or "Logivis"

    @property
    def is_configured(self) -> bool:
        if self.provider == "notify_lk":
            return bool(self.user_id and self.api_key)
        return bool(self.api_key)

    def send_sms(
        self,
        to_phone: str,
        message: str,
        *,
        allow_dry_run: bool = True,
    ) -> Dict[str, Any]:
        msisdn = normalize_sri_lanka_phone(to_phone)
        if not msisdn:
            raise ValueError("Valid Sri Lankan phone number is required.")

        if not self.is_configured:
            if allow_dry_run:
                logger.info(
                    "SMS gateway (%s) not configured; dry-run SMS to=%s",
                    self.provider,
                    msisdn,
                )
                return {
                    "dry_run": True,
                    "provider": self.provider,
                    "to": msisdn,
                    "status": "simulated",
                }
            raise RuntimeError(
                f"SMS gateway ({self.provider}) credentials are not configured in Admin → Integrations & Keys."
            )

        if self.provider == "text_lk":
            resp = requests.post(
                "https://app.text.lk/api/v3/sms/send",
                json={
                    "recipient": msisdn,
                    "sender_id": self.sender_id,
                    "type": "plain",
                    "message": message[:612],
                },
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "Accept": "application/json",
                    "Content-Type": "application/json",
                },
                timeout=15,
            )
        elif self.provider == "dialog_esms":
            resp = requests.get(
                "https://e-sms.dialog.lk/api/v2/message-via-url/create/url-campaign",
                params={
                    "esmsqk": self.api_key,
                    "list": msisdn,
                    "source_address": self.sender_id,
                    "message": message[:612],
                },
                timeout=15,
            )
        else:
            # Default: Notify.lk
            resp = requests.post(
                "https://app.notify.lk/api/v1/send",
                data={
                    "user_id": self.user_id,
                    "api_key": self.api_key,
                    "sender_id": self.sender_id,
                    "to": msisdn,
                    "message": message[:612],
                },
                timeout=15,
            )

        if not resp.ok:
            raise RuntimeError(f"SMS ({self.provider}) HTTP {resp.status_code}: {resp.text[:240]}")

        try:
            body = resp.json()
        except ValueError:
            body = {"raw_text": resp.text[:240]}

        return {
            "dry_run": False,
            "provider": self.provider,
            "to": msisdn,
            "response": body,
        }


def issue_phone_otp(phone: str, purpose: str = "cod_verify", ttl_seconds: int = 600) -> Dict[str, Any]:
    """Generate a 6-digit OTP, store in Django cache, and dispatch via SMS (or WhatsApp fallback)."""
    msisdn = normalize_sri_lanka_phone(phone)
    if not msisdn:
        raise ValueError("Valid phone number is required.")

    code = f"{secrets.randbelow(900000) + 100000}"
    cache_key = f"logivis_otp:{purpose}:{msisdn}"
    cache.set(cache_key, code, timeout=ttl_seconds)

    text = f"Logivis Automotive verification code: {code}. Valid for 10 minutes. Do not share."
    sms_client = SriLankaSMSClient()
    wa_client = WhatsAppCloudClient()

    if sms_client.is_configured:
        delivery = sms_client.send_sms(msisdn, text, allow_dry_run=True)
        channel = f"sms:{sms_client.provider}"
    elif wa_client.is_configured:
        delivery = wa_client.send_text(msisdn, text, allow_dry_run=True)
        channel = "whatsapp"
    else:
        delivery = {"dry_run": True, "to": msisdn}
        channel = "dry_run"

    return {
        "sent": True,
        "channel": channel,
        "dry_run": bool(delivery.get("dry_run")),
        "phone": msisdn,
        "expires_in_seconds": ttl_seconds,
    }


def verify_phone_otp(phone: str, code: str, purpose: str = "cod_verify") -> bool:
    msisdn = normalize_sri_lanka_phone(phone)
    if not msisdn or not code:
        return False
    cache_key = f"logivis_otp:{purpose}:{msisdn}"
    expected = cache.get(cache_key)
    if not expected:
        return False
    if secrets.compare_digest(str(expected).strip(), str(code).strip()):
        cache.delete(cache_key)
        return True
    return False


def notify_customer_order_event(phone: str, message: str) -> Dict[str, Any]:
    """Best-effort customer notification via WhatsApp Cloud API and/or Sri Lankan SMS."""
    msisdn = normalize_sri_lanka_phone(phone)
    if not msisdn:
        return {"skipped": True, "reason": "no_phone"}

    results: Dict[str, Any] = {}
    wa = WhatsAppCloudClient()
    if wa.is_configured:
        try:
            results["whatsapp"] = wa.send_text(msisdn, message, allow_dry_run=True)
        except Exception as exc:
            logger.warning("WhatsApp notification failed for %s: %s", msisdn, exc)
            results["whatsapp_error"] = str(exc)

    sms = SriLankaSMSClient()
    if sms.is_configured:
        try:
            results["sms"] = sms.send_sms(msisdn, message, allow_dry_run=True)
        except Exception as exc:
            logger.warning("SMS notification failed for %s: %s", msisdn, exc)
            results["sms_error"] = str(exc)

    if not results:
        results["dry_run"] = True
    return results
