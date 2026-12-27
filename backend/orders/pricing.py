from decimal import Decimal
from typing import Any, Dict, List, Optional

from ai_engine.models import ProductBundle, PromotionRule
from ai_engine.services.gemini_service import evaluate_tiered_status


def _to_float(value: Any, default: float = 0.0) -> float:
    try:
        if value is None or value == "":
            return default
        return float(value)
    except (TypeError, ValueError):
        return default


def _to_int(value: Any, default: int = 1) -> int:
    try:
        return max(1, int(value))
    except (TypeError, ValueError):
        return default


def resolve_items_subtotal(
    cart_items: List[Dict[str, Any]],
    subtotal_override: Optional[float] = None,
) -> Dict[str, Any]:
    """
    Compute total quantity and LKR subtotal from cart items using authoritative
    Product prices in the database whenever product IDs exist.
    """
    from app.product.models import Product

    normalized_items = [item for item in (cart_items or []) if isinstance(item, dict)]
    pids = []
    for item in normalized_items:
        raw_id = item.get("id") or item.get("product_id")
        try:
            if raw_id is not None and str(raw_id).strip() != "":
                pids.append(int(raw_id))
        except (TypeError, ValueError):
            continue

    products_map: Dict[int, Product] = {}
    if pids:
        for prod in Product.objects.filter(id__in=pids).only("id", "price", "title"):
            products_map[prod.id] = prod

    total_qty = 0
    computed_subtotal = 0.0
    matched_any_db_product = False

    for item in normalized_items:
        qty = _to_int(item.get("quantity"), 1)
        total_qty += qty

        raw_id = item.get("id") or item.get("product_id")
        pid = None
        try:
            if raw_id is not None and str(raw_id).strip() != "":
                pid = int(raw_id)
        except (TypeError, ValueError):
            pid = None

        prod = products_map.get(pid) if pid is not None else None
        if prod is not None and prod.price is not None:
            unit_price = _to_float(prod.price, 0.0)
            matched_any_db_product = True
        else:
            unit_price = _to_float(item.get("price"), 0.0)

        computed_subtotal += unit_price * qty

    # Use DB-authoritative subtotal whenever real products were resolved;
    # fall back to explicit subtotal_override only when no DB products were matched.
    if matched_any_db_product:
        subtotal = round(computed_subtotal, 2)
    elif subtotal_override is not None:
        subtotal = round(max(0.0, _to_float(subtotal_override, 0.0)), 2)
    else:
        subtotal = round(computed_subtotal, 2)

    return {
        "total_qty": total_qty,
        "subtotal_lkr": subtotal,
    }


