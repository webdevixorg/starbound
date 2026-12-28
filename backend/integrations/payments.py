import base64
import hashlib
import hmac
import logging
from decimal import Decimal
from typing import Any, Dict, Optional, Tuple

import requests

from accounting.services.credentials_service import get_payment_credentials

logger = logging.getLogger(__name__)


def _md5_upper(text: str) -> str:
    return hashlib.md5(text.encode("utf-8")).hexdigest().upper()


def compute_order_summary(order) -> Dict[str, Any]:
    """Extract customer info, item summary, and total LKR amount from an Order instance."""
    from app.product.models import Product

    billing = order.billing_data if isinstance(order.billing_data, dict) else {}
    items = order.order_data if isinstance(order.order_data, list) else []

    total = Decimal("0.00")
    titles = []
    for item in items:
        if not isinstance(item, dict):
            continue
        qty = max(1, int(item.get("quantity") or 1))
        pid = item.get("id") or item.get("product_id")
        unit_price = None
        title = str(item.get("title") or item.get("name") or "").strip()
        if item.get("price") is not None:
            try:
                unit_price = Decimal(str(item["price"]))
            except Exception:
                unit_price = None
        if pid and (unit_price is None or not title):
            prod = Product.objects.filter(id=pid).first()
            if prod:
                if not title:
                    title = prod.title
                if unit_price is None:
                    raw_p = getattr(prod, "sale_price", None) or getattr(prod, "price", None) or "0"
                    unit_price = Decimal(str(raw_p))
        if unit_price is not None:
            total += unit_price * qty
        if title:
            titles.append(f"{title} x{qty}")

    # Apply authoritative server-side discount snapshot (or evaluate coupon_code)
    stored_pricing = billing.get("_pricing") if isinstance(billing.get("_pricing"), dict) else None
    if stored_pricing is not None and stored_pricing.get("total") is not None:
        try:
            total = Decimal(str(stored_pricing["total"]))
        except Exception:
            pass
    elif total > Decimal("0.00") and getattr(order, "coupon_code", None):
        try:
            from orders.pricing import evaluate_order_pricing

            pricing = evaluate_order_pricing(
                cart_items=items,
                promo_code=str(order.coupon_code or ""),
                subtotal_override=float(total),
            )
            total = Decimal(str(pricing["total_lkr"]))
        except Exception:
            pass

    # Fallback if billing_data carries an explicit total
    if total <= Decimal("0.00"):
        for key in ("total", "total_amount", "grand_total", "amount"):
            if billing.get(key) is not None:
                try:
                    total = Decimal(str(billing[key]))
                    break
                except Exception:
                    pass

    first_name = str(billing.get("firstName") or billing.get("first_name") or "Customer").strip()
    last_name = str(billing.get("lastName") or billing.get("last_name") or "").strip()
    email = str(billing.get("email") or getattr(order.user, "email", "") or "customer@logivis.com").strip()
    phone = str(billing.get("phone") or billing.get("phoneNumber") or "0770000000").strip()
    address = str(
        billing.get("streetAddress")
        or billing.get("address")
        or billing.get("addressLine1")
        or "Colombo"
    ).strip()
    city = str(billing.get("city") or billing.get("district") or "Colombo").strip()

    return {
        "order_ref": f"LGV-{order.id}",
        "amount": total.quantize(Decimal("0.01")),
        "amount_str": f"{total.quantize(Decimal('0.01')):.2f}",
        "currency": "LKR",
        "items_description": (", ".join(titles) or f"Logivis Order #{order.id}")[:250],
        "first_name": first_name,
        "last_name": last_name or "Logivis",
        "email": email,
        "phone": phone,
        "address": address,
        "city": city,
        "country": "Sri Lanka",
    }


