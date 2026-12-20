import hashlib
import logging
import time
import uuid
from typing import Any, Dict, Optional

import requests

from accounting.services.credentials_service import get_analytics_credentials

logger = logging.getLogger(__name__)

GRAPH_API_VERSION = "v21.0"


def _sha256_normalized(value: Optional[str]) -> str:
    cleaned = (value or "").strip().lower()
    if not cleaned:
        return ""
    return hashlib.sha256(cleaned.encode("utf-8")).hexdigest()


def send_meta_capi_event(
    *,
    event_name: str,
    event_id: Optional[str] = None,
    event_source_url: str = "",
    email: str = "",
    phone: str = "",
    client_ip: str = "",
    user_agent: str = "",
    value: Optional[float] = None,
    currency: str = "LKR",
    order_id: str = "",
    content_ids: Optional[list] = None,
) -> Dict[str, Any]:
    """
    Send a deduplicated server-side conversion event to Meta Conversions API (CAPI).
    Returns dry_run=True cleanly when Meta Pixel ID or CAPI Access Token is unconfigured.
    """
    creds = get_analytics_credentials()
    pixel_id = creds["meta_pixel_id"]
    access_token = creds["meta_capi_access_token"]

    if not (pixel_id and access_token):
        return {"dry_run": True, "event_name": event_name}

    user_data: Dict[str, Any] = {}
    if email:
        user_data["em"] = [_sha256_normalized(email)]
    if phone:
        digits = "".join(ch for ch in str(phone) if ch.isdigit())
        if digits:
            user_data["ph"] = [_sha256_normalized(digits)]
    if client_ip:
        user_data["client_ip_address"] = client_ip
    if user_agent:
        user_data["client_user_agent"] = user_agent

    custom_data: Dict[str, Any] = {"currency": currency}
    if value is not None:
        custom_data["value"] = float(value)
    if order_id:
        custom_data["order_id"] = str(order_id)
    if content_ids:
        custom_data["content_ids"] = [str(cid) for cid in content_ids]
        custom_data["content_type"] = "product"

    event_payload: Dict[str, Any] = {
        "event_name": event_name,
        "event_time": int(time.time()),
        "event_id": event_id or str(uuid.uuid4()),
        "action_source": "website",
        "user_data": user_data,
        "custom_data": custom_data,
    }
    if event_source_url:
        event_payload["event_source_url"] = event_source_url

    url = f"https://graph.facebook.com/{GRAPH_API_VERSION}/{pixel_id}/events"
    try:
        resp = requests.post(
            url,
            params={"access_token": access_token},
            json={"data": [event_payload]},
            timeout=10,
        )
        if not resp.ok:
            logger.warning("Meta CAPI HTTP %s: %s", resp.status_code, resp.text[:240])
            return {"ok": False, "status_code": resp.status_code, "detail": resp.text[:240]}
        return {"ok": True, "dry_run": False, "response": resp.json()}
    except Exception as exc:
        logger.warning("Meta CAPI request failed: %s", exc)
        return {"ok": False, "detail": str(exc)}
