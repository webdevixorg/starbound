import logging
from typing import Any, Dict, List, Optional

import requests

from accounting.services.credentials_service import (
    get_automation_settings,
    get_zoho_credentials,
    resolve_zoho_region_urls,
)

logger = logging.getLogger(__name__)


class ZohoMailClient:
    """
    Zoho Mail REST API client (Forever Free plan compatible via OAuth refresh token
    + Deluge Mail Filter inbound webhooks).

    Loads encrypted credentials dynamically from Neon DB (IntegrationSettings) with
    environment-variable fallback. Zero credentials are hardcoded in Python.
    """

    def __init__(self):
        creds = get_zoho_credentials()
        self.region = creds["region"]
        self.client_id = creds["client_id"]
        self.client_secret = creds["client_secret"]
        self.refresh_token = creds["refresh_token"]
        self.account_id = creds["account_id"]
        self.from_address = creds["from_address"]
        self.webhook_secret = creds["webhook_secret"]
        self.token_url = creds["token_url"]
        self.mail_base = creds["mail_base"]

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
            "region": self.region,
            "configured": self.is_configured,
            "has_client_id": bool(self.client_id),
            "has_client_secret": bool(self.client_secret),
            "has_refresh_token": bool(self.refresh_token),
            "has_account_id": bool(self.account_id),
            "has_webhook_secret": bool(self.webhook_secret),
            "account_id": self.account_id,
            "from_address": self.from_address,
            "mail_base": self.mail_base,
            "token_url": self.token_url,
        }

    def _get_access_token(self) -> str:
        if not (self.client_id and self.client_secret and self.refresh_token):
            raise RuntimeError(
                "Zoho Mail OAuth credentials are not configured. "
                "Add them in Admin → Integrations & Keys → Zoho Mail & Webhooks."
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
            raise RuntimeError(
                f"Zoho OAuth token response missing access_token: {payload.get('error', 'unknown')}"
            )
        return token

    def _headers(self) -> Dict[str, str]:
        return {
            "Authorization": f"Zoho-oauthtoken {self._get_access_token()}",
            "Content-Type": "application/json",
        }

    @classmethod
    def exchange_grant_code(
        cls,
        *,
        client_id: str,
        client_secret: str,
        grant_code: str,
        region: str = "com",
    ) -> Dict[str, Any]:
        """
        Exchange a 10-minute Zoho Self-Client authorization code for a permanent
        refresh_token, then automatically query /api/accounts to detect accountId
        and primary mailbox email address.
        """
        token_url, mail_base = resolve_zoho_region_urls(region)
        resp = requests.post(
            token_url,
            data={
                "code": grant_code.strip(),
                "grant_type": "authorization_code",
                "client_id": client_id.strip(),
                "client_secret": client_secret.strip(),
            },
            timeout=20,
        )
        resp.raise_for_status()
        token_data = resp.json()
        if token_data.get("error"):
            raise RuntimeError(f"Zoho OAuth error: {token_data.get('error')}")

        access_token = token_data.get("access_token") or ""
        refresh_token = token_data.get("refresh_token") or ""
        if not refresh_token:
            raise RuntimeError(
                "Zoho did not return a refresh_token. Generate a fresh Self Client code with "
                "scope ZohoMail.accounts.READ,ZohoMail.folders.READ,ZohoMail.messages.ALL and try again."
            )

        account_id = ""
        primary_email = ""
        accounts_list: List[Dict[str, Any]] = []
        if access_token:
            acc_resp = requests.get(
                f"{mail_base}/accounts",
                headers={"Authorization": f"Zoho-oauthtoken {access_token}"},
                timeout=15,
            )
            if acc_resp.ok:
                acc_json = acc_resp.json()
                data = acc_json.get("data", []) if isinstance(acc_json, dict) else []
                if isinstance(data, list) and data:
                    accounts_list = data
                    first = data[0]
                    account_id = str(first.get("accountId") or "").strip()
                    primary_email = str(
                        first.get("primaryEmailAddress")
                        or first.get("incomingUserName")
                        or ""
                    ).strip()

        return {
            "refresh_token": refresh_token,
            "account_id": account_id,
            "primary_email": primary_email,
            "token_url": token_url,
            "mail_base": mail_base,
            "accounts_found": len(accounts_list),
        }

    def test_connection(self) -> Dict[str, Any]:
        """Verify stored Zoho OAuth credentials live by refreshing an access token & listing accounts."""
        access_token = self._get_access_token()
        resp = requests.get(
            f"{self.mail_base}/accounts",
            headers={"Authorization": f"Zoho-oauthtoken {access_token}"},
            timeout=15,
        )
        resp.raise_for_status()
        payload = resp.json()
        data = payload.get("data", []) if isinstance(payload, dict) else []
        accounts = [
            {
                "account_id": str(a.get("accountId") or ""),
                "email": str(a.get("primaryEmailAddress") or a.get("incomingUserName") or ""),
                "display_name": str(a.get("displayName") or ""),
            }
            for a in (data if isinstance(data, list) else [])
        ]
        return {
            "ok": True,
            "region": self.region,
            "mail_base": self.mail_base,
            "accounts": accounts,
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
        alert_to = get_automation_settings()["admin_alert_email"]
        return self.send_email(
            to_address=alert_to,
            subject=f"[Logivis HITL Alert] {subject}",
            html_content=html_content,
            allow_dry_run=True,
        )
