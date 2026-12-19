import logging
import os
from typing import Any, Dict, List, Optional

import requests

logger = logging.getLogger(__name__)

DEFAULT_ZOHO_TOKEN_URL = "https://accounts.zoho.com/oauth/v2/token"
DEFAULT_ZOHO_MAIL_BASE = "https://mail.zoho.com/api"


class ZohoMailClient:
    """
    Zoho Mail REST API client (Forever Free plan compatible via OAuth refresh token
    + Deluge Mail Filter inbound webhooks).

    Supports regional Zoho data centers via ZOHO_TOKEN_URL / ZOHO_MAIL_BASE env vars
    (e.g., https://accounts.zoho.in/oauth/v2/token and https://mail.zoho.in/api).
    """

    def __init__(self):
        self.client_id = (os.environ.get("ZOHO_CLIENT_ID") or "").strip()
        self.client_secret = (os.environ.get("ZOHO_CLIENT_SECRET") or "").strip()
        self.refresh_token = (os.environ.get("ZOHO_REFRESH_TOKEN") or "").strip()
        self.account_id = (os.environ.get("ZOHO_ACCOUNT_ID") or "").strip()
        self.from_address = (
            os.environ.get("ZOHO_FROM_ADDRESS") or "orders@logivis.com"
        ).strip()
        self.token_url = (
            os.environ.get("ZOHO_TOKEN_URL") or DEFAULT_ZOHO_TOKEN_URL
        ).strip()
        self.mail_base = (
            os.environ.get("ZOHO_MAIL_BASE") or DEFAULT_ZOHO_MAIL_BASE
        ).strip().rstrip("/")

    @property
    def is_configured(self) -> bool:
        return bool(
            self.client_id
            and self.client_secret
            and self.refresh_token
            and self.account_id
        )

    def config_summary(self) -> Dict[str, Any]:
        return {
            "configured": self.is_configured,
            "has_client_id": bool(self.client_id),
            "has_client_secret": bool(self.client_secret),
            "has_refresh_token": bool(self.refresh_token),
            "has_account_id": bool(self.account_id),
            "has_webhook_secret": bool((os.environ.get("ZOHO_WEBHOOK_SECRET") or "").strip()),
            "from_address": self.from_address,
            "mail_base": self.mail_base,
            "token_url": self.token_url,
        }

    def _get_access_token(self) -> str:
        if not self.is_configured:
            raise RuntimeError(
                "Zoho Mail OAuth credentials are not configured "
                "(set ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_REFRESH_TOKEN, ZOHO_ACCOUNT_ID)."
            )
        resp = requests.post(
            self.token_url,
            data={
                "refresh_token": self.refresh_token,
                "client_id": self.client_id,
                "client_secret": self.client_secret,
                "grant_type": "refresh_token",
            },
            timeout=15,
        )
        resp.raise_for_status()
        payload = resp.json()
        token = payload.get("access_token")
        if not token:
            raise RuntimeError(f"Zoho OAuth token response missing access_token: {payload.get('error', 'unknown')}")
        return token

    def _headers(self) -> Dict[str, str]:
        return {
            "Authorization": f"Zoho-oauthtoken {self._get_access_token()}",
            "Content-Type": "application/json",
        }

    def get_message_content(self, folder_id: str, message_id: str) -> Dict[str, Any]:
        url = (
            f"{self.mail_base}/accounts/{self.account_id}"
            f"/folders/{folder_id}/messages/{message_id}/content"
        )
        resp = requests.get(url, headers=self._headers(), timeout=15)
        resp.raise_for_status()
        return resp.json().get("data", {})

    def get_attachment_info(self, folder_id: str, message_id: str) -> List[Dict[str, Any]]:
        url = (
            f"{self.mail_base}/accounts/{self.account_id}"
            f"/folders/{folder_id}/messages/{message_id}/attachmentinfo"
        )
        resp = requests.get(url, headers=self._headers(), timeout=15)
        resp.raise_for_status()
        data = resp.json().get("data", {})
        if isinstance(data, dict):
            return data.get("attachments", []) or []
        return data if isinstance(data, list) else []

    def download_attachment(
        self, folder_id: str, message_id: str, attachment_id: str
    ) -> bytes:
        url = (
            f"{self.mail_base}/accounts/{self.account_id}"
            f"/folders/{folder_id}/messages/{message_id}/attachments/{attachment_id}"
        )
        headers = {"Authorization": f"Zoho-oauthtoken {self._get_access_token()}"}
        resp = requests.get(url, headers=headers, timeout=30)
        resp.raise_for_status()
        return resp.content

    def send_email(
        self,
        to_address: str,
        subject: str,
        html_content: str,
        from_address: Optional[str] = None,
        reply_to_message_id: Optional[str] = None,
        allow_dry_run: bool = True,
    ) -> Dict[str, Any]:
        sender = (from_address or self.from_address).strip()
        if not self.is_configured:
            if allow_dry_run:
                logger.info(
                    "Zoho Mail not configured; simulated dry-run email to=%s subject=%s",
                    to_address,
                    subject,
                )
                return {
                    "dry_run": True,
                    "messageId": f"dryrun-{abs(hash((to_address, subject))) % 10**10}",
                    "fromAddress": sender,
                    "toAddress": to_address,
                    "subject": subject,
                }
            raise RuntimeError("Zoho Mail credentials are not configured.")

        if reply_to_message_id:
            url = f"{self.mail_base}/accounts/{self.account_id}/messages/{reply_to_message_id}"
            payload = {
                "action": "reply",
                "fromAddress": sender,
                "toAddress": to_address,
                "subject": subject,
                "content": html_content,
            }
        else:
            url = f"{self.mail_base}/accounts/{self.account_id}/messages"
            payload = {
                "fromAddress": sender,
                "toAddress": to_address,
                "subject": subject,
                "content": html_content,
                "mailFormat": "html",
            }

        resp = requests.post(url, json=payload, headers=self._headers(), timeout=15)
        resp.raise_for_status()
        result = resp.json()
        data = result.get("data", {}) if isinstance(result, dict) else {}
        return {
            "dry_run": False,
            "messageId": data.get("messageId") or data.get("mailId") or "",
            "raw": result,
        }

    def send_admin_alert(self, subject: str, html_content: str) -> Dict[str, Any]:
        alert_to = (os.environ.get("ADMIN_ALERT_EMAIL") or "info@logivis.com").strip()
        return self.send_email(
            to_address=alert_to,
            subject=f"[Logivis HITL Alert] {subject}",
            html_content=html_content,
            allow_dry_run=True,
        )
