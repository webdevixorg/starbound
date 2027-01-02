import copy
import logging
import re
from typing import Any, Dict

from django.core.cache import cache

from accounting.services.payment_gateways import compute_order_summary
from integrations.messaging import notify_customer_order_event
from integrations.zoho_mail import ZohoMailClient

logger = logging.getLogger(__name__)

TEMPLATE_EVENT_KEYS = ("placed", "shipped", "delivered")
TEMPLATE_FIELD_KEYS = ("email_subject", "email_body", "messaging_body")

DEFAULT_ORDER_NOTIFICATION_TEMPLATES: Dict[str, Dict[str, str]] = {
    "placed": {
        "email_subject": "Order #[order_id] Confirmed — Logivis Automotive (LKR [amount])",
        "email_body": (
            "<div style='font-family:Arial,sans-serif;max-width:600px;color:#0F172A;'>"
            "<h2 style='color:#C2002F;margin-bottom:8px;'>Order #[order_id] Received — Logivis Automotive</h2>"
            "<p>Dear [customer_name],</p>"
            "<p>Thank you for shopping with <strong>Logivis Automotive</strong>. We have received your order and our dispatch team is reviewing it.</p>"
            "<table style='width:100%;border-collapse:collapse;margin:16px 0;font-size:14px;'>"
            "<tr><td style='padding:8px;border:1px solid #E2E8F0;background:#F8FAFC;'><strong>Order Number</strong></td>"
            "<td style='padding:8px;border:1px solid #E2E8F0;'>#[order_id]</td></tr>"
            "<tr><td style='padding:8px;border:1px solid #E2E8F0;background:#F8FAFC;'><strong>Items</strong></td>"
            "<td style='padding:8px;border:1px solid #E2E8F0;'>[items]</td></tr>"
            "<tr><td style='padding:8px;border:1px solid #E2E8F0;background:#F8FAFC;'><strong>Payment Method</strong></td>"
            "<td style='padding:8px;border:1px solid #E2E8F0;'>[payment_method]</td></tr>"
            "<tr><td style='padding:8px;border:1px solid #E2E8F0;background:#F8FAFC;'><strong>Order Total</strong></td>"
            "<td style='padding:8px;border:1px solid #E2E8F0;'><strong>LKR [amount]</strong></td></tr>"
            "</table>"
            "<p>Delivery takes <strong>1–2 business days island-wide</strong> across Sri Lanka. "
            "We will send you another update as soon as your parcel is dispatched.</p>"
            "<p style='font-size:13px;color:#475569;'>Need chassis fitment confirmation? Call or WhatsApp our desk on <strong>077 3700 121</strong>.</p>"
            "</div>"
        ),
        "messaging_body": (
            "Logivis Automotive: Hi [customer_name], your Order #[order_id] "
            "(LKR [amount] via [payment_method]) has been received! "
            "We will notify you with tracking details once dispatched. "
            "Questions? WhatsApp 077 3700 121."
        ),
    },
    "shipped": {
        "email_subject": "Order #[order_id] Dispatched — Logivis Automotive",
        "email_body": (
            "<div style='font-family:Arial,sans-serif;max-width:600px;color:#0F172A;'>"
            "<h2 style='color:#C2002F;'>Your Order #[order_id] Is On The Way!</h2>"
            "<p>Dear [customer_name],</p>"
            "<p>Your parcel has been handed over to <strong>[courier]</strong>.</p>"
            "<p><strong>Tracking Number:</strong> [tracking_number]</p>"
            "<p>Expect delivery within 1–2 business days. Need help? Call or WhatsApp <strong>077 3700 121</strong>.</p>"
            "</div>"
        ),
        "messaging_body": (
            "Logivis Automotive: Good news [customer_name]! Your Order #[order_id] has been dispatched "
            "via [courier] (Tracking: [tracking_number]). Expect delivery within 1–2 business days."
        ),
    },
    "delivered": {
        "email_subject": "Order #[order_id] Delivered — Thank You from Logivis Automotive",
        "email_body": (
            "<div style='font-family:Arial,sans-serif;max-width:600px;color:#0F172A;'>"
            "<h2 style='color:#059669;'>Order #[order_id] Delivered</h2>"
            "<p>Dear [customer_name],</p>"
            "<p>Your Logivis Automotive order has been delivered. Thank you for trusting us with your vehicle.</p>"
            "<p>If you have any questions about your parts or warranty, reach us anytime on WhatsApp at <strong>077 3700 121</strong>.</p>"
            "</div>"
        ),
        "messaging_body": (
            "Logivis Automotive: Your Order #[order_id] has been delivered! "
            "Thank you for choosing genuine parts. Need installation help or fitment advice? WhatsApp 077 3700 121."
        ),
    },
}

