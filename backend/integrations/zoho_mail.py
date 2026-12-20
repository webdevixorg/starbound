import hashlib
import html
import logging
import time
from typing import Any, Dict, List, Optional, Tuple

import requests
from django.core.cache import cache

from accounting.services.credentials_service import (
    get_automation_settings,
    get_zoho_credentials,
    resolve_zoho_region_urls,
)

logger = logging.getLogger(__name__)

# In-process fallback cache in case Django's cache backend is DummyCache/unavailable
_TOKEN_MEMORY_CACHE: Dict[str, Tuple[str, float]] = {}

STANDARD_FOLDER_ORDER = {
    "inbox": 0,
    "sent": 1,
    "drafts": 2,
    "outbox": 3,
    "snoozed": 4,
    "spam": 5,
    "trash": 6,
}


def _extract_zoho_error(resp: requests.Response) -> str:
    """Extract a human-readable error message from a Zoho OAuth or Mail REST response."""
    try:
        payload = resp.json()
    except ValueError:
        payload = None

    if isinstance(payload, dict):
        if payload.get("error"):
            err = str(payload.get("error"))
            desc = str(payload.get("error_description") or "").strip()
            return f"{err} ({desc})" if desc else err
        data = payload.get("data")
        if isinstance(data, dict):
            more_info = str(data.get("moreInfo") or data.get("errorMessage") or "").strip()
            err_code = str(data.get("errorCode") or "").strip()
            if more_info:
                return f"{err_code}: {more_info}" if err_code else more_info
        status_obj = payload.get("status")
        if isinstance(status_obj, dict) and status_obj.get("description"):
            return str(status_obj["description"])

    snippet = (resp.text or "").strip()[:240]
    return f"HTTP {resp.status_code} {snippet}".strip()


def _to_zoho_id(value: Any) -> Any:
    text = str(value).strip()
    return int(text) if text.isdigit() else text


def _clean_zoho_text(value: Any) -> str:
    if value is None:
        return ""
    return html.unescape(str(value)).strip()


def _clean_zoho_address(value: Any) -> str:
    cleaned = _clean_zoho_text(value)
    if not cleaned or cleaned.lower() in ("not provided", "none", "null", "n/a"):
        return ""
    parts: List[str] = []
    for raw_part in cleaned.split(","):
        part = raw_part.strip()
        if not part:
            continue
        if part.startswith("<") and part.endswith(">") and "<" not in part[1:-1]:
            part = part[1:-1].strip()
        if part:
            parts.append(part)
    return ", ".join(parts)


