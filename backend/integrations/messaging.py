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

    def register_phone_number(self, pin: str) -> Dict[str, Any]:
        """
        Complete Meta Cloud API one-time phone number registration (POST /{phone_number_id}/register)
        to move a verified phone number from Pending -> Connected and resolve error #133010.
        """
        cleaned_pin = re.sub(r"\D+", "", str(pin or "").strip())
        if len(cleaned_pin) != 6:
            raise ValueError("A 6-digit numeric two-step verification PIN is required.")
        if not self.is_configured:
            raise RuntimeError(
                "WhatsApp Cloud API credentials are not saved yet. Save Phone Number ID and Access Token first."
            )

        url = f"https://graph.facebook.com/{GRAPH_API_VERSION}/{self.phone_number_id}/register"
        resp = requests.post(
            url,
            json={"messaging_product": "whatsapp", "pin": cleaned_pin},
            headers={
                "Authorization": f"Bearer {self.access_token}",
                "Content-Type": "application/json",
            },
            timeout=15,
        )
        if not resp.ok:
            raise RuntimeError(f"WhatsApp Register API HTTP {resp.status_code}: {resp.text[:300]}")
        data = resp.json() if resp.content else {"success": True}
        return {
            "registered": bool(data.get("success", True)),
            "phone_number_id": self.phone_number_id,
            "raw": data,
        }

    def list_templates(self) -> List[Dict[str, Any]]:
        """List WhatsApp message templates on the configured WABA (excludes sandbox-only hello_world)."""
        if not self.business_account_id or not self.access_token:
            raise RuntimeError(
                "WABA ID (WhatsApp Business Account ID) and Access Token are required to manage templates."
            )
        url = f"https://graph.facebook.com/{GRAPH_API_VERSION}/{self.business_account_id}/message_templates"
        resp = requests.get(
            url,
            params={"limit": 50, "fields": "name,status,category,language,components"},
            headers={"Authorization": f"Bearer {self.access_token}"},
            timeout=15,
        )
        if not resp.ok:
            raise RuntimeError(f"WhatsApp Templates API HTTP {resp.status_code}: {resp.text[:300]}")
        data = resp.json() if resp.content else {}
        items = data.get("data") if isinstance(data, dict) else []
        out: List[Dict[str, Any]] = []
        for item in items if isinstance(items, list) else []:
            if not isinstance(item, dict):
                continue
            name = str(item.get("name") or "")
            if not name:
                continue
            out.append(
                {
                    "name": name,
                    "status": str(item.get("status") or ""),
                    "category": str(item.get("category") or ""),
                    "language": str(item.get("language") or "en_US"),
                }
            )
        return out

    def create_utility_template(
        self,
        name: str = "logivis_order_alert",
        language: str = "en_US",
        body_text: str = (
            "Hello from Logivis Automotive! Your WhatsApp notification channel is now active "
            "for order confirmations, dispatch updates, and service reminders."
        ),
    ) -> Dict[str, Any]:
        """Create a production-ready Meta UTILITY template directly under the configured WABA."""
        if not self.business_account_id or not self.access_token:
            raise RuntimeError(
                "WABA ID (WhatsApp Business Account ID) and Access Token are required to create templates."
            )
        safe_name = re.sub(r"[^a-z0-9_]+", "_", str(name or "logivis_order_alert").strip().lower()).strip("_")[:64]
        if not safe_name:
            safe_name = "logivis_order_alert"

        # If this template already exists on the WABA, return its live status cleanly.
        try:
            existing = self.list_templates()
            for tpl in existing:
                if tpl["name"] == safe_name and tpl["language"] == language:
                    return {
                        "created": False,
                        "already_exists": True,
                        "name": tpl["name"],
                        "language": tpl["language"],
                        "status": tpl["status"],
                        "category": tpl["category"],
                    }
        except Exception:
            pass

        url = f"https://graph.facebook.com/{GRAPH_API_VERSION}/{self.business_account_id}/message_templates"
        resp = requests.post(
            url,
            json={
                "name": safe_name,
                "language": language,
                "category": "UTILITY",
                "components": [
                    {
                        "type": "BODY",
                        "text": body_text[:1024],
                    }
                ],
            },
            headers={
                "Authorization": f"Bearer {self.access_token}",
                "Content-Type": "application/json",
            },
            timeout=15,
        )
        if not resp.ok:
            raise RuntimeError(f"WhatsApp Create Template HTTP {resp.status_code}: {resp.text[:300]}")
        data = resp.json() if resp.content else {}
        return {
            "created": True,
            "already_exists": False,
            "id": str(data.get("id") or ""),
            "name": safe_name,
            "language": language,
            "status": str(data.get("status") or "PENDING"),
            "category": str(data.get("category") or "UTILITY"),
        }


DIALOG_ESMS_STATUS_CODES: Dict[str, str] = {
    "1": "Success",
    "2001": "Error occurred during campaign creation",
    "2002": "Bad request (invalid parameters)",
    "2003": "Empty number list",
    "2004": "Empty message body",
    "2005": "Invalid number list format",
    "2006": "Not eligible to send messages via GET URL requests (contact Dialog eSMS)",
    "2007": "Invalid URL Message Key (esmsqk)",
    "2008": "Insufficient Dialog eSMS balance or package quota",
    "2009": "No valid numbers after mask-block removal",
    "2010": "Not eligible to consume packaging",
    "2011": "Dialog eSMS transactional error",
}