_TOKEN_PATTERN = re.compile(r"\[([a-zA-Z0-9_]+)\]|\{([a-zA-Z0-9_]+)\}")


def render_template_text(template_str: str, variables: Dict[str, Any]) -> str:
    """Safely interpolate [variable] (WordPress-style) and {variable} merge tags."""
    text = str(template_str or "")

    def _replace(match: re.Match) -> str:
        key = match.group(1) or match.group(2)
        if key in variables and variables[key] is not None:
            return str(variables[key])
        return match.group(0)

    return _TOKEN_PATTERN.sub(_replace, text)


def sanitize_notification_templates(raw: Any) -> Dict[str, Dict[str, str]]:
    """Keep only valid event/field keys with string values."""
    cleaned: Dict[str, Dict[str, str]] = {}
    if not isinstance(raw, dict):
        return cleaned
    for event_key in TEMPLATE_EVENT_KEYS:
        ev = raw.get(event_key)
        if not isinstance(ev, dict):
            continue
        ev_clean: Dict[str, str] = {}
        for field_key in TEMPLATE_FIELD_KEYS:
            val = ev.get(field_key)
            if isinstance(val, str) and val.strip():
                ev_clean[field_key] = val.strip()
        if ev_clean:
            cleaned[event_key] = ev_clean
    return cleaned


def get_order_notification_templates() -> Dict[str, Dict[str, str]]:
    """Return active order notification templates (DB overrides merged over defaults)."""
    merged = copy.deepcopy(DEFAULT_ORDER_NOTIFICATION_TEMPLATES)
    try:
        from accounting.models import IntegrationSettings

        settings_obj = IntegrationSettings.get_solo()
        overrides = sanitize_notification_templates(
            getattr(settings_obj, "order_notification_templates", None)
        )
        for event_key, fields in overrides.items():
            merged[event_key].update(fields)
    except Exception:
        pass
    return merged


def _once(order_id: int, event_key: str) -> bool:
    """Idempotency guard so repeated saves of the same status never double-notify."""
    cache_key = f"logivis_order_notif:{order_id}:{event_key}"
    return bool(cache.add(cache_key, "1", timeout=86400 * 7))


def _format_payment_label(method: str) -> str:
    m = (method or "").strip().lower()
    if "cod" in m or "cash" in m:
        return "Cash on Delivery (COD)"
    if "payhere" in m:
        return "PayHere Online"
    if "koko" in m:
        return "Koko (3 Installments)"
    if "mintpay" in m:
        return "Mintpay (3 Installments)"
    return method or "Online Checkout"


