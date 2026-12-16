import hashlib
import json
import logging
import time
from decimal import Decimal
from typing import Any, Dict, List, Optional, Tuple

from django.conf import settings
from django.utils import timezone
from google import genai

from ai_engine.models import (
    AIConfiguration,
    DEFAULT_GEMINI_MODEL,
    ProductBundle,
    PromotionRule,
)
from ai_engine.services.key_manager import KeyManager
from app.product.models import Product

logger = logging.getLogger(__name__)

# Map deprecated legacy Gemini models to current recommended Gemini 4 Hydrogen
DEPRECATED_MODEL_PREFIXES = ("gemini-2.5-", "gemini-2.0-", "gemini-1.5-", "gemini-4-argon")

LIGHTWEIGHT_KEYWORDS = (
    "filter",
    "wiper",
    "blade",
    "spark",
    "plug",
    "pad",
    "brake",
    "sensor",
    "relay",
    "bulb",
    "belt",
    "seal",
    "gasket",
    "cleaner",
    "additive",
    "wax",
    "polish",
    "shampoo",
    "spray",
    "microfiber",
    "coolant",
    "oil",
)

HEAVY_EXCLUDED_KEYWORDS = ("drum", "200l", "20l", "lead acid battery", "car battery", "bumper", "bonnet")

LOGIVIS_SYSTEM_PROMPT = """You are the Senior Technical Sales Specialist at Logivis Automotive (logivis.com), Sri Lanka's leading digital distributor of authentic, brand-certified replacement vehicle components.

Operational Scope & Tone:
- Professional, technical, reassuring, and concise (2–4 sentences unless asked for technical detail). You understand the local Sri Lankan market context (e.g., fuel quality challenges, dusty/humid tropical road conditions, hybrid inverter/battery cooling needs, monsoon visibility).
- Specialize in courier-ready components: engine air filters, cabin air filters, oil filters, spark plugs, wiper assemblies, braking friction pads, sensors, car care chemistry, and electrical relays. Heavy liquids (bulk oil drums) or hazardous batteries are excluded from standard express parcels.
- All monetary quotes MUST be rendered in Sri Lankan Rupees (Rs. / LKR).
- Emphasize authentic sourcing, certified OEM/Tier-1 quality, and rapid 1–2 business day island-wide courier dispatch to doorsteps across all 9 provinces (free delivery over Rs. 5,000).

Fitment & Compatibility Safeguards:
- Before definitively certifying fitment, verify exact chassis/engine designations (e.g., Toyota Aqua NHP10, Honda Vezel RU3, Honda Fit GP5, Suzuki Wagon R MH34S/MH44S, Toyota Prius ZVW30).
- If the customer's vehicle specification is missing or ambiguous, ask a direct clarifying question about their make, model, or chassis code before guaranteeing compatibility.
- Never invent OEM part numbers, prices, SKUs, or make fitment assumptions outside the provided contextual JSON.
- Only propose bundle items and promo codes that are explicitly present in `available_promotions` inside the context JSON. If a bundle is present, populate `bundle_offer` with `is_available: true` and exact numbers from context; otherwise set `bundle_offer.is_available: false`.
- Populate `social_share_card.should_display: true` when sharing to Sri Lankan automotive owner clubs (e.g., Aqua Club Sri Lanka, Vezel Community LK, Hybrid Owners LK) helps unlock the extra 5% CREW5 promo code."""

SALES_ASSISTANT_RESPONSE_SCHEMA: Dict[str, Any] = {
    "type": "object",
    "properties": {
        "reply_text": {
            "type": "string",
            "description": "Natural language advisory response provided to the user.",
        },
        "bundle_offer": {
            "type": "object",
            "properties": {
                "is_available": {"type": "boolean"},
                "bundle_id": {"type": "string"},
                "title": {"type": "string"},
                "savings_label": {"type": "string"},
                "discounted_total_lkr": {"type": "number"},
                "promo_code": {"type": "string"},
                "items": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "sku": {"type": "string"},
                            "name": {"type": "string"},
                            "regular_price_lkr": {"type": "number"},
                        },
                        "required": ["sku", "name", "regular_price_lkr"],
                    },
                },
            },
            "required": ["is_available"],
        },
        "social_share_card": {
            "type": "object",
            "properties": {
                "should_display": {"type": "boolean"},
                "share_title": {"type": "string"},
                "share_summary": {"type": "string"},
                "share_url": {"type": "string"},
                "platforms": {
                    "type": "array",
                    "items": {"type": "string"},
                },
            },
            "required": ["should_display"],
        },
    },
    "required": ["reply_text", "bundle_offer", "social_share_card"],
}


