import logging
from typing import Any, Dict

from django.core.cache import cache

from accounting.services.payment_gateways import compute_order_summary
from integrations.messaging import notify_customer_order_event
from integrations.zoho_mail import ZohoMailClient

logger = logging.getLogger(__name__)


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

    results: Dict[str, Any] = {"order_id": order.id, "event": "placed"}

    # 1. Customer confirmation email via Zoho Mail
    if customer_email:
        try:
            html_body = (
                f"<div style='font-family:Arial,sans-serif;max-width:600px;color:#0F172A;'>"
                f"<h2 style='color:#C2002F;margin-bottom:8px;'>Order #{order.id} Received — Logivis Automotive</h2>"
                f"<p>Dear {customer_name},</p>"
                f"<p>Thank you for shopping with <strong>Logivis Automotive</strong>. We have received your order and our dispatch team is reviewing it.</p>"
                f"<table style='width:100%;border-collapse:collapse;margin:16px 0;font-size:14px;'>"
                f"<tr><td style='padding:8px;border:1px solid #E2E8F0;background:#F8FAFC;'><strong>Order Number</strong></td>"
                f"<td style='padding:8px;border:1px solid #E2E8F0;'>#{order.id}</td></tr>"
                f"<tr><td style='padding:8px;border:1px solid #E2E8F0;background:#F8FAFC;'><strong>Items</strong></td>"
                f"<td style='padding:8px;border:1px solid #E2E8F0;'>{items_label}</td></tr>"
                f"<tr><td style='padding:8px;border:1px solid #E2E8F0;background:#F8FAFC;'><strong>Payment Method</strong></td>"
                f"<td style='padding:8px;border:1px solid #E2E8F0;'>{payment_label}</td></tr>"
                f"<tr><td style='padding:8px;border:1px solid #E2E8F0;background:#F8FAFC;'><strong>Order Total</strong></td>"
                f"<td style='padding:8px;border:1px solid #E2E8F0;'><strong>LKR {amount_str}</strong></td></tr>"
                f"</table>"
                f"<p>Delivery takes <strong>1–2 business days island-wide</strong> across Sri Lanka. "
                f"We will send you another update as soon as your parcel is dispatched.</p>"
                f"<p style='font-size:13px;color:#475569;'>Need chassis fitment confirmation? Call or WhatsApp our desk on <strong>077 3700 121</strong>.</p>"
                f"</div>"
            )
            results["email"] = ZohoMailClient().send_email(
                to_address=customer_email,
                subject=f"Order #{order.id} Confirmed — Logivis Automotive (LKR {amount_str})",
                html_content=html_body,
            )
        except Exception as exc:
            logger.warning("Order #%s Zoho confirmation email failed: %s", order.id, exc)
            results["email_error"] = str(exc)

    # 2. Customer WhatsApp / Dialog eSMS confirmation
    if customer_phone:
        try:
            wa_text = (
                f"Logivis Automotive: Hi {customer_name}, your Order #{order.id} "
                f"(LKR {amount_str} via {payment_label}) has been received! "
                f"We will notify you with tracking details once dispatched. "
                f"Questions? WhatsApp 077 3700 121."
            )
            results["messaging"] = notify_customer_order_event(customer_phone, wa_text)
        except Exception as exc:
            logger.warning("Order #%s WhatsApp/SMS confirmation failed: %s", order.id, exc)
            results["messaging_error"] = str(exc)

    # 3. Admin new-order alert via Zoho Mail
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

    billing_data = order.billing_data if isinstance(order.billing_data, dict) else {}
    oms = billing_data.get("_oms") if isinstance(billing_data.get("_oms"), dict) else {}
    courier = (oms.get("courier_provider") or "Logivis Courier Partner").strip()
    tracking = (oms.get("tracking_number") or "").strip()

    if status_norm == "shipped":
        tracking_text = f" Tracking ID: {tracking} ({courier})." if tracking else f" Carrier: {courier}."
        subject = f"Order #{order.id} Dispatched — Logivis Automotive"
        wa_msg = (
            f"Logivis Automotive: Good news {customer_name}! Your Order #{order.id} has been dispatched."
            f"{tracking_text} Expect delivery within 1–2 business days."
        )
        html_body = (
            f"<div style='font-family:Arial,sans-serif;max-width:600px;color:#0F172A;'>"
            f"<h2 style='color:#C2002F;'>Your Order #{order.id} Is On The Way!</h2>"
            f"<p>Dear {customer_name},</p>"
            f"<p>Your parcel has been handed over to <strong>{courier}</strong>.</p>"
            + (f"<p><strong>Tracking Number:</strong> {tracking}</p>" if tracking else "")
            + f"<p>Need help? Call or WhatsApp <strong>077 3700 121</strong>.</p></div>"
        )
    else:
        subject = f"Order #{order.id} Delivered — Thank You from Logivis Automotive"
        wa_msg = (
            f"Logivis Automotive: Your Order #{order.id} has been delivered! "
            f"Thank you for choosing genuine parts. Need installation help or fitment advice? WhatsApp 077 3700 121."
        )
        html_body = (
            f"<div style='font-family:Arial,sans-serif;max-width:600px;color:#0F172A;'>"
            f"<h2 style='color:#059669;'>Order #{order.id} Delivered</h2>"
            f"<p>Dear {customer_name},</p>"
            f"<p>Your Logivis Automotive order has been delivered. Thank you for trusting us with your vehicle.</p>"
            f"<p>If you have any questions about your parts or warranty, reach us anytime on WhatsApp at <strong>077 3700 121</strong>.</p></div>"
        )

    results: Dict[str, Any] = {"order_id": order.id, "event": status_norm}

    if customer_email:
        try:
            results["email"] = ZohoMailClient().send_email(
                to_address=customer_email,
                subject=subject,
                html_content=html_body,
            )
        except Exception as exc:
            logger.warning("Order #%s %s Zoho email failed: %s", order.id, status_norm, exc)
            results["email_error"] = str(exc)

    if customer_phone:
        try:
            results["messaging"] = notify_customer_order_event(customer_phone, wa_msg)
        except Exception as exc:
            logger.warning("Order #%s %s WhatsApp/SMS failed: %s", order.id, status_norm, exc)
            results["messaging_error"] = str(exc)

    return results