def send_order_placed_notifications(order) -> Dict[str, Any]:
    """
    Send immediate automated customer confirmation via Zoho Mail + WhatsApp/Dialog eSMS
    and an admin new-order alert when an order is created.
    """
    if not _once(order.id, "placed"):
        return {"skipped": "already_sent"}

    summary = compute_order_summary(order)
    customer_name = summary.get("full_name") or "Valued Customer"
    customer_email = (summary.get("email") or "").strip()
    customer_phone = (summary.get("phone") or "").strip()
    amount_str = summary.get("amount_str") or "0.00"
    payment_label = _format_payment_label(order.selected_payment_method)
    items_label = summary.get("items_label") or "Logivis Automotive Parts"

    variables = {
        "order_id": order.id,
        "customer_name": customer_name,
        "customer_phone": customer_phone,
        "customer_email": customer_email,
        "amount": amount_str,
        "payment_method": payment_label,
        "items": items_label,
        "courier": "Logivis Courier Partner",
        "tracking_number": "Pending Dispatch",
    }
    tpl = get_order_notification_templates()["placed"]
    results: Dict[str, Any] = {"order_id": order.id, "event": "placed"}

    if customer_email:
        try:
            results["email"] = ZohoMailClient().send_email(
                to_address=customer_email,
                subject=render_template_text(tpl["email_subject"], variables),
                html_content=render_template_text(tpl["email_body"], variables),
            )
        except Exception as exc:
            logger.warning("Order #%s Zoho confirmation email failed: %s", order.id, exc)
            results["email_error"] = str(exc)

    if customer_phone:
        try:
            wa_text = render_template_text(tpl["messaging_body"], variables)
            results["messaging"] = notify_customer_order_event(customer_phone, wa_text)
        except Exception as exc:
            logger.warning("Order #%s WhatsApp/SMS confirmation failed: %s", order.id, exc)
            results["messaging_error"] = str(exc)

    try:
        results["admin_alert"] = ZohoMailClient().send_admin_alert(
            subject=f"New Order #{order.id} ({payment_label}) — LKR {amount_str}",
            html_content=(
                f"<p><strong>New Order #{order.id}</strong> placed by {customer_name} "
                f"({customer_phone or 'No phone'} / {customer_email or 'No email'}).</p>"
                f"<p>Items: {items_label}</p>"
                f"<p>Payment: {payment_label} | Total: <strong>LKR {amount_str}</strong></p>"
            ),
        )
    except Exception as exc:
        logger.debug("Admin new-order alert skipped for Order #%s: %s", order.id, exc)

    return results


def send_order_status_notifications(order, status_key: str) -> Dict[str, Any]:
    """
    Send automated Zoho Mail + WhatsApp/Dialog eSMS notifications when an order
    transitions to `shipped` or `delivered`.
    """
    status_norm = (status_key or "").strip().lower()
    if status_norm not in ("shipped", "delivered"):
        return {"skipped": "unsupported_status"}

    if not _once(order.id, f"status:{status_norm}"):
        return {"skipped": "already_sent"}

    summary = compute_order_summary(order)
    customer_name = summary.get("full_name") or "Valued Customer"
    customer_email = (summary.get("email") or "").strip()
    customer_phone = (summary.get("phone") or "").strip()
    amount_str = summary.get("amount_str") or "0.00"
    payment_label = _format_payment_label(order.selected_payment_method)
    items_label = summary.get("items_label") or "Logivis Automotive Parts"

    billing_data = order.billing_data if isinstance(order.billing_data, dict) else {}
    oms = billing_data.get("_oms") if isinstance(billing_data.get("_oms"), dict) else {}
    courier = (oms.get("courier_provider") or "Logivis Courier Partner").strip()
    tracking = (oms.get("tracking_number") or "Assigned on pickup").strip()

    variables = {
        "order_id": order.id,
        "customer_name": customer_name,
        "customer_phone": customer_phone,
        "customer_email": customer_email,
        "amount": amount_str,
        "payment_method": payment_label,
        "items": items_label,
        "courier": courier,
        "tracking_number": tracking,
    }
    tpl = get_order_notification_templates()[status_norm]
    results: Dict[str, Any] = {"order_id": order.id, "event": status_norm}

    if customer_email:
        try:
            results["email"] = ZohoMailClient().send_email(
                to_address=customer_email,
                subject=render_template_text(tpl["email_subject"], variables),
                html_content=render_template_text(tpl["email_body"], variables),
            )
        except Exception as exc:
            logger.warning("Order #%s %s Zoho email failed: %s", order.id, status_norm, exc)
            results["email_error"] = str(exc)

    if customer_phone:
        try:
            wa_msg = render_template_text(tpl["messaging_body"], variables)
            results["messaging"] = notify_customer_order_event(customer_phone, wa_msg)
        except Exception as exc:
            logger.warning("Order #%s %s WhatsApp/SMS failed: %s", order.id, status_norm, exc)
            results["messaging_error"] = str(exc)

    return results