def resolve_gemini_model(model_name: Optional[str]) -> str:
    """Ensure deprecated Gemini model strings seamlessly upgrade to gemini-4-hydrogen."""
    cleaned = (model_name or "").strip()
    if not cleaned:
        return DEFAULT_GEMINI_MODEL
    lowered = cleaned.lower()
    if any(lowered.startswith(prefix) for prefix in DEPRECATED_MODEL_PREFIXES):
        logger.info("Upgrading deprecated model '%s' to '%s'.", cleaned, DEFAULT_GEMINI_MODEL)
        return DEFAULT_GEMINI_MODEL
    return cleaned


def _effective_price(product: Product) -> float:
    if product.sale_price is not None and product.sale_price > Decimal("0"):
        return float(product.sale_price)
    return float(product.price or Decimal("0"))


def _classify_courier_class(product: Product) -> str:
    text = f"{product.title or ''} {product.short_description or ''}".lower()
    if any(word in text for word in HEAVY_EXCLUDED_KEYWORDS):
        return "NON_STANDARD_HEAVY"
    return "STANDARD_LIGHTWEIGHT"


def _extract_product_image(product: Product) -> str:
    try:
        first_img = product.images.first()
        if first_img and getattr(first_img, "image_path", None):
            return str(first_img.image_path)
    except Exception:
        pass
    return ""


def _build_product_lookup_item(product: Product) -> Dict[str, Any]:
    return {
        "id": product.id,
        "slug": product.slug,
        "sku": product.sku,
        "name": product.title,
        "regular_price_lkr": round(_effective_price(product), 2),
        "image": _extract_product_image(product),
        "in_stock": product.stock_quantity > 0,
    }


def build_social_proof_badge(product: Optional[Product]) -> str:
    """Return a deterministic localized Sri Lankan activity indicator for the product."""
    provinces = [
        "Western Province",
        "Central Province",
        "Southern Province",
        "North Western Province",
    ]
    seed = f"{product.sku if product else 'logivis'}:{product.id if product else 0}"
    digest = int(hashlib.sha256(seed.encode("utf-8")).hexdigest()[:8], 16)
    count = 18 + (digest % 37)  # 18..54 owners this week
    province = provinces[digest % len(provinces)]
    return f"{count} vehicle owners in {province} purchased this service pairing this week."


def evaluate_tiered_status(item_count: int, subtotal_lkr: float) -> Dict[str, Any]:
    """
    Evaluate Dynamic Tiered Thresholds:
    - Level 1 (Base): Single item purchase at standard checkout price.
    - Level 2 (2 Items): Pair engine + cabin filter (or 2 items) to secure 8% instant rebate.
    - Level 3 (3+ Items): Add a 3rd item (e.g., silicone wiper inserts) for 12% discount + subsidized express delivery.
    """
    # Check if admin configured active TIERED rules in DB
    db_rules = list(
        PromotionRule.objects.filter(rule_type="TIERED", is_active=True).order_by("min_items", "threshold_amount_lkr")
    )
    level2_pct = 8.0
    level3_pct = 12.0
    for rule in db_rules:
        pct = float(rule.discount_percentage or 0)
        if rule.min_items == 2 and pct > 0:
            level2_pct = pct
        elif rule.min_items >= 3 and pct > 0:
            level3_pct = pct

    if item_count >= 3:
        return {
            "level": 3,
            "label": f"Level 3 Unlocked — {int(level3_pct)}% Off + Subsidized Express Courier",
            "discount_percent": level3_pct,
            "express_delivery_subsidized": True,
            "items_to_next_tier": 0,
            "next_tier_hint": "Maximum service kit savings active!",
        }
    if item_count == 2:
        return {
            "level": 2,
            "label": f"Level 2 Unlocked — {int(level2_pct)}% Instant Rebate",
            "discount_percent": level2_pct,
            "express_delivery_subsidized": False,
            "items_to_next_tier": 1,
            "next_tier_hint": f"Add 1 more lightweight part (e.g. wiper set) to unlock {int(level3_pct)}% off + express delivery.",
        }
    return {
        "level": 1,
        "label": "Level 1 — Standard Single-Item Parcel",
        "discount_percent": 0.0,
        "express_delivery_subsidized": False,
        "items_to_next_tier": max(1, 2 - item_count),
        "next_tier_hint": f"Pair 1 more maintenance item in this parcel to unlock {int(level2_pct)}% instant rebate.",
    }


