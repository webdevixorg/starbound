import logging
from datetime import datetime
from typing import Any, Dict, Optional

import requests

from accounting.services.credentials_service import get_meta_social_credentials

logger = logging.getLogger(__name__)

GRAPH_API_BASE = "https://graph.facebook.com/v21.0"


class MetaSocialPublisher:
    """
    Meta Graph API v21.0 publisher for Facebook Pages and Instagram Business accounts.
    Used by Admin → Social Marketing to publish Gemini-generated campaigns directly.
    """

    def __init__(self):
        creds = get_meta_social_credentials()
        self.page_id = creds["page_id"]
        self.instagram_account_id = creds["instagram_account_id"]
        self.page_access_token = creds["page_access_token"]

    @property
    def is_facebook_configured(self) -> bool:
        return bool(self.page_id and self.page_access_token)

    @property
    def is_instagram_configured(self) -> bool:
        return bool(self.instagram_account_id and self.page_access_token)

    def test_connection(self) -> Dict[str, Any]:
        if not self.is_facebook_configured:
            raise RuntimeError(
                "Meta Page ID and Page Access Token are required. Configure them in Admin → Integrations & Keys."
            )
        resp = requests.get(
            f"{GRAPH_API_BASE}/{self.page_id}",
            params={
                "fields": "id,name,instagram_business_account{id,username}",
                "access_token": self.page_access_token,
            },
            timeout=15,
        )
        if not resp.ok:
            raise RuntimeError(f"Meta Graph API HTTP {resp.status_code}: {resp.text[:260]}")
        data = resp.json()
        ig = data.get("instagram_business_account") or {}
        return {
            "ok": True,
            "page_id": str(data.get("id") or self.page_id),
            "page_name": str(data.get("name") or ""),
            "instagram_account_id": str(ig.get("id") or self.instagram_account_id or ""),
            "instagram_username": str(ig.get("username") or ""),
        }

    def publish_facebook_post(
        self,
        *,
        message: str,
        image_url: Optional[str] = None,
        link: Optional[str] = None,
        scheduled_iso: Optional[str] = None,
    ) -> Dict[str, Any]:
        if not self.is_facebook_configured:
            raise RuntimeError(
                "Facebook Page publishing is not configured. Add Page ID & Page Access Token in Admin → Integrations & Keys."
            )

        payload: Dict[str, Any] = {"access_token": self.page_access_token}
        scheduled_ts: Optional[int] = None
        if scheduled_iso:
            try:
                dt = datetime.fromisoformat(scheduled_iso.replace("Z", "+00:00"))
                scheduled_ts = int(dt.timestamp())
            except Exception:
                scheduled_ts = None

        if image_url and image_url.strip().startswith(("http://", "https://")):
            url = f"{GRAPH_API_BASE}/{self.page_id}/photos"
            payload["url"] = image_url.strip()
            payload["caption"] = message
            if scheduled_ts:
                payload["published"] = "false"
                payload["scheduled_publish_time"] = scheduled_ts
        else:
            url = f"{GRAPH_API_BASE}/{self.page_id}/feed"
            payload["message"] = message
            if link and link.strip().startswith(("http://", "https://")):
                payload["link"] = link.strip()
            if scheduled_ts:
                payload["published"] = "false"
                payload["scheduled_publish_time"] = scheduled_ts

        resp = requests.post(url, data=payload, timeout=25)
        if not resp.ok:
            raise RuntimeError(f"Facebook publish error HTTP {resp.status_code}: {resp.text[:260]}")
        data = resp.json()
        return {
            "platform": "facebook",
            "post_id": str(data.get("post_id") or data.get("id") or ""),
            "scheduled": bool(scheduled_ts),
        }

    def publish_instagram_post(
        self,
        *,
        caption: str,
        image_url: str,
    ) -> Dict[str, Any]:
        if not self.is_instagram_configured:
            raise RuntimeError(
                "Instagram publishing is not configured. Add Instagram Business Account ID & Page Access Token in Admin → Integrations & Keys."
            )
        if not image_url or not image_url.strip().startswith(("http://", "https://")):
            raise RuntimeError("Instagram Graph API requires a public HTTPS image_url to publish.")

        # Step 1: Create media container
        create_resp = requests.post(
            f"{GRAPH_API_BASE}/{self.instagram_account_id}/media",
            data={
                "image_url": image_url.strip(),
                "caption": caption[:2200],
                "access_token": self.page_access_token,
            },
            timeout=25,
        )
        if not create_resp.ok:
            raise RuntimeError(
                f"Instagram media creation error HTTP {create_resp.status_code}: {create_resp.text[:260]}"
            )
        creation_id = str(create_resp.json().get("id") or "").strip()
        if not creation_id:
            raise RuntimeError("Instagram did not return a creation_id.")

        # Step 2: Publish container
        pub_resp = requests.post(
            f"{GRAPH_API_BASE}/{self.instagram_account_id}/media_publish",
            data={
                "creation_id": creation_id,
                "access_token": self.page_access_token,
            },
            timeout=25,
        )
        if not pub_resp.ok:
            raise RuntimeError(
                f"Instagram media_publish error HTTP {pub_resp.status_code}: {pub_resp.text[:260]}"
            )
        pub_data = pub_resp.json()
        return {
            "platform": "instagram",
            "post_id": str(pub_data.get("id") or ""),
            "creation_id": creation_id,
        }