class PayHereClient:
    """
    PayHere Sri Lanka Checkout API v2 client (Visa, Mastercard, LankaQR, Frimi, Genie, eZ Cash).
    Implements official MD5 checkout hash generation and server-side IPN signature verification.
    """

    SANDBOX_URL = "https://sandbox.payhere.lk/pay/checkout"
    LIVE_URL = "https://www.payhere.lk/pay/checkout"

    def __init__(self):
        creds = get_payment_credentials()["payhere"]
        self.merchant_id = creds["merchant_id"]
        self.merchant_secret = creds["merchant_secret"]
        self.sandbox = bool(creds["sandbox"])

    @property
    def is_configured(self) -> bool:
        return bool(self.merchant_id and self.merchant_secret)

    @property
    def checkout_url(self) -> str:
        return self.SANDBOX_URL if self.sandbox else self.LIVE_URL

    def generate_checkout_hash(self, order_id: str, amount_str: str, currency: str = "LKR") -> str:
        secret_hash = _md5_upper(self.merchant_secret)
        return _md5_upper(f"{self.merchant_id}{order_id}{amount_str}{currency}{secret_hash}")

    def build_checkout_payload(
        self,
        *,
        order,
        return_url: str,
        cancel_url: str,
        notify_url: str,
    ) -> Dict[str, Any]:
        if not self.is_configured:
            raise RuntimeError(
                "PayHere credentials are not configured. Add Merchant ID & Secret in Admin → Integrations & Keys."
            )

        summary = compute_order_summary(order)
        order_id = str(order.id)
        amount_str = summary["amount_str"]
        currency = summary["currency"]
        checkout_hash = self.generate_checkout_hash(order_id, amount_str, currency)

        return {
            "gateway": "payhere",
            "mode": "form_post",
            "sandbox": self.sandbox,
            "action_url": self.checkout_url,
            "fields": {
                "merchant_id": self.merchant_id,
                "return_url": return_url,
                "cancel_url": cancel_url,
                "notify_url": notify_url,
                "order_id": order_id,
                "items": summary["items_description"],
                "currency": currency,
                "amount": amount_str,
                "first_name": summary["first_name"],
                "last_name": summary["last_name"],
                "email": summary["email"],
                "phone": summary["phone"],
                "address": summary["address"],
                "city": summary["city"],
                "country": summary["country"],
                "hash": checkout_hash,
            },
        }

    def verify_notify_signature(self, payload: Dict[str, Any]) -> Tuple[bool, str]:
        if not self.is_configured:
            return False, "PayHere merchant secret is not configured."

        merchant_id = str(payload.get("merchant_id") or "").strip()
        order_id = str(payload.get("order_id") or "").strip()
        payhere_amount = str(payload.get("payhere_amount") or "").strip()
        payhere_currency = str(payload.get("payhere_currency") or "LKR").strip()
        status_code = str(payload.get("status_code") or "").strip()
        md5sig = str(payload.get("md5sig") or "").strip().upper()

        if not (merchant_id and order_id and payhere_amount and status_code and md5sig):
            return False, "Missing required PayHere IPN fields."
        if merchant_id != self.merchant_id:
            return False, "PayHere merchant_id mismatch."

        secret_hash = _md5_upper(self.merchant_secret)
        expected = _md5_upper(
            f"{merchant_id}{order_id}{payhere_amount}{payhere_currency}{status_code}{secret_hash}"
        )
        if not hmac.compare_digest(md5sig, expected):
            return False, "Invalid PayHere md5sig signature."
        return True, "OK"