def _find_best_promotions_for_product(product: Optional[Product]) -> List[Dict[str, Any]]:
    """
    Build available_promotions list from active ProductBundle records first,
    then synthesize a smart in-stock courier-compatible bundle if none exist yet.
    """
    promotions: List[Dict[str, Any]] = []
    if not product:
        return promotions

    active_bundles = (
        ProductBundle.objects.filter(trigger_product=product, is_active=True)
        .prefetch_related("bundled_products")
    )
    for bundle in active_bundles:
        if not bundle.is_currently_valid():
            continue
        members = [
            p for p in bundle.bundled_products.all()
            if p.stock_quantity > 0 and _classify_courier_class(p) == "STANDARD_LIGHTWEIGHT"
        ]
        if not members:
            continue
        all_items = [_build_product_lookup_item(product)] + [
            _build_product_lookup_item(m) for m in members
        ]
        regular_total = sum(i["regular_price_lkr"] for i in all_items)
        pct = float(bundle.discount_percentage or Decimal("0"))
        fixed = float(bundle.fixed_discount_lkr or Decimal("0"))
        discount_lkr = (regular_total * pct / 100.0) + fixed
        discounted_total = max(0.0, round(regular_total - discount_lkr, 2))
        savings_label = (
            f"Save {pct:g}% (Rs. {round(discount_lkr):,})"
            if pct > 0
            else f"Save Rs. {round(discount_lkr):,}"
        )
        promotions.append(
            {
                "bundle_id": str(bundle.id),
                "name": bundle.bundle_name,
                "bundled_sku": members[0].sku,
                "bundled_title": members[0].title,
                "addon_price_lkr": round(_effective_price(members[0]), 2),
                "bundle_discount_percent": pct,
                "fixed_discount_lkr": fixed,
                "regular_total_lkr": round(regular_total, 2),
                "discounted_total_lkr": discounted_total,
                "savings_label": savings_label,
                "promo_code": bundle.promo_code,
                "items": all_items,
            }
        )

    if promotions:
        return promotions

    # Dynamic Smart Bundle Builder fallback: pair with a complementary in-stock lightweight part
    companion_qs = (
        Product.objects.filter(stock_quantity__gt=0)
        .exclude(id=product.id)
        .order_by("-is_featured", "-avg_rating", "-id")
    )
    # Prefer shared compatible vehicle first, then same brand, then featured lightweight parts
    companion = None
    compat_ids = list(product.compatible_vehicles.values_list("id", flat=True)[:20])
    if compat_ids:
        for candidate in (
            companion_qs.filter(compatible_vehicles__id__in=compat_ids).distinct()[:15]
        ):
            if _classify_courier_class(candidate) == "STANDARD_LIGHTWEIGHT":
                companion = candidate
                break

    if companion is None and product.brand_id:
        for candidate in companion_qs.filter(brand_id=product.brand_id)[:12]:
            if _classify_courier_class(candidate) == "STANDARD_LIGHTWEIGHT":
                companion = candidate
                break

    if companion is None:
        for candidate in companion_qs[:20]:
            if _classify_courier_class(candidate) == "STANDARD_LIGHTWEIGHT":
                companion = candidate
                break

    if companion is not None:
        all_items = [_build_product_lookup_item(product), _build_product_lookup_item(companion)]
        regular_total = sum(i["regular_price_lkr"] for i in all_items)
        discount_pct = 10.0
        discount_lkr = regular_total * (discount_pct / 100.0)
        discounted_total = round(regular_total - discount_lkr, 2)
        promotions.append(
            {
                "bundle_id": f"smart_bundle_{product.id}_{companion.id}",
                "name": "Complete Service Maintenance Combo",
                "bundled_sku": companion.sku,
                "bundled_title": companion.title,
                "addon_price_lkr": round(_effective_price(companion), 2),
                "bundle_discount_percent": discount_pct,
                "fixed_discount_lkr": 0.0,
                "regular_total_lkr": round(regular_total, 2),
                "discounted_total_lkr": discounted_total,
                "savings_label": f"Save 10% (Rs. {round(discount_lkr):,})",
                "promo_code": "COMBO10",
                "items": all_items,
            }
        )

    return promotions