def _normalize_message_summary(item: Dict[str, Any], fallback_folder_id: str = "") -> Dict[str, Any]:
    raw_status = str(item.get("status") if item.get("status") is not None else "")
    raw_attach = str(item.get("hasAttachment") if item.get("hasAttachment") is not None else "0")
    from_addr = _clean_zoho_address(item.get("fromAddress"))
    sender = _clean_zoho_text(item.get("sender")) or from_addr
    if sender.startswith("<") and sender.endswith(">") and "<" not in sender[1:-1]:
        sender = sender[1:-1].strip()
    return {
        "message_id": str(item.get("messageId") or ""),
        "folder_id": str(item.get("folderId") or fallback_folder_id or ""),
        "thread_id": str(item.get("threadId") or ""),
        "subject": _clean_zoho_text(item.get("subject")) or "(No subject)",
        "from_address": from_addr,
        "sender": sender,
        "to_address": _clean_zoho_address(item.get("toAddress")),
        "cc_address": _clean_zoho_address(item.get("ccAddress")),
        "summary": _clean_zoho_text(item.get("summary")),
        "received_time": str(item.get("receivedTime") or item.get("sentDateInGMT") or ""),
        "is_unread": raw_status == "0",
        "has_attachment": raw_attach in ("1", "true", "True"),
        "size": int(item.get("size") or 0) if str(item.get("size") or "").isdigit() else 0,
    }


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

    def _token_cache_key(self) -> str:
        raw = f"{self.token_url}|{self.client_id}|{self.refresh_token}".encode("utf-8")
        return f"zoho_mail_access_token:{hashlib.sha256(raw).hexdigest()[:20]}"

    def _invalidate_cached_token(self) -> None:
        key = self._token_cache_key()
        _TOKEN_MEMORY_CACHE.pop(key, None)
        try:
            cache.delete(key)
        except Exception:
            pass

    def _get_access_token(self, force_refresh: bool = False) -> str:
        if not (self.client_id and self.client_secret and self.refresh_token):
            raise RuntimeError(
                "Zoho Mail OAuth credentials are not configured. "
                "Add them in Admin → Integrations & Keys → Zoho Mail & Webhooks."
            )

        cache_key = self._token_cache_key()
        now = time.time()

        if not force_refresh:
            mem_entry = _TOKEN_MEMORY_CACHE.get(cache_key)
            if mem_entry and mem_entry[1] > now:
                return mem_entry[0]
            try:
                cached = cache.get(cache_key)
                if cached:
                    _TOKEN_MEMORY_CACHE[cache_key] = (cached, now + 300)
                    return cached
            except Exception:
                pass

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
        try:
            payload = resp.json()
        except ValueError:
            payload = {}

        if isinstance(payload, dict) and payload.get("error"):
            raise RuntimeError(f"Zoho OAuth error: {_extract_zoho_error(resp)}")
        if not resp.ok:
            raise RuntimeError(f"Zoho OAuth request failed: {_extract_zoho_error(resp)}")

        token = payload.get("access_token") if isinstance(payload, dict) else None
        if not token:
            raise RuntimeError(
                f"Zoho OAuth token response missing access_token: {payload.get('error', 'unknown')}"
            )

        expires_in = int(payload.get("expires_in") or 3600)
        ttl = max(60, min(expires_in - 120, 3000))
        _TOKEN_MEMORY_CACHE[cache_key] = (token, now + ttl)
        try:
            cache.set(cache_key, token, timeout=ttl)
        except Exception:
            pass
        return token

    def _headers(self, force_refresh: bool = False, include_json: bool = True) -> Dict[str, str]:
        headers = {"Authorization": f"Zoho-oauthtoken {self._get_access_token(force_refresh=force_refresh)}"}
        if include_json:
            headers["Content-Type"] = "application/json"
        return headers

    def _api_request(
        self,
        method: str,
        url: str,
        *,
        params: Optional[Dict[str, Any]] = None,
        json_body: Optional[Dict[str, Any]] = None,
        timeout: int = 20,
        include_json: bool = True,
    ) -> requests.Response:
        """Execute an authenticated Zoho Mail REST call with automatic 1-time 401 token refresh."""
        resp = requests.request(
            method,
            url,
            params=params,
            json=json_body,
            headers=self._headers(force_refresh=False, include_json=include_json),
            timeout=timeout,
        )
        if resp.status_code == 401:
            self._invalidate_cached_token()
            resp = requests.request(
                method,
                url,
                params=params,
                json=json_body,
                headers=self._headers(force_refresh=True, include_json=include_json),
                timeout=timeout,
            )
        if not resp.ok:
            raise RuntimeError(f"Zoho Mail API error: {_extract_zoho_error(resp)}")
        return resp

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
        try:
            token_data = resp.json()
        except ValueError:
            token_data = {}

        if isinstance(token_data, dict) and token_data.get("error"):
            raise RuntimeError(f"Zoho OAuth error: {_extract_zoho_error(resp)}")
        if not resp.ok:
            raise RuntimeError(f"Zoho OAuth error ({token_url}): {_extract_zoho_error(resp)}")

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
        access_token = self._get_access_token(force_refresh=True)
        resp = requests.get(
            f"{self.mail_base}/accounts",
            headers={"Authorization": f"Zoho-oauthtoken {access_token}"},
            timeout=15,
        )
        if not resp.ok:
            raise RuntimeError(f"Zoho Mail API error: {_extract_zoho_error(resp)}")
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

    def _require_configured(self) -> None:
        if not self.is_configured:
            raise RuntimeError(
                "Zoho Mail OAuth is not fully configured (requires Client ID, Client Secret, "
                "Refresh Token, and Account ID in Admin → Integrations & Keys)."
            )

    def list_folders(self) -> List[Dict[str, Any]]:
        """List all Zoho Mail folders (Inbox, Sent, Drafts, Spam, Trash, custom folders)."""
        self._require_configured()
        url = f"{self.mail_base}/accounts/{self.account_id}/folders"
        resp = self._api_request("GET", url, timeout=15)
        payload = resp.json()
        raw_folders = payload.get("data", []) if isinstance(payload, dict) else []
        if not isinstance(raw_folders, list):
            raw_folders = []

        folders: List[Dict[str, Any]] = []
        for f in raw_folders:
            if not isinstance(f, dict):
                continue
            name = str(f.get("folderName") or "").strip()
            ftype = str(f.get("folderType") or name).strip()
            key = ftype.lower()
            folders.append(
                {
                    "folder_id": str(f.get("folderId") or ""),
                    "name": name or ftype,
                    "folder_type": ftype,
                    "path": str(f.get("folderPath") or ""),
                    "unread_count": int(f.get("unreadCount") or 0),
                    "message_count": int(f.get("messageCount") or 0),
                    "is_inbox": key == "inbox" or name.lower() == "inbox",
                    "is_sent": key == "sent" or name.lower() == "sent",
                    "is_drafts": key == "drafts" or name.lower() == "drafts",
                    "is_trash": key == "trash" or name.lower() == "trash",
                    "is_spam": key == "spam" or name.lower() == "spam",
                }
            )

        folders.sort(
            key=lambda item: (
                STANDARD_FOLDER_ORDER.get(
                    item["folder_type"].lower(),
                    STANDARD_FOLDER_ORDER.get(item["name"].lower(), 99),
                ),
                item["name"].lower(),
            )
        )
        return folders

    def list_messages(
        self,
        *,
        folder_id: str = "",
        start: int = 1,
        limit: int = 25,
        status_filter: str = "",
        search: str = "",
    ) -> List[Dict[str, Any]]:
        """List emails in a folder or search across the mailbox."""
        self._require_configured()
        safe_start = max(1, int(start or 1))
        safe_limit = max(1, min(100, int(limit or 25)))
        query = (search or "").strip()

        if query:
            search_key = query if ":" in query else f"entire:{query}"
            url = f"{self.mail_base}/accounts/{self.account_id}/messages/search"
            params: Dict[str, Any] = {
                "searchKey": search_key,
                "start": safe_start,
                "limit": safe_limit,
                "includeto": "true",
            }
        else:
            url = f"{self.mail_base}/accounts/{self.account_id}/messages/view"
            params = {
                "start": safe_start,
                "limit": safe_limit,
                "includeto": "true",
                "sortBy": "date",
                "sortorder": "false",
            }
            if folder_id:
                params["folderId"] = str(folder_id).strip()
            if status_filter in ("unread", "read"):
                params["status"] = status_filter

        resp = self._api_request("GET", url, params=params, timeout=20)
        payload = resp.json()
        raw_items = payload.get("data", []) if isinstance(payload, dict) else []
        if not isinstance(raw_items, list):
            raw_items = []

        return [
            _normalize_message_summary(item, fallback_folder_id=folder_id)
            for item in raw_items
            if isinstance(item, dict)
        ]

    def get_message_details(self, folder_id: str, message_id: str) -> Dict[str, Any]:
        self._require_configured()
        url = (
            f"{self.mail_base}/accounts/{self.account_id}"
            f"/folders/{folder_id}/messages/{message_id}/details"
        )
        resp = self._api_request("GET", url, timeout=15)
        data = resp.json().get("data", {})
        return data if isinstance(data, dict) else {}

    def get_message_content(self, folder_id: str, message_id: str) -> Dict[str, Any]:
        self._require_configured()
        url = (
            f"{self.mail_base}/accounts/{self.account_id}"
            f"/folders/{folder_id}/messages/{message_id}/content"
        )
        resp = self._api_request("GET", url, timeout=15)
        data = resp.json().get("data", {})
        return data if isinstance(data, dict) else {}

    def get_attachment_info(self, folder_id: str, message_id: str) -> List[Dict[str, Any]]:
        self._require_configured()
        url = (
            f"{self.mail_base}/accounts/{self.account_id}"
            f"/folders/{folder_id}/messages/{message_id}/attachmentinfo"
        )
        resp = self._api_request("GET", url, timeout=15)
        data = resp.json().get("data", {})
        if isinstance(data, dict):
            return data.get("attachments", []) or []
        return data if isinstance(data, list) else []

    def get_full_message(self, folder_id: str, message_id: str) -> Dict[str, Any]:
        """Fetch combined message headers/metadata, HTML content, and attachment list."""
        self._require_configured()
        details: Dict[str, Any] = {}
        try:
            details = self.get_message_details(folder_id, message_id)
        except Exception as exc:
            logger.warning("Could not fetch Zoho message details for %s: %s", message_id, exc)

        content_obj = self.get_message_content(folder_id, message_id)
        summary = _normalize_message_summary(details or content_obj, fallback_folder_id=folder_id)

        attachments: List[Dict[str, Any]] = []
        if summary["has_attachment"]:
            try:
                raw_atts = self.get_attachment_info(folder_id, message_id)
                for att in raw_atts:
                    if not isinstance(att, dict):
                        continue
                    attachments.append(
                        {
                            "attachment_id": str(att.get("attachmentId") or ""),
                            "name": str(att.get("attachmentName") or "attachment"),
                            "size": int(att.get("attachmentSize") or 0)
                            if str(att.get("attachmentSize") or "").isdigit()
                            else 0,
                        }
                    )
            except Exception as exc:
                logger.warning("Could not fetch Zoho attachment info for %s: %s", message_id, exc)

        return {
            **summary,
            "message_id": str(message_id),
            "folder_id": str(folder_id),
            "bcc_address": _clean_zoho_address(details.get("bccAddress")),
            "reply_to_address": _clean_zoho_address(details.get("replyTo")) or summary["from_address"],
            "content": str(content_obj.get("content") or ""),
            "attachments": attachments,
        }

    def download_attachment(
        self, folder_id: str, message_id: str, attachment_id: str
    ) -> bytes:
        self._require_configured()
        url = (
            f"{self.mail_base}/accounts/{self.account_id}"
            f"/folders/{folder_id}/messages/{message_id}/attachments/{attachment_id}"
        )
        resp = self._api_request("GET", url, timeout=30, include_json=False)
        return resp.content

    def update_messages(
        self,
        *,
        message_ids: List[str],
        mode: str,
        dest_folder_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Update message state in Zoho Mail (markAsRead, markAsUnread, moveMessage)."""
        self._require_configured()
        cleaned_ids = [_to_zoho_id(mid) for mid in message_ids if str(mid).strip()]
        if not cleaned_ids:
            raise ValueError("At least one message_id is required.")

        payload: Dict[str, Any] = {
            "mode": mode,
            "messageId": cleaned_ids,
        }
        if dest_folder_id:
            payload["destfolderId"] = _to_zoho_id(dest_folder_id)

        url = f"{self.mail_base}/accounts/{self.account_id}/updatemessage"
        resp = self._api_request("PUT", url, json_body=payload, timeout=15)
        return resp.json() if resp.content else {"ok": True}

    def delete_message(self, folder_id: str, message_id: str) -> Dict[str, Any]:
        """Delete a single message from a folder in Zoho Mail."""
        self._require_configured()
        url = (
            f"{self.mail_base}/accounts/{self.account_id}"
            f"/folders/{folder_id}/messages/{message_id}"
        )
        resp = self._api_request("DELETE", url, timeout=15)
        return resp.json() if resp.content else {"ok": True}

    def send_email(
        self,
        to_address: str,
        subject: str,
        html_content: str,
        from_address: Optional[str] = None,
        cc_address: Optional[str] = None,
        bcc_address: Optional[str] = None,
        mail_format: str = "html",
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

        fmt = "plaintext" if (mail_format or "").strip().lower() == "plaintext" else "html"
        if reply_to_message_id:
            url = f"{self.mail_base}/accounts/{self.account_id}/messages/{reply_to_message_id}"
            payload: Dict[str, Any] = {
                "action": "reply",
                "fromAddress": sender,
                "toAddress": to_address.strip(),
                "subject": subject,
                "content": html_content,
                "mailFormat": fmt,
            }
        else:
            url = f"{self.mail_base}/accounts/{self.account_id}/messages"
            payload = {
                "fromAddress": sender,
                "toAddress": to_address.strip(),
                "subject": subject,
                "content": html_content,
                "mailFormat": fmt,
            }

        if cc_address and cc_address.strip():
            payload["ccAddress"] = cc_address.strip()
        if bcc_address and bcc_address.strip():
            payload["bccAddress"] = bcc_address.strip()

        resp = self._api_request("POST", url, json_body=payload, timeout=20)
        result = resp.json()
        data = result.get("data", {}) if isinstance(result, dict) else {}
        return {
            "dry_run": False,
            "messageId": str(data.get("messageId") or data.get("mailId") or ""),
            "fromAddress": sender,
            "toAddress": to_address.strip(),
            "subject": subject,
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
