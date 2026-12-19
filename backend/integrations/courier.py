import hashlib
import logging
import os
from decimal import Decimal
from typing import Any, Dict

import requests

logger = logging.getLogger(__name__)

MAX_STANDARD_COURIER_WEIGHT_KG = Decimal("20.00")


class CourierClient:
    """
    Bridge for Sri Lankan local courier partners (Domex, PromptXP, PickMe Flash, Pronto LK).
    Uses COURIER_API_URL + COURIER_API_KEY when configured, and falls back to an idempotent
    internal waybill generator so order fulfillment workflows stay testable and non-blocking.
    """

    def __init__(self):
        self.api_url = (os.environ.get("COURIER_API_URL") or "").strip().rstrip("/")
        self.api_key = (os.environ.get("COURIER_API_KEY") or "").strip()
        self.partner_name = (
            os.environ.get("COURIER_PARTNER_NAME") or "Logivis Island-Wide Courier"
        ).strip()

    @property
    def is_live_configured(self) -> bool:
        return bool(self.api_url and self.api_key)

    def estimate_delivery_fee_lkr(self, weight_kg: Decimal, is_cod: bool) -> Decimal:
        weight = max(Decimal("0.50"), Decimal(str(weight_kg or "1.00")))
        base_fee = Decimal("450.00")
        extra_kg = max(Decimal("0.00"), weight - Decimal("1.00"))
        fee = base_fee + (extra_kg * Decimal("120.00"))
        if is_cod:
            fee += Decimal("100.00")
        return fee.quantize(Decimal("0.01"))

    def create_waybill(
        self,
        *,
        reference: str,
        recipient_name: str,
        phone: str,
        address: str,
        weight_kg: Decimal = Decimal("1.50"),
        cod_amount: Decimal = Decimal("0.00"),
    ) -> Dict[str, Any]:
        weight = Decimal(str(weight_kg or "1.50"))
        if weight > MAX_STANDARD_COURIER_WEIGHT_KG:
            raise ValueError(
                f"Parcel weight {weight} kg exceeds standard courier cap ({MAX_STANDARD_COURIER_WEIGHT_KG} kg)."
            )

        cod = Decimal(str(cod_amount or "0.00"))
        fee = self.estimate_delivery_fee_lkr(weight, cod > Decimal("0.00"))

        if self.is_live_configured:
            resp = requests.post(
                f"{self.api_url}/waybills",
                json={
                    "idempotency_key": reference,
                    "reference": reference,
                    "recipient_name": recipient_name,
                    "phone": phone,
                    "address": address,
                    "weight_kg": float(weight),
                    "cod_amount_lkr": float(cod),
                },
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "Idempotency-Key": reference,
                    "Content-Type": "application/json",
                },
                timeout=20,
            )
            resp.raise_for_status()
            payload = resp.json()
            return {
                "tracking_id": payload.get("tracking_id") or payload.get("waybill_no") or reference,
                "waybill_url": payload.get("waybill_url") or payload.get("label_pdf_url") or "",
                "courier_partner": payload.get("partner") or self.partner_name,
                "courier_fee_lkr": Decimal(str(payload.get("fee_lkr") or fee)),
                "live_api": True,
            }

        # Deterministic idempotent tracking ID for internal dispatch / staging
        digest = hashlib.sha256(reference.encode("utf-8")).hexdigest()[:8].upper()
        tracking_id = f"LGV-{digest}"
        logger.info(
            "Courier API not configured; generated internal waybill %s for ref=%s (COD Rs. %s)",
            tracking_id,
            reference,
            cod,
        )
        return {
            "tracking_id": tracking_id,
            "waybill_url": "",
            "courier_partner": self.partner_name,
            "courier_fee_lkr": fee,
            "live_api": False,
        }