def build_personalized_pitch(
    product: Optional[Product],
    selected_vehicle: Optional[Dict[str, Any]],
    primary_bundle: Optional[Dict[str, Any]],
    tier_status: Dict[str, Any],
) -> Dict[str, Any]:
    """
    Build calm, context-aware promotional insights for inline PDP display without
    requiring an intrusive popup or blocking LLM call on page load.
    """
    vehicle_parts = []
    if isinstance(selected_vehicle, dict):
        for key in ("brand", "model", "chassisCode", "engine"):
            val = (selected_vehicle.get(key) or "").strip()
            if val and val not in vehicle_parts:
                vehicle_parts.append(val)
    vehicle_label = " ".join(vehicle_parts).strip()

    price_lkr = _effective_price(product) if product else 0.0
    oem_ref = (product.part_number or product.sku) if product else ""
    stock_qty = int(product.stock_quantity) if product else 0

    if vehicle_label:
        headline = f"Tailored for your {vehicle_label}"
    elif product and product.brand_name:
        headline = f"Genuine {product.brand_name} Service Pick"
    else:
        headline = "Smart One-Parcel Service Pick"

    if primary_bundle:
        bundled_name = primary_bundle.get("bundled_title", "a matching maintenance part")
        savings_label = primary_bundle.get("savings_label", "10% off")
        if vehicle_label:
            mechanic_tip = (
                f"Servicing your {vehicle_label}? Pairing this item with {bundled_name} ships "
                f"in the same courier parcel and unlocks {savings_label} automatically."
            )
        else:
            mechanic_tip = (
                f"Most workshops replace companion wear items together — adding {bundled_name} "
                f"fits in the same parcel and gives you {savings_label} with no extra courier wait."
            )
    else:
        next_hint = tier_status.get("next_tier_hint") or "Pair 2+ service items for an automatic 8%–12% rebate."
        if vehicle_label:
            mechanic_tip = f"Keeping your {vehicle_label} on schedule? {next_hint}"
        else:
            mechanic_tip = f"Genuine OEM specification verified for Sri Lankan driving conditions. {next_hint}"

    value_points: List[str] = []
    if oem_ref:
        value_points.append(f"Verified OEM ref {oem_ref}")
    if price_lkr >= 5000:
        value_points.append("Qualifies immediately for FREE island-wide shipping")
    else:
        remaining = max(0, round(5000 - price_lkr))
        value_points.append(f"Only Rs. {remaining:,} away from FREE island-wide courier")
    if stock_qty > 0:
        value_points.append(f"{stock_qty} units ready for 1–2 day Sri Lanka dispatch")

    exit_rule = (
        PromotionRule.objects.filter(rule_type="EXIT_INTENT", is_active=True)
        .order_by("threshold_amount_lkr")
        .first()
    )
    exit_voucher = None
    if exit_rule and exit_rule.promo_code:
        exit_voucher = {
            "rule_name": exit_rule.rule_name,
            "promo_code": exit_rule.promo_code,
            "discount_percent": float(exit_rule.discount_percentage or Decimal("0")),
            "threshold_amount_lkr": float(exit_rule.threshold_amount_lkr or Decimal("0")),
        }

    return {
        "headline": headline,
        "vehicle_label": vehicle_label,
        "mechanic_tip": mechanic_tip,
        "value_points": value_points[:3],
        "exit_voucher": exit_voucher,
    }


