import logging
import os

from django.http import HttpResponse
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounting.services.credentials_service import (
    get_messaging_credentials,
    get_public_integration_config,
    get_sentry_credentials,
)
from accounting.services.workflow_engine import run_order_fulfillment_workflow
from ai_engine.permissions import IsAdminOrStaff
from integrations.analytics import send_meta_capi_event
from integrations.messaging import (
    SriLankaSMSClient,
    WhatsAppCloudClient,
    issue_phone_otp,
    notify_customer_order_event,
    verify_phone_otp,
)
from integrations.meta_social import MetaSocialPublisher
from integrations.payments import (
    KokoBNPLClient,
    MintpayBNPLClient,
    PayHereClient,
    compute_order_summary,
)
from orders.models import Order

logger = logging.getLogger(__name__)


def _client_ip(request) -> str:
    xff = (request.META.get("HTTP_X_FORWARDED_FOR") or "").split(",")[0].strip()
    return xff or request.META.get("REMOTE_ADDR") or "127.0.0.1"


def _finalize_paid_order(order: Order, gateway: str, amount_str: str = "", payment_ref: str = "") -> None:
    """Mark an order confirmed after verified gateway callback and run fulfillment + notifications."""
    if order.fulfillment == "pending":
        order.fulfillment = "confirmed"
        order.save(update_fields=["fulfillment"])

    summary = compute_order_summary(order)

    try:
        run_order_fulfillment_workflow(order_id=order.id)
    except Exception as exc:
        logger.warning("Order %s fulfillment workflow failed after %s payment: %s", order.id, gateway, exc)

    try:
        notify_customer_order_event(
            summary["phone"],
            (
                f"Logivis Automotive: Payment confirmed via {gateway.upper()} for Order #{order.id} "
                f"(LKR {amount_str or summary['amount_str']}). We are preparing your dispatch!"
            ),
        )
    except Exception as exc:
        logger.debug("Post-payment WhatsApp/SMS notification skipped for order %s: %s", order.id, exc)

    try:
        send_meta_capi_event(
            event_name="Purchase",
            event_id=f"purchase-{gateway}-{order.id}",
            email=summary["email"],
            phone=summary["phone"],
            value=float(amount_str or summary["amount"]),
            currency="LKR",
            order_id=str(order.id),
        )
    except Exception as exc:
        logger.debug("Meta CAPI Purchase event skipped for order %s: %s", order.id, exc)