def evaluate_order_pricing(
    cart_items: List[Dict[str, Any]],
    promo_code: str = "",
    subtotal_override: Optional[float] = None,
) -> Dict[str, Any]:
    """
    Single authoritative backend evaluator for promo codes (ProductBundle,
    PromotionRule, and built-in default rules like COMBO10 / CREW5 / EXPRESS5)
    plus automatic tiered cart rebates.
    """
    code = (promo_code or "").strip().upper()
    resolved = resolve_items_subtotal(cart_items, subtotal_override=subtotal_override)
    total_qty = resolved["total_qty"]
    subtotal = resolved["subtotal_lkr"]

    tier = evaluate_tiered_status(total_qty, subtotal)
    tier_discount_lkr = round(subtotal * (tier["discount_percent"] / 100.0), 2)

    promo_valid = False
    promo_discount_lkr = 0.0
    promo_label = ""
    promo_percent = 0.0
    message = ""

    if code:
        # 1. Check ProductBundle records (including inactive check so admin deactivation is honored)
        bundle = ProductBundle.objects.filter(promo_code__iexact=code).first()
        if bundle is not None:
            if bundle.is_currently_valid():
                pct = float(bundle.discount_percentage or Decimal("0"))
                fixed = float(bundle.fixed_discount_lkr or Decimal("0"))
                promo_discount_lkr = round((subtotal * pct / 100.0) + fixed, 2)
                promo_percent = pct
                promo_valid = True
                promo_label = f"{bundle.bundle_name} ({code})"
                message = f"Bundle code {code} applied!"
            else:
                message = f"Promo code '{code}' is inactive or expired."
        else:
            # 2. Check PromotionRule records in DB
            rule = PromotionRule.objects.filter(promo_code__iexact=code).first()
            if rule is not None:
                min_items = int(rule.min_items or 0)
                min_amount = float(rule.threshold_amount_lkr or Decimal("0"))
                if not rule.is_active:
                    message = f"Promo code '{code}' is currently inactive."
                elif total_qty < min_items:
                    message = f"Add at least {min_items} items to your cart to activate {code}."
                elif subtotal < min_amount:
                    message = f"Minimum order of Rs. {min_amount:,.0f} required to activate {code}."
                else:
                    pct = float(rule.discount_percentage or Decimal("0"))
                    fixed = float(rule.discount_value_lkr or Decimal("0"))
                    promo_discount_lkr = round((subtotal * pct / 100.0) + fixed, 2)
                    promo_percent = pct
                    promo_valid = True
                    promo_label = f"{rule.rule_name} ({code})"
                    message = (
                        f"{int(pct) if pct.is_integer() else pct}% {rule.rule_name} discount applied!"
                        if pct > 0
                        else f"Promo code {code} applied!"
                    )
            # 3. Default built-in storefront promo codes when no DB override exists
            elif code == "COMBO10" and total_qty >= 2:
                promo_percent = 10.0
                promo_discount_lkr = round(subtotal * 0.10, 2)
                promo_valid = True
                promo_label = "Smart Service Combo (COMBO10 — 10% Off)"
                message = "10% Smart Bundle discount applied!"
            elif code == "COMBO10" and total_qty < 2:
                message = "Add at least 2 items to your cart to activate COMBO10."
            elif code == "CREW5":
                promo_percent = 5.0
                promo_discount_lkr = round(subtotal * 0.05, 2)
                promo_valid = True
                promo_label = "Car Club Share Unlock (CREW5 — 5% Off)"
                message = "5% Social Share discount (CREW5) applied!"
            elif code == "EXPRESS5":
                promo_percent = 5.0
                promo_discount_lkr = round(subtotal * 0.05, 2)
                promo_valid = True
                promo_label = "Priority Dispatch Voucher (EXPRESS5 — 5% Off)"
                message = "5% Priority Dispatch voucher applied!"
            else:
                message = f"Promo code '{code}' is invalid or inactive."

    # Choose the highest customer-favorable discount (or stack CREW5 + tiered up to 15% cap)
    if promo_valid and code == "CREW5" and tier_discount_lkr > 0:
        combined_pct = min(15.0, tier["discount_percent"] + promo_percent)
        final_discount_lkr = round(subtotal * (combined_pct / 100.0), 2)
        applied_label = f"{tier['label']} + {promo_label}"
    elif promo_valid and promo_discount_lkr >= tier_discount_lkr:
        final_discount_lkr = promo_discount_lkr
        applied_label = promo_label
    elif tier_discount_lkr > 0:
        final_discount_lkr = tier_discount_lkr
        applied_label = tier["label"]
        if not code:
            message = tier["label"]
    else:
        final_discount_lkr = 0.0
        applied_label = ""

    capped_discount = round(min(subtotal, max(0.0, final_discount_lkr)), 2)
    final_total = round(max(0.0, subtotal - capped_discount), 2)

    return {
        "valid": promo_valid if code else True,
        "promo_code": code if promo_valid else "",
        "subtotal_lkr": subtotal,
        "discount_lkr": capped_discount,
        "total_lkr": final_total,
        "applied_label": applied_label,
        "message": message,
        "tier_status": tier,
        "express_delivery_subsidized": bool(tier.get("express_delivery_subsidized")),
    }