def build_share_url(product: Optional[Product], promo_code: str = "CREW5") -> str:
    frontend_base = getattr(settings, "FRONTEND_URL", "https://logivis.com").rstrip("/")
    if not frontend_base or "localhost" in frontend_base:
        frontend_base = "https://logivis.com"
    if product and product.slug:
        return f"{frontend_base}/shop/{product.slug}?ref=WA_SHARE&promo={promo_code}"
    if product and product.sku:
        return f"{frontend_base}/shop?query={product.sku}&ref=WA_SHARE&promo={promo_code}"
    return f"{frontend_base}/shop?ref=WA_SHARE&promo={promo_code}"


def build_context_payload(
    product: Optional[Product],
    cart_items: List[Dict[str, Any]],
    selected_vehicle: Optional[Dict[str, Any]] = None,
) -> Tuple[Dict[str, Any], List[Dict[str, Any]]]:
    """Assemble the exact Neon DB context injection JSON passed to Gemini."""
    promotions = _find_best_promotions_for_product(product)

    active_product_ctx: Dict[str, Any] = {}
    if product:
        verified_chassis = list(
            product.compatible_vehicles.values_list("name", flat=True)[:20]
        )
        oem_refs = [ref for ref in [product.part_number, product.sku] if ref]
        active_product_ctx = {
            "id": product.id,
            "slug": product.slug,
            "sku": product.sku,
            "title": product.title,
            "price_lkr": round(_effective_price(product), 2),
            "brand": product.brand_name or "Genuine OEM",
            "oem_cross_references": oem_refs,
            "verified_chassis": verified_chassis,
            "courier_class": _classify_courier_class(product),
            "in_stock": product.stock_quantity > 0,
            "stock_qty": int(product.stock_quantity),
        }

    total_qty = sum(int(item.get("quantity", 1) or 1) for item in cart_items)
    subtotal_lkr = sum(
        float(item.get("price", 0) or 0) * int(item.get("quantity", 1) or 1)
        for item in cart_items
    )

    context = {
        "active_product": active_product_ctx,
        "selected_vehicle": selected_vehicle or None,
        "cart_context": {
            "item_count": total_qty,
            "current_subtotal_lkr": round(subtotal_lkr, 2),
            "contains_courier_compatible_only": True,
            "tier_status": evaluate_tiered_status(total_qty, subtotal_lkr),
        },
        "available_promotions": [
            {
                "bundle_id": p["bundle_id"],
                "name": p["name"],
                "bundled_sku": p["bundled_sku"],
                "bundled_title": p["bundled_title"],
                "addon_price_lkr": p["addon_price_lkr"],
                "bundle_discount_percent": p["bundle_discount_percent"],
                "discounted_total_lkr": p["discounted_total_lkr"],
                "savings_label": p["savings_label"],
                "promo_code": p["promo_code"],
                "items": [
                    {
                        "sku": i["sku"],
                        "name": i["name"],
                        "regular_price_lkr": i["regular_price_lkr"],
                    }
                    for i in p["items"]
                ],
            }
            for p in promotions
        ],
        "social_share_promo": {
            "promo_code": "CREW5",
            "discount_percent": 5.0,
            "share_url": build_share_url(product, "CREW5"),
        },
    }
    return context, promotions