class PublicIntegrationConfigAPIView(APIView):
    """Public browser-safe runtime config (GA4, Meta Pixel, Google OAuth Client ID, enabled gateways, Sentry DSN)."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        return Response(get_public_integration_config(), status=status.HTTP_200_OK)


def _resolve_trusted_frontend_base(raw_url: str) -> str:
    """Validate client-supplied frontend_url against trusted origins to prevent open redirects."""
    from urllib.parse import urlparse
    from django.conf import settings as django_settings

    default_base = (
        str(getattr(django_settings, "FRONTEND_URL", "") or os.environ.get("FRONTEND_URL") or "https://www.logivis.com")
        .strip()
        .rstrip("/")
    )
    candidate = (raw_url or "").strip().rstrip("/")
    if not candidate:
        return default_base

    parsed = urlparse(candidate)
    if parsed.scheme not in ("https", "http") or not parsed.netloc:
        return default_base
    if parsed.scheme == "http" and not getattr(django_settings, "DEBUG", False):
        return default_base

    allowed_origins = {
        "https://www.logivis.com",
        "https://logivis.com",
        default_base.lower(),
    }
    for origin in getattr(django_settings, "CORS_ALLOWED_ORIGINS", []) or []:
        allowed_origins.add(str(origin).strip().rstrip("/").lower())

    origin_only = f"{parsed.scheme}://{parsed.netloc}".lower()
    if origin_only in allowed_origins:
        return origin_only
    return default_base


class InitiatePaymentAPIView(APIView):
    """Create a signed PayHere / Koko / Mintpay checkout session for an authenticated user's Order."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        order_id = data.get("order_id")
        gateway = str(data.get("gateway") or "").strip().lower()

        if not order_id:
            return Response({"detail": "order_id is required."}, status=status.HTTP_400_BAD_REQUEST)
        if gateway not in ("payhere", "koko", "mintpay"):
            return Response(
                {"detail": "gateway must be one of: payhere, koko, mintpay."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        order = Order.objects.filter(id=order_id).first()
        if not order:
            return Response({"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND)
        if order.user_id != request.user.id and not (request.user.is_staff or request.user.is_superuser):
            return Response({"detail": "Not authorized for this order."}, status=status.HTTP_403_FORBIDDEN)

        frontend_base = _resolve_trusted_frontend_base(str(data.get("frontend_url") or ""))
        backend_base = request.build_absolute_uri("/").rstrip("/")
        return_url = f"{frontend_base}/shop/checkout/order-received/{order.id}?gateway={gateway}&paid=1"
        cancel_url = f"{frontend_base}/shop/checkout/order-received/{order.id}?gateway={gateway}&cancelled=1"

        try:
            if gateway == "payhere":
                result = PayHereClient().build_checkout_payload(
                    order=order,
                    return_url=return_url,
                    cancel_url=cancel_url,
                    notify_url=f"{backend_base}/api/webhooks/payhere-notify/",
                )
            elif gateway == "koko":
                result = KokoBNPLClient().build_checkout_payload(
                    order=order,
                    return_url=return_url,
                    cancel_url=cancel_url,
                    response_url=f"{backend_base}/api/webhooks/koko-notify/",
                )
            else:
                result = MintpayBNPLClient().create_checkout_session(
                    order=order,
                    success_url=return_url,
                    fail_url=cancel_url,
                    customer_ip=_client_ip(request),
                )
        except Exception as exc:
            logger.warning("Payment initiation failed for order %s via %s: %s", order.id, gateway, exc)
            return Response(
                {"detail": "Unable to initialize payment gateway session. Please try again."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(result, status=status.HTTP_200_OK)


class PayHereNotifyWebhookAPIView(APIView):
    """Server-to-server PayHere IPN callback."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        from decimal import Decimal

        payload = request.data.dict() if hasattr(request.data, "dict") else dict(request.data or {})
        ok, reason = PayHereClient().verify_notify_signature(payload)
        if not ok:
            logger.warning("Rejected PayHere IPN: %s", reason)
            return Response({"detail": reason}, status=status.HTTP_403_FORBIDDEN)

        order_id = str(payload.get("order_id") or "").strip()
        status_code = str(payload.get("status_code") or "").strip()
        amount_str = str(payload.get("payhere_amount") or "").strip()
        currency = str(payload.get("payhere_currency") or "LKR").strip().upper()
        payment_id = str(payload.get("payment_id") or "").strip()

        order = Order.objects.filter(id=order_id).first() if order_id.isdigit() else None
        if not order:
            return Response({"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND)

        if status_code == "2":
            summary = compute_order_summary(order)
            try:
                paid_amount = Decimal(amount_str)
            except Exception:
                return Response({"detail": "Invalid payment amount."}, status=status.HTTP_400_BAD_REQUEST)
            if currency != "LKR" or paid_amount < summary["amount"]:
                logger.warning(
                    "Rejected PayHere IPN amount/currency mismatch for order=%s: got %s %s, expected LKR %s",
                    order.id,
                    currency,
                    paid_amount,
                    summary["amount"],
                )
                return Response({"detail": "Payment amount or currency mismatch."}, status=status.HTTP_400_BAD_REQUEST)

            _finalize_paid_order(order, gateway="payhere", amount_str=amount_str, payment_ref=payment_id)
            return Response({"ok": True, "order_id": order.id, "status": "confirmed"}, status=status.HTTP_200_OK)

        if status_code in ("-1", "-2", "-3"):
            logger.info("PayHere non-success status=%s for order=%s", status_code, order.id)
        return Response({"ok": True, "order_id": order.id, "status_code": status_code}, status=status.HTTP_200_OK)


class KokoNotifyWebhookAPIView(APIView):
    """Server-to-server Koko BNPL callback (signature-verified)."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        payload = request.data.dict() if hasattr(request.data, "dict") else dict(request.data or {})
        ok, reason = KokoBNPLClient().verify_notify_signature(payload)
        if not ok:
            logger.warning("Rejected Koko webhook: %s", reason)
            return Response({"detail": reason}, status=status.HTTP_403_FORBIDDEN)

        order_id = str(payload.get("orderId") or payload.get("_orderId") or "").strip()
        tx_status = str(payload.get("status") or "").strip().upper()
        tr_id = str(payload.get("trnId") or "").strip()

        order = Order.objects.filter(id=order_id).first() if order_id.isdigit() else None
        if not order:
            return Response({"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND)

        if tx_status in ("SUCCESS", "COMPLETED", "PAID"):
            _finalize_paid_order(order, gateway="koko", payment_ref=tr_id)
            return Response({"ok": True, "order_id": order.id, "status": "confirmed"}, status=status.HTTP_200_OK)
        return Response({"ok": True, "order_id": order.id, "status": tx_status}, status=status.HTTP_200_OK)


class MintpayNotifyWebhookAPIView(APIView):
    """Server-to-server Mintpay BNPL callback (HMAC-verified)."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        payload = request.data.dict() if hasattr(request.data, "dict") else dict(request.data or {})
        ok, reason = MintpayBNPLClient().verify_notify_callback(payload, headers=dict(request.headers))
        if not ok:
            logger.warning("Rejected Mintpay webhook: %s", reason)
            return Response({"detail": reason}, status=status.HTTP_403_FORBIDDEN)

        order_id = str(payload.get("order_id") or "").strip()
        tx_status = str(payload.get("status") or payload.get("payment_status") or "").strip().upper()
        purchase_id = str(payload.get("purchase_id") or "").strip()

        order = Order.objects.filter(id=order_id).first() if order_id.isdigit() else None
        if not order:
            return Response({"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND)

        if tx_status in ("SUCCESS", "APPROVED", "COMPLETED", "PAID", "1"):
            _finalize_paid_order(order, gateway="mintpay", payment_ref=purchase_id)
            return Response({"ok": True, "order_id": order.id, "status": "confirmed"}, status=status.HTTP_200_OK)
        return Response({"ok": True, "order_id": order.id, "status": tx_status}, status=status.HTTP_200_OK)


class WhatsAppWebhookAPIView(APIView):
    """Meta WhatsApp Cloud API webhook verification (GET) and inbound status/message receiver (POST)."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        mode = request.query_params.get("hub.mode")
        token = request.query_params.get("hub.verify_token")
        challenge = request.query_params.get("hub.challenge") or ""
        expected = get_messaging_credentials()["whatsapp"]["verify_token"]
        if mode == "subscribe" and expected and token == expected:
            return HttpResponse(challenge, content_type="text/plain", status=200)
        return Response({"detail": "Webhook verification failed."}, status=status.HTTP_403_FORBIDDEN)

    def post(self, request):
        logger.info("Received WhatsApp Cloud API webhook payload keys=%s", list((request.data or {}).keys()))
        return Response({"received": True}, status=status.HTTP_200_OK)


class PhoneOTPSendAPIView(APIView):
    """Issue a 6-digit COD/security verification OTP via Sri Lankan SMS or WhatsApp."""

    permission_classes = [IsAuthenticated]
    throttle_classes = []

    def get_throttles(self):
        from authentication.throttles import OtpSendRateThrottle

        return [OtpSendRateThrottle()]

    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        phone = str(data.get("phone") or "").strip()
        purpose = str(data.get("purpose") or "cod_verify").strip()[:32]
        if not phone:
            return Response({"detail": "phone is required."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            result = issue_phone_otp(phone=phone, purpose=purpose)
            return Response(result, status=status.HTTP_200_OK)
        except Exception as exc:
            logger.warning("Phone OTP send failed: %s", exc)
            return Response({"detail": "Unable to send verification code."}, status=status.HTTP_400_BAD_REQUEST)


class PhoneOTPVerifyAPIView(APIView):
    """Verify a 6-digit phone OTP issued for COD or account verification."""

    permission_classes = [IsAuthenticated]
    throttle_classes = []

    def get_throttles(self):
        from authentication.throttles import OtpVerifyRateThrottle

        return [OtpVerifyRateThrottle()]

    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        phone = str(data.get("phone") or "").strip()
        code = str(data.get("code") or "").strip()
        purpose = str(data.get("purpose") or "cod_verify").strip()[:32]
        if verify_phone_otp(phone=phone, code=code, purpose=purpose):
            return Response({"verified": True}, status=status.HTTP_200_OK)
        return Response({"verified": False, "detail": "Invalid or expired OTP code."}, status=status.HTTP_400_BAD_REQUEST)


class AdminWhatsAppSendTestAPIView(APIView):
    permission_classes = [IsAdminOrStaff]

    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        to_phone = str(data.get("to_phone") or "").strip()
        message = str(data.get("message") or "Hello from Logivis Automotive WhatsApp Cloud API!").strip()
        template_name = str(data.get("template_name") or "").strip()
        language_code = str(data.get("language_code") or "en_US").strip() or "en_US"
        if not to_phone:
            return Response({"detail": "to_phone is required."}, status=status.HTTP_400_BAD_REQUEST)
        client = WhatsAppCloudClient()
        if not client.is_configured:
            return Response(
                {
                    "detail": (
                        "WhatsApp Cloud API credentials are not saved yet. "
                        "Enter Phone Number ID and Access Token above, click 'Save Messaging Keys', then retry."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            if template_name:
                res = client.send_template(
                    to_phone,
                    template_name,
                    language_code=language_code,
                    allow_dry_run=False,
                )
            else:
                res = client.send_text(to_phone, message, allow_dry_run=False)
            return Response(res, status=status.HTTP_200_OK)
        except Exception as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)


class AdminWhatsAppRegisterPhoneAPIView(APIView):
    """One-click Meta WhatsApp Cloud API phone registration (POST /{phone_number_id}/register) to resolve #133010."""

    permission_classes = [IsAdminOrStaff]

    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        pin = str(data.get("pin") or "").strip()
        client = WhatsAppCloudClient()
        if not client.is_configured:
            return Response(
                {
                    "detail": (
                        "WhatsApp Cloud API credentials are not saved yet. "
                        "Enter Phone Number ID and Access Token above and click 'Save Messaging Keys' first."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            res = client.register_phone_number(pin)
            return Response(res, status=status.HTTP_200_OK)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)


class AdminWhatsAppTemplatesAPIView(APIView):
    """List existing WABA templates (GET) or 1-click create a production UTILITY template (POST) to avoid #131058."""

    permission_classes = [IsAdminOrStaff]

    def get(self, request):
        client = WhatsAppCloudClient()
        if not client.business_account_id or not client.access_token:
            return Response(
                {
                    "templates": [],
                    "detail": "Save WABA ID and Access Token above to load your WhatsApp templates.",
                },
                status=status.HTTP_200_OK,
            )
        try:
            templates = client.list_templates()
            return Response({"templates": templates}, status=status.HTTP_200_OK)
        except Exception as exc:
            return Response({"detail": str(exc), "templates": []}, status=status.HTTP_502_BAD_GATEWAY)

    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        name = str(data.get("name") or "logivis_order_alert").strip()
        language = str(data.get("language") or "en_US").strip() or "en_US"
        body_text = str(
            data.get("body_text")
            or (
                "Hello from Logivis Automotive! Your WhatsApp notification channel is now active "
                "for order confirmations, dispatch updates, and service reminders."
            )
        ).strip()
        client = WhatsAppCloudClient()
        if not client.business_account_id or not client.access_token:
            return Response(
                {
                    "detail": (
                        "WABA ID and Access Token are required to create a WhatsApp Utility template. "
                        "Enter both above and click 'Save Messaging Keys' first."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            result = client.create_utility_template(name=name, language=language, body_text=body_text)
            return Response(result, status=status.HTTP_200_OK)
        except Exception as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)


class AdminSMSSendTestAPIView(APIView):
    permission_classes = [IsAdminOrStaff]

    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        to_phone = str(data.get("to_phone") or "").strip()
        message = str(data.get("message") or "Logivis Automotive SMS gateway test message.").strip()
        if not to_phone:
            return Response({"detail": "to_phone is required."}, status=status.HTTP_400_BAD_REQUEST)
        client = SriLankaSMSClient()
        if not client.is_configured:
            return Response(
                {
                    "detail": (
                        f"SMS gateway ({client.provider}) credentials are not saved yet. "
                        "Enter your credentials above, click 'Save Messaging Keys', then retry."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            res = client.send_sms(to_phone, message, allow_dry_run=False)
            return Response(res, status=status.HTTP_200_OK)
        except Exception as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)


class MetaCAPIEventRelayAPIView(APIView):
    """Deduplicated server-side Meta Conversions API event endpoint called from storefront."""

    permission_classes = [AllowAny]

    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        event_name = str(data.get("event_name") or "").strip()
        if event_name not in ("PageView", "ViewContent", "AddToCart", "InitiateCheckout", "Purchase", "Lead"):
            return Response({"detail": "Unsupported Meta event_name."}, status=status.HTTP_400_BAD_REQUEST)

        res = send_meta_capi_event(
            event_name=event_name,
            event_id=str(data.get("event_id") or "").strip() or None,
            event_source_url=str(data.get("event_source_url") or ""),
            email=str(data.get("email") or ""),
            phone=str(data.get("phone") or ""),
            client_ip=_client_ip(request),
            user_agent=str(request.META.get("HTTP_USER_AGENT") or ""),
            value=data.get("value"),
            currency=str(data.get("currency") or "LKR"),
            order_id=str(data.get("order_id") or ""),
            content_ids=data.get("content_ids") if isinstance(data.get("content_ids"), list) else None,
        )
        return Response(res, status=status.HTTP_200_OK)


class AdminMetaSocialTestAPIView(APIView):
    permission_classes = [IsAdminOrStaff]

    def post(self, request):
        try:
            res = MetaSocialPublisher().test_connection()
            return Response(res, status=status.HTTP_200_OK)
        except Exception as exc:
            return Response({"ok": False, "detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)


class AdminMetaSocialPublishAPIView(APIView):
    """Publish a Social Marketing campaign directly to Facebook Page and/or Instagram."""

    permission_classes = [IsAdminOrStaff]

    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        target = str(data.get("target") or "facebook").strip().lower()
        message = str(data.get("message") or "").strip()
        image_url = str(data.get("image_url") or "").strip() or None
        link = str(data.get("link") or "").strip() or None
        scheduled_iso = str(data.get("scheduled_for") or "").strip() or None
        campaign_id = str(data.get("campaign_id") or "").strip()

        if not message:
            return Response({"detail": "Post message/caption is required."}, status=status.HTTP_400_BAD_REQUEST)

        publisher = MetaSocialPublisher()
        results = {}
        try:
            if target in ("facebook", "both"):
                results["facebook"] = publisher.publish_facebook_post(
                    message=message,
                    image_url=image_url,
                    link=link,
                    scheduled_iso=scheduled_iso,
                )
            if target in ("instagram", "both"):
                results["instagram"] = publisher.publish_instagram_post(
                    caption=message,
                    image_url=image_url or "",
                )
        except Exception as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)

        if campaign_id:
            try:
                from django.utils import timezone
                from ai_engine.models import SocialCampaign

                campaign = SocialCampaign.objects.filter(id=campaign_id).first()
                if campaign:
                    campaign.status = "SCHEDULED" if scheduled_iso else "PUBLISHED"
                    if not scheduled_iso:
                        campaign.published_at = timezone.now()
                    campaign.save(update_fields=["status", "published_at", "updated_at"])
            except Exception as exc:
                logger.debug("Optional SocialCampaign status sync skipped: %s", exc)

        return Response({"published": True, "results": results}, status=status.HTTP_200_OK)


class AdminSentryTestAPIView(APIView):
    """Send a test event to Sentry to verify backend DSN wiring."""

    permission_classes = [IsAdminOrStaff]

    def post(self, request):
        creds = get_sentry_credentials()
        dsn = creds["dsn_backend"]
        if not dsn:
            return Response(
                {"detail": "Backend Sentry DSN is not configured (set SENTRY_DSN env var or save in Admin)."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            import sentry_sdk

            if not sentry_sdk.is_initialized():
                sentry_sdk.init(dsn=dsn, environment=creds["environment"], send_default_pii=False)
            event_id = sentry_sdk.capture_message(
                f"Logivis Sentry verification test triggered by {request.user.username}",
                level="info",
            )
            sentry_sdk.flush(timeout=3)
            return Response({"ok": True, "event_id": event_id or "sent"}, status=status.HTTP_200_OK)
        except ImportError:
            return Response(
                {"detail": "sentry-sdk is not installed yet; it will activate on next Railway deploy."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except Exception as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)