class KokoBNPLClient:
    """
    Koko Sri Lanka 3-Installment BNPL Checkout Client.
    Signs orderCreate payloads using RSA-SHA256 (when PEM private key is stored) or HMAC-SHA256.
    """

    SANDBOX_URL = "https://qaapi.paykoko.com/api/merchants/orderCreate"
    LIVE_URL = "https://prodapi.paykoko.com/api/merchants/orderCreate"

    def __init__(self):
        creds = get_payment_credentials()["koko"]
        self.merchant_id = creds["merchant_id"]
        self.api_key = creds["api_key"]
        self.private_key = creds["private_key"]
        self.sandbox = bool(creds["sandbox"])

    @property
    def is_configured(self) -> bool:
        return bool(self.merchant_id and (self.api_key or self.private_key))

    @property
    def checkout_url(self) -> str:
        return self.SANDBOX_URL if self.sandbox else self.LIVE_URL

    def _sign_data_string(self, data_string: str) -> str:
        if self.private_key and "BEGIN" in self.private_key:
            from cryptography.hazmat.primitives import hashes, serialization
            from cryptography.hazmat.primitives.asymmetric import padding

            key = serialization.load_pem_private_key(
                self.private_key.encode("utf-8"), password=None
            )
            sig = key.sign(data_string.encode("utf-8"), padding.PKCS1v15(), hashes.SHA256())
            return base64.b64encode(sig).decode("utf-8")

        secret = (self.api_key or self.private_key).encode("utf-8")
        digest = hmac.new(secret, data_string.encode("utf-8"), hashlib.sha256).digest()
        return base64.b64encode(digest).decode("utf-8")

    def build_checkout_payload(
        self,
        *,
        order,
        return_url: str,
        cancel_url: str,
        response_url: str,
    ) -> Dict[str, Any]:
        if not self.is_configured:
            raise RuntimeError(
                "Koko BNPL credentials are not configured. Add Merchant ID & API/Private Key in Admin → Integrations & Keys."
            )

        summary = compute_order_summary(order)
        order_id = str(order.id)
        reference = f"{self.merchant_id}{order_id}"
        data_string = (
            f"{self.merchant_id}{summary['amount_str']}{summary['currency']}"
            f"custom1.0.0{order_id}{reference}{summary['first_name']}{summary['last_name']}"
            f"{summary['email']}{summary['items_description']}{self.api_key}"
            f"{response_url}{return_url}{cancel_url}"
        )
        signature = self._sign_data_string(data_string)

        return {
            "gateway": "koko",
            "mode": "form_post",
            "sandbox": self.sandbox,
            "action_url": self.checkout_url,
            "fields": {
                "_mId": self.merchant_id,
                "api_key": self.api_key,
                "_returnUrl": return_url,
                "_cancelUrl": cancel_url,
                "_responseUrl": response_url,
                "_amount": summary["amount_str"],
                "_currency": summary["currency"],
                "_reference": reference,
                "_orderId": order_id,
                "_pluginName": "custom",
                "_pluginVersion": "1.0.0",
                "_description": summary["items_description"],
                "_firstName": summary["first_name"],
                "_lastName": summary["last_name"],
                "_email": summary["email"],
                "dataString": data_string,
                "signature": signature,
            },
        }

    def verify_notify_signature(self, payload: Dict[str, Any]) -> Tuple[bool, str]:
        """Verify Koko server-to-server callback signature (fails closed if unconfigured or invalid)."""
        if not self.is_configured:
            return False, "Koko BNPL credentials are not configured."

        order_id = str(payload.get("orderId") or payload.get("_orderId") or "").strip()
        trn_id = str(payload.get("trnId") or "").strip()
        tx_status = str(payload.get("status") or "").strip()
        provided_sig = str(payload.get("signature") or "").strip()

        if not (order_id and trn_id and tx_status and provided_sig):
            return False, "Missing required Koko callback signature fields."

        data_string = f"{order_id}{trn_id}{tx_status}"

        # Verify against PEM public key if configured, otherwise HMAC-SHA256 with api_key/private_key
        if self.private_key and "BEGIN PUBLIC KEY" in self.private_key:
            try:
                from cryptography.hazmat.primitives import hashes, serialization
                from cryptography.hazmat.primitives.asymmetric import padding

                pub_key = serialization.load_pem_public_key(self.private_key.encode("utf-8"))
                pub_key.verify(
                    base64.b64decode(provided_sig),
                    data_string.encode("utf-8"),
                    padding.PKCS1v15(),
                    hashes.SHA256(),
                )
                return True, "OK"
            except Exception:
                return False, "Invalid Koko RSA callback signature."

        secret = (self.api_key or self.private_key).encode("utf-8")
        expected_b64 = base64.b64encode(
            hmac.new(secret, data_string.encode("utf-8"), hashlib.sha256).digest()
        ).decode("utf-8")
        expected_hex = hmac.new(secret, data_string.encode("utf-8"), hashlib.sha256).hexdigest()

        if hmac.compare_digest(provided_sig, expected_b64) or hmac.compare_digest(
            provided_sig.lower(), expected_hex.lower()
        ):
            return True, "OK"
        return False, "Invalid Koko callback signature."