class SriLankaSMSClient:
    """
    Unified Sri Lankan SMS Gateway Client supporting:
      - Notify.lk   (https://app.notify.lk/api/v1/send)
      - Text.lk     (https://app.text.lk/api/v3/sms/send)
      - Dialog eSMS:
          * URL Message Key mode (when user_id is blank):
            GET https://e-sms.dialog.lk/api/v1/message-via-url/create/url-campaign
          * API Username + Password Token mode (when user_id is provided):
            POST https://e-sms.dialog.lk/api/v1/login -> POST https://e-sms.dialog.lk/api/v2/sms
    """

    def __init__(self):
        creds = get_messaging_credentials()["sms"]
        self.provider = creds["provider"] or "notify_lk"
        self.user_id = (creds["user_id"] or "").strip()
        self.api_key = (creds["api_key"] or "").strip()
        self.sender_id = (creds["sender_id"] or "").strip() or "Logivis"

    @property
    def is_configured(self) -> bool:
        if self.provider == "notify_lk":
            return bool(self.user_id and self.api_key)
        return bool(self.api_key)

    def _get_dialog_bearer_token(self, *, force_refresh: bool = False) -> str:
        """Authenticate with Dialog eSMS v1 login using API username + password and cache JWT."""
        cache_key = f"dialog_esms_token:{self.user_id}"
        if not force_refresh:
            cached = cache.get(cache_key)
            if cached:
                return str(cached)

        resp = requests.post(
            "https://e-sms.dialog.lk/api/v1/login",
            json={"username": self.user_id, "password": self.api_key},
            headers={"Content-Type": "application/json", "Accept": "application/json"},
            timeout=15,
        )
        if not resp.ok:
            raise RuntimeError(
                f"Dialog eSMS login failed (HTTP {resp.status_code}): {resp.text[:240]}"
            )
        try:
            payload = resp.json()
        except ValueError as exc:
            raise RuntimeError(f"Dialog eSMS login returned non-JSON: {resp.text[:200]}") from exc

        token = str(payload.get("token") or "").strip()
        if not token or str(payload.get("status", "")).lower() not in ("success", ""):
            err = payload.get("comment") or payload.get("message") or str(payload)[:200]
            raise RuntimeError(f"Dialog eSMS login rejected: {err}")

        ttl = max(300, min(int(payload.get("expiration") or 36000) - 300, 36000))
        cache.set(cache_key, token, timeout=ttl)
        return token

    def _send_dialog_esms(self, msisdn: str, message: str) -> Dict[str, Any]:
        """Dispatch SMS via Dialog eSMS (v2 Bearer Token API if username set, else v1 URL Key API)."""
        if self.user_id:
            # Mode B: Dialog eSMS v2 Token API (API Username + Password)
            local_9 = msisdn[2:] if msisdn.startswith("94") and len(msisdn) == 11 else msisdn
            tx_id = int(secrets.randbelow(899_999_999) + 100_000_000)
            payload: Dict[str, Any] = {
                "msisdn": [{"mobile": local_9}],
                "message": message[:612],
                "transaction_id": tx_id,
                "payment_method": 0,
            }
            if self.sender_id:
                payload["sourceAddress"] = self.sender_id[:11]

            token = self._get_dialog_bearer_token()
            resp = requests.post(
                "https://e-sms.dialog.lk/api/v2/sms",
                json=payload,
                headers={
                    "Authorization": f"Bearer {token}",
                    "Content-Type": "application/json",
                    "Accept": "application/json",
                },
                timeout=15,
            )
            if resp.status_code == 401:
                token = self._get_dialog_bearer_token(force_refresh=True)
                resp = requests.post(
                    "https://e-sms.dialog.lk/api/v2/sms",
                    json=payload,
                    headers={
                        "Authorization": f"Bearer {token}",
                        "Content-Type": "application/json",
                        "Accept": "application/json",
                    },
                    timeout=15,
                )
            if not resp.ok:
                raise RuntimeError(f"Dialog eSMS v2 HTTP {resp.status_code}: {resp.text[:240]}")
            try:
                body = resp.json()
            except ValueError:
                body = {"raw_text": resp.text[:240]}
            if isinstance(body, dict) and str(body.get("status", "")).lower() not in ("success", ""):
                err = body.get("comment") or body.get("message") or str(body)[:240]
                raise RuntimeError(f"Dialog eSMS v2 rejected: {err}")
            return {"mode": "token_v2", "transaction_id": tx_id, "body": body}

        # Mode A: Dialog eSMS v1 URL Message Key (esmsqk)
        params: Dict[str, str] = {
            "esmsqk": self.api_key,
            "list": msisdn,
            "message": message[:612],
        }
        if self.sender_id:
            params["source_address"] = self.sender_id[:11]

        resp = requests.get(
            "https://e-sms.dialog.lk/api/v1/message-via-url/create/url-campaign",
            params=params,
            timeout=15,
        )
        if not resp.ok:
            raise RuntimeError(f"Dialog eSMS HTTP {resp.status_code}: {resp.text[:240]}")

        raw_code = resp.text.strip()
        if raw_code != "1":
            meaning = DIALOG_ESMS_STATUS_CODES.get(raw_code, f"Unexpected response: {raw_code[:120]}")
            raise RuntimeError(f"Dialog eSMS error ({raw_code}): {meaning}")

        return {"mode": "url_key_v1", "code": raw_code, "message": "Success"}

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

        if self.provider == "dialog_esms":
            body = self._send_dialog_esms(msisdn, message)
            return {
                "dry_run": False,
                "provider": self.provider,
                "to": msisdn,
                "response": body,
            }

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