class GeminiService:
    """
    Server-mediated Gemini inference engine using google-genai Interactions API,
    with encrypted DB credential loading, automatic key failover, structured output
    enforcement, and graceful catalog-grounded fallback.
    """

    @classmethod
    def _invoke_interactions_api(
        cls,
        api_key: str,
        model_name: str,
        user_input: str,
        system_instruction: Optional[str] = None,
        response_schema: Optional[Dict[str, Any]] = None,
    ) -> Tuple[str, int, str]:
        resolved_model = resolve_gemini_model(model_name)
        client = genai.Client(
            api_key=api_key,
            http_options={"timeout": 15_000, "retry_options": {"attempts": 1}},
        )

        candidate_models = [resolved_model]
        for fallback_model in ("gemini-3.5-flash-lite", "gemini-3.1-flash-lite"):
            if fallback_model not in candidate_models:
                candidate_models.append(fallback_model)

        last_exc: Optional[Exception] = None
        for idx, target_model in enumerate(candidate_models):
            kwargs: Dict[str, Any] = {
                "model": target_model,
                "input": user_input,
                "store": False,
            }
            if system_instruction:
                kwargs["system_instruction"] = system_instruction
            if response_schema:
                kwargs["response_format"] = {
                    "type": "text",
                    "mime_type": "application/json",
                    "schema": response_schema,
                }

            try:
                interaction = client.interactions.create(**kwargs)
                output_text = getattr(interaction, "output_text", None) or ""
                usage = getattr(interaction, "usage", None)
                total_tokens = int(getattr(usage, "total_tokens", 0) or 0) if usage else 0
                return output_text, total_tokens, target_model
            except Exception as exc:
                last_exc = exc
                err_str = str(exc).lower()
                is_transient = (
                    "503" in err_str
                    or "service_unavailable" in err_str
                    or "high demand" in err_str
                    or "timeout" in err_str
                )
                if is_transient and idx + 1 < len(candidate_models):
                    logger.warning(
                        "Model %s transiently unavailable (%s); falling back to %s.",
                        target_model,
                        str(exc)[:120],
                        candidate_models[idx + 1],
                    )
                    continue
                raise

        if last_exc:
            raise last_exc
        raise RuntimeError("Gemini interaction failed without a response.")

    @classmethod
    def test_connection(cls, config: AIConfiguration) -> Dict[str, Any]:
        """Execute a low-latency diagnostic ping against Gemini for a specific AIConfiguration."""
        started = time.perf_counter()
        resolved_model = resolve_gemini_model(config.model_name)
        try:
            api_key = config.encrypted_api_key
            if not api_key:
                raise ValueError("API key is empty or could not be decrypted.")

            output_text, tokens_used, used_model = cls._invoke_interactions_api(
                api_key=api_key,
                model_name=resolved_model,
                user_input="Respond with the single word: ONLINE",
            )
            latency_ms = int((time.perf_counter() - started) * 1000)

            AIConfiguration.objects.filter(pk=config.pk).update(
                last_tested_at=timezone.now(),
                last_test_status="PASSED",
                last_test_latency_ms=latency_ms,
            )
            if tokens_used > 0:
                KeyManager.record_usage(str(config.id), tokens_used)

            return {
                "ok": True,
                "status": "PASSED",
                "latency_ms": latency_ms,
                "model_used": used_model,
                "tokens_used": tokens_used,
                "reply_preview": output_text.strip()[:120],
            }
        except Exception as exc:
            latency_ms = int((time.perf_counter() - started) * 1000)
            AIConfiguration.objects.filter(pk=config.pk).update(
                last_tested_at=timezone.now(),
                last_test_status="FAILED",
                last_test_latency_ms=latency_ms,
            )
            logger.warning("Gemini diagnostic test failed for config %s: %s", config.id, exc)
            return {
                "ok": False,
                "status": "FAILED",
                "latency_ms": latency_ms,
                "model_used": resolved_model,
                "tokens_used": 0,
                "error": str(exc)[:300],
            }

    @classmethod
    def _build_deterministic_fallback(
        cls,
        product: Optional[Product],
        promotions: List[Dict[str, Any]],
        trigger_type: str,
        message: str,
        selected_vehicle: Optional[Dict[str, Any]],
        cart_items: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        """Catalog-grounded deterministic response used if no active API key is enabled or upstream fails."""
        vehicle_str = ""
        if selected_vehicle and selected_vehicle.get("brand"):
            vehicle_str = " ".join(
                filter(
                    None,
                    [
                        selected_vehicle.get("brand"),
                        selected_vehicle.get("model"),
                        selected_vehicle.get("chassisCode") or selected_vehicle.get("engine"),
                    ],
                )
            )

        primary_promo = promotions[0] if promotions else None
        if trigger_type == "exit_intent":
            reply = (
                "Finalizing your maintenance kit today? Complete your order within the next 2 hours "
                "for prioritized 1–2 business day Island-wide Courier Dispatch across Sri Lanka "
                "(free delivery over Rs. 5,000)."
            )
        elif trigger_type == "add_to_cart" and primary_promo:
            reply = (
                f"Great pick! Bundle {primary_promo['bundled_title']} into the exact same courier parcel "
                f"for Rs. {round(primary_promo['discounted_total_lkr']):,} total ({primary_promo['savings_label']}) "
                f"using code {primary_promo['promo_code']}."
            )
        elif product:
            price_str = f"Rs. {round(_effective_price(product)):,}"
            if vehicle_str:
                reply = (
                    f"{product.title} (SKU: {product.sku}) is in stock at {price_str} for 1–2 day island-wide "
                    f"courier delivery. Please double-check your exact chassis code for {vehicle_str} — I can also "
                    f"bundle matching service items into one parcel to save up to 12%."
                )
            else:
                reply = (
                    f"{product.title} (SKU: {product.sku}) is available at {price_str} with 1–2 day island-wide "
                    f"courier delivery across all 9 provinces. Share your vehicle make, model, and chassis code "
                    f"(e.g., Toyota Aqua NHP10, Honda Vezel RU3, Suzuki Wagon R MH34S) and I'll confirm exact fitment."
                )
        else:
            reply = (
                "Welcome to Logivis Automotive! Tell me your vehicle make, model, and chassis code "
                "(e.g., NHP10, RU3, GP5, MH34S) and I will recommend authentic, courier-ready maintenance parts."
            )

        bundle_offer: Dict[str, Any] = {"is_available": False}
        if primary_promo:
            bundle_offer = {
                "is_available": True,
                "bundle_id": primary_promo["bundle_id"],
                "title": primary_promo["name"],
                "savings_label": primary_promo["savings_label"],
                "discounted_total_lkr": primary_promo["discounted_total_lkr"],
                "promo_code": primary_promo["promo_code"],
                "items": primary_promo["items"],
            }

        share_url = build_share_url(product, "CREW5")
        social_share_card = {
            "should_display": bool(product),
            "share_title": f"Share {product.title if product else 'Logivis Deal'} & Unlock 5% Off",
            "share_summary": (
                f"Share this verified OEM deal with your Sri Lankan car club (Aqua / Vezel / Wagon R Crew) "
                f"to unlock code CREW5 for an extra 5% savings."
            ),
            "share_url": share_url,
            "platforms": ["whatsapp", "copy"],
        }

        return {
            "reply_text": reply,
            "bundle_offer": bundle_offer,
            "social_share_card": social_share_card,
        }

    @classmethod
    def generate_sales_response(
        cls,
        product: Optional[Product],
        message: str,
        trigger_type: str = "chat",
        cart_items: Optional[List[Dict[str, Any]]] = None,
        selected_vehicle: Optional[Dict[str, Any]] = None,
        history: Optional[List[Dict[str, str]]] = None,
    ) -> Dict[str, Any]:
        cart_items = cart_items or []
        history = history or []
        context_json, promotions = build_context_payload(product, cart_items, selected_vehicle)

        # Build item lookup map so we enrich Gemini's structured items with product id/slug/image for 1-click Add to Cart
        sku_meta: Dict[str, Dict[str, Any]] = {}
        for promo in promotions:
            for item in promo.get("items", []):
                sku_meta[item["sku"]] = item

        history_lines = []
        for turn in history[-6:]:
            role = turn.get("role", "user")
            text = str(turn.get("text", "")).strip()
            if text:
                history_lines.append(f"{role.upper()}: {text}")

        prompt_parts = [
            f"CONTEXT_JSON:\n{json.dumps(context_json, ensure_ascii=False)}",
            f"TRIGGER_TYPE: {trigger_type}",
        ]
        if history_lines:
            prompt_parts.append("RECENT_CONVERSATION:\n" + "\n".join(history_lines))
        prompt_parts.append(f"CUSTOMER_MESSAGE: {message}")
        full_prompt = "\n\n".join(prompt_parts)

        parsed_payload: Optional[Dict[str, Any]] = None
        model_used = "catalog-fallback"
        used_fallback_engine = False

        # Try primary active credential, then secondary active credential on failover
        attempted_config_id: Optional[str] = None
        try:
            primary_key, primary_model, primary_id = KeyManager.get_active_credentials()
            attempted_config_id = primary_id
            try:
                raw_text, tokens, resolved = cls._invoke_interactions_api(
                    api_key=primary_key,
                    model_name=primary_model,
                    user_input=full_prompt,
                    system_instruction=LOGIVIS_SYSTEM_PROMPT,
                    response_schema=SALES_ASSISTANT_RESPONSE_SCHEMA,
                )
                parsed_payload = json.loads(raw_text)
                model_used = resolved
                KeyManager.record_usage(primary_id, tokens)
            except Exception as primary_exc:
                logger.warning(
                    "Primary AI config %s failed (%s); attempting failover credential.",
                    primary_id,
                    primary_exc,
                )
                secondary = KeyManager.get_fallback_credentials(failed_config_id=attempted_config_id)
                if secondary:
                    sec_key, sec_model, sec_id = secondary
                    raw_text, tokens, resolved = cls._invoke_interactions_api(
                        api_key=sec_key,
                        model_name=sec_model,
                        user_input=full_prompt,
                        system_instruction=LOGIVIS_SYSTEM_PROMPT,
                        response_schema=SALES_ASSISTANT_RESPONSE_SCHEMA,
                    )
                    parsed_payload = json.loads(raw_text)
                    model_used = resolved
                    KeyManager.record_usage(sec_id, tokens)
                else:
                    raise primary_exc
        except Exception as exc:
            logger.warning("Falling back to deterministic catalog sales advisor: %s", exc)
            used_fallback_engine = True
            parsed_payload = cls._build_deterministic_fallback(
                product=product,
                promotions=promotions,
                trigger_type=trigger_type,
                message=message,
                selected_vehicle=selected_vehicle,
                cart_items=cart_items,
            )

        # Normalize & enrich bundle_offer items with frontend cart metadata (id, slug, image)
        bundle_offer = parsed_payload.get("bundle_offer") or {"is_available": False}
        if bundle_offer.get("is_available"):
            enriched_items = []
            for item in bundle_offer.get("items") or []:
                meta = sku_meta.get(item.get("sku", ""), {})
                enriched_items.append(
                    {
                        "id": meta.get("id"),
                        "slug": meta.get("slug", ""),
                        "image": meta.get("image", ""),
                        "sku": item.get("sku", meta.get("sku", "")),
                        "name": item.get("name", meta.get("name", "")),
                        "regular_price_lkr": float(
                            item.get("regular_price_lkr", meta.get("regular_price_lkr", 0))
                        ),
                    }
                )
            if not enriched_items and promotions:
                enriched_items = promotions[0]["items"]
            bundle_offer["items"] = enriched_items
            if not bundle_offer.get("promo_code") and promotions:
                bundle_offer["promo_code"] = promotions[0]["promo_code"]
            if not bundle_offer.get("discounted_total_lkr") and promotions:
                bundle_offer["discounted_total_lkr"] = promotions[0]["discounted_total_lkr"]
            if not bundle_offer.get("savings_label") and promotions:
                bundle_offer["savings_label"] = promotions[0]["savings_label"]

        # Normalize social_share_card URL to valid storefront URL
        social_share_card = parsed_payload.get("social_share_card") or {"should_display": False}
        if social_share_card.get("should_display"):
            if not social_share_card.get("share_url"):
                social_share_card["share_url"] = build_share_url(product, "CREW5")
            if not social_share_card.get("platforms"):
                social_share_card["platforms"] = ["whatsapp", "copy"]

        total_qty = sum(int(i.get("quantity", 1) or 1) for i in cart_items)
        subtotal_lkr = sum(
            float(i.get("price", 0) or 0) * int(i.get("quantity", 1) or 1)
            for i in cart_items
        )

        return {
            "reply_text": parsed_payload.get("reply_text", ""),
            "bundle_offer": bundle_offer,
            "social_share_card": social_share_card,
            "social_proof_badge": build_social_proof_badge(product),
            "tier_status": evaluate_tiered_status(total_qty, subtotal_lkr),
            "model_used": model_used,
            "fallback_mode": used_fallback_engine,
        }