class MintpayBNPLClient:
    """
    Mintpay Sri Lanka 3-Installment BNPL Checkout Client.
    Calls Mintpay Purchase API to retrieve a purchase_id & hosted checkout redirect URL.
    """

    SANDBOX_API_URL = "https://dev.mintpay.lk/user-order/api/"
    LIVE_API_URL = "https://app.mintpay.lk/user-order/api/"
    SANDBOX_PAY_URL = "https://dev.mintpay.lk/user-order/login/"
    LIVE_PAY_URL = "https://app.mintpay.lk/user-order/login/"

    def __init__(self):
        creds = get_payment_credentials()["mintpay"]
        self.merchant_id = creds["merchant_id"]
        self.secret_key = creds["secret_key"]
        self.sandbox = bool(creds["sandbox"])

    @property
    def is_configured(self) -> bool:
        return bool(self.merchant_id and self.secret_key)

    def create_checkout_session(
        self,
        *,
        order,
        success_url: str,
        fail_url: str,
        customer_ip: str = "127.0.0.1",
    ) -> Dict[str, Any]:
        if not self.is_configured:
            raise RuntimeError(
                "Mintpay BNPL credentials are not configured. Add Merchant ID & Secret Key in Admin → Integrations & Keys."
            )

        summary = compute_order_summary(order)
        api_url = self.SANDBOX_API_URL if self.sandbox else self.LIVE_API_URL
        pay_url = self.SANDBOX_PAY_URL if self.sandbox else self.LIVE_PAY_URL

        payload = {
            "merchant_id": self.merchant_id,
            "order_id": str(order.id),
            "total_price": summary["amount_str"],
            "discount": "0.00",
            "customer_id": str(order.user_id),
            "customer_email": summary["email"],
            "customer_telephone": summary["phone"],
            "ip": customer_ip,
            "x_forwarded_for": customer_ip,
            "delivery_street": summary["address"],
            "delivery_region": summary["city"],
            "delivery_postcode": "00100",
            "cart_created_date": order.created_at.strftime("%Y-%m-%d %H:%M:%S")
            if getattr(order, "created_at", None)
            else "",
            "cart_updated_date": order.created_at.strftime("%Y-%m-%d %H:%M:%S")
            if getattr(order, "created_at", None)
            else "",
            "success_url": success_url,
            "fail_url": fail_url,
            "products": [
                {
                    "name": summary["items_description"],
                    "product_id": str(order.id),
                    "sku": summary["order_ref"],
                    "quantity": 1,
                    "unit_price": summary["amount_str"],
                    "created_date": "",
                    "updated_date": "",
                    "discount": "0.00",
                }
            ],
        }

        resp = requests.post(
            api_url,
            json=payload,
            headers={
                "Authorization": f"Token {self.secret_key}",
                "Content-Type": "application/json",
            },
            timeout=20,
        )
        if not resp.ok:
            raise RuntimeError(f"Mintpay API error HTTP {resp.status_code}")

        body = resp.json() if resp.content else {}
        purchase_id = str(body.get("data") or body.get("purchase_id") or "").strip()
        if not purchase_id:
            raise RuntimeError("Mintpay did not return a purchase_id.")

        return {
            "gateway": "mintpay",
            "mode": "form_post",
            "sandbox": self.sandbox,
            "action_url": pay_url,
            "fields": {
                "purchase_id": purchase_id,
            },
        }

    def verify_notify_callback(
        self,
        payload: Dict[str, Any],
        headers: Optional[Dict[str, str]] = None,
    ) -> Tuple[bool, str]:
        """Verify Mintpay server-to-server callback via HMAC-SHA256 signature (fails closed)."""
        if not self.is_configured:
            return False, "Mintpay credentials are not configured."

        hdrs = headers or {}
        provided_sig = str(
            hdrs.get("X-Mintpay-Signature")
            or hdrs.get("x-mintpay-signature")
            or payload.get("signature")
            or payload.get("hash")
            or ""
        ).strip()
        order_id = str(payload.get("order_id") or "").strip()
        purchase_id = str(payload.get("purchase_id") or "").strip()
        tx_status = str(payload.get("status") or payload.get("payment_status") or "").strip()

        if not (order_id and purchase_id and provided_sig):
            return False, "Missing required Mintpay callback signature fields."

        canonical = f"{self.merchant_id}{order_id}{purchase_id}{tx_status}"
        expected_hex = hmac.new(
            self.secret_key.encode("utf-8"),
            canonical.encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()
        expected_b64 = base64.b64encode(
            hmac.new(
                self.secret_key.encode("utf-8"),
                canonical.encode("utf-8"),
                hashlib.sha256,
            ).digest()
        ).decode("utf-8")

        if hmac.compare_digest(provided_sig.lower(), expected_hex.lower()) or hmac.compare_digest(
            provided_sig, expected_b64
        ):
            return True, "OK"
        return False, "Invalid Mintpay callback signature."
