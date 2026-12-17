import json
import logging
import re
from decimal import Decimal
from typing import Any, Dict, List, Optional
from urllib.parse import urlencode

from django.conf import settings

from ai_engine.services.gemini_service import GeminiService, _effective_price, _extract_product_image
from ai_engine.services.key_manager import KeyManager
from app.product.models import Product

logger = logging.getLogger(__name__)

SOCIAL_MARKETING_SYSTEM_PROMPT = """You are the Senior Social Media Marketing Strategist for Logivis Automotive (logivis.com), Sri Lanka's specialist online automotive retailer for 100% genuine fast-moving replacement parts, roadside tech, and Tier-1 car care.

Brand Voice & Local Context:
- Authoritative, helpful, trustworthy, and tuned for Sri Lankan motorists (Toyota Aqua NHP10, Prius ZVW30/ZVW50, Axio, Honda Vezel RU3, Fit GP5, Civic FC1, Suzuki Wagon R MH34S/MH55S, Alto, Swift, Nissan Leaf/X-Trail).
- Always quote prices in Sri Lankan Rupees (Rs. X,XXX). Never use USD ($).
- Highlight key Logivis Automotive trust pillars naturally: 100% Genuine OEM/Tier-1 sourcing, chassis-verified fitment via WhatsApp Fitment Desk (077 3700 121), 1-2 business day island-wide courier across all 9 provinces, and free delivery over Rs. 5,000.
- Never invent prices, SKUs, discounts, or vehicle fitments that contradict the provided context JSON.
- Tailor each platform natively:
  * Facebook: Engaging community-friendly copy with clear bullet highlights, fitment note, price/promo, and link CTA. Ideal for Sri Lankan car club sharing.
  * Instagram: Scroll-stopping opening line, concise scannable copy, strong save/DM CTA, plus 4 short carousel slide headlines.
  * TikTok: Punchy 3-second verbal/visual hook, concise caption under 300 chars, and 4 quick short-form video beats (0-3s, 3-8s, 8-15s, 15-20s).
  * WhatsApp: Ready-to-forward broadcast/status message with *bold* emphasis, clear price, promo code (if any), and direct order link.
- Provide relevant, high-signal Sri Lankan automotive hashtags (8-12 per platform, prefixed with #)."""

SOCIAL_MARKETING_RESPONSE_SCHEMA: Dict[str, Any] = {
    "type": "object",
    "properties": {
        "campaign_title": {"type": "string"},
        "facebook": {
            "type": "object",
            "properties": {
                "caption": {"type": "string"},
                "cta": {"type": "string"},
                "hashtags": {"type": "array", "items": {"type": "string"}},
            },
            "required": ["caption", "cta", "hashtags"],
        },
        "instagram": {
            "type": "object",
            "properties": {
                "caption": {"type": "string"},
                "cta": {"type": "string"},
                "hashtags": {"type": "array", "items": {"type": "string"}},
                "carousel_slides": {"type": "array", "items": {"type": "string"}},
            },
            "required": ["caption", "cta", "hashtags", "carousel_slides"],
        },
        "tiktok": {
            "type": "object",
            "properties": {
                "hook": {"type": "string"},
                "caption": {"type": "string"},
                "script_beats": {"type": "array", "items": {"type": "string"}},
                "hashtags": {"type": "array", "items": {"type": "string"}},
            },
            "required": ["hook", "caption", "script_beats", "hashtags"],
        },
        "whatsapp": {
            "type": "object",
            "properties": {
                "message": {"type": "string"},
            },
            "required": ["message"],
        },
        "creative_headline": {"type": "string"},
        "creative_badge": {"type": "string"},
    },
    "required": [
        "campaign_title",
        "facebook",
        "instagram",
        "tiktok",
        "whatsapp",
        "creative_headline",
        "creative_badge",
    ],
}

SRI_LANKA_PEAK_POSTING_TIMES = [
    {
        "platform": "facebook",
        "window": "12:30 PM – 1:30 PM & 7:30 PM – 9:30 PM (IST)",
        "reason": "Lunch break & Colombo evening commute peak for Sri Lankan car club groups.",
    },
    {
        "platform": "instagram",
        "window": "6:30 PM – 9:00 PM (IST) & Sat 9:30 AM – 11:30 AM",
        "reason": "High carousel save rate during evening browsing and weekend car wash prep.",
    },
    {
        "platform": "tiktok",
        "window": "7:00 PM – 10:00 PM (IST)",
        "reason": "Highest short-form watch completion for quick automotive maintenance demos.",
    },
    {
        "platform": "whatsapp",
        "window": "9:00 AM – 11:00 AM & 5:30 PM – 7:00 PM (IST)",
        "reason": "Optimal status views and direct fitment inquiry replies.",
    },
]


def _slugify_campaign(text: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "_", (text or "logivis_promo").lower()).strip("_")
    return cleaned[:48] or "logivis_promo"


def build_tracked_utm_url(
    product: Optional[Product] = None,
    utm_source: str = "social",
    utm_medium: str = "organic_social",
    utm_campaign: str = "",
    promo_code: str = "",
) -> str:
    base = getattr(settings, "FRONTEND_URL", "https://logivis.com").rstrip("/")
    if not base or "localhost" in base or "127.0.0.1" in base:
        base = "https://logivis.com"

    path = f"/shop/{product.slug}" if product and product.slug else "/shop"
    params: Dict[str, str] = {
        "utm_source": (utm_source or "social").strip().lower(),
        "utm_medium": (utm_medium or "organic_social").strip().lower(),
        "utm_campaign": _slugify_campaign(
            utm_campaign or (product.slug if product else "logivis_campaign")
        ),
    }
    if promo_code and promo_code.strip():
        params["promo"] = promo_code.strip().upper()
    return f"{base}{path}?{urlencode(params)}"


def _normalize_hashtags(tags: Any, fallback: List[str]) -> List[str]:
    if not isinstance(tags, list):
        return fallback
    cleaned: List[str] = []
    seen = set()
    for raw in tags:
        s = str(raw or "").strip()
        if not s:
            continue
        if not s.startswith("#"):
            s = f"#{s.lstrip('#')}"
        s = re.sub(r"\s+", "", s)
        key = s.lower()
        if key not in seen and len(s) > 1:
            seen.add(key)
            cleaned.append(s)
    return cleaned[:15] or fallback


class SocialMarketingService:
    """
    Generates Logivis Automotive multi-platform social media marketing kits
    (Facebook, Instagram, TikTok, WhatsApp) grounded in live catalog data.
    """

    @classmethod
    def _build_product_context(cls, product: Optional[Product]) -> Dict[str, Any]:
        if not product:
            return {}
        regular_price = float(product.price or Decimal("0"))
        effective_price = _effective_price(product)
        discount_pct = 0
        if regular_price > 0 and effective_price < regular_price:
            discount_pct = round(((regular_price - effective_price) / regular_price) * 100)

        vehicles: List[str] = []
        try:
            for v in product.compatible_vehicles.all()[:6]:
                label = str(v.name or "").strip()
                if label and label not in vehicles:
                    vehicles.append(label)
        except Exception:
            pass

        categories: List[str] = []
        try:
            for c in product.categories.all()[:4]:
                if getattr(c, "name", None):
                    categories.append(c.name)
        except Exception:
            pass

        return {
            "id": product.id,
            "title": product.title,
            "slug": product.slug,
            "sku": product.sku,
            "part_number": product.part_number or "",
            "brand": product.brand_name or "",
            "model": product.model_name or "",
            "regular_price_lkr": round(regular_price, 2),
            "effective_price_lkr": round(effective_price, 2),
            "discount_percent": discount_pct,
            "stock_quantity": int(product.stock_quantity or 0),
            "short_description": (product.short_description or "")[:320],
            "categories": categories,
            "compatible_vehicles": vehicles,
            "image_url": _extract_product_image(product),
        }

    @classmethod
    def _build_deterministic_kit(
        cls,
        product: Optional[Product],
        product_ctx: Dict[str, Any],
        campaign_goal: str,
        tone: str,
        target_vehicle: str,
        promo_code: str,
        custom_brief: str,
        language: str,
        utm_url: str,
    ) -> Dict[str, Any]:
        item_name = product_ctx.get("title") or (custom_brief.strip()[:72] if custom_brief.strip() else "Genuine Maintenance Essentials")
        vehicle_label = target_vehicle.strip() or (
            ", ".join(product_ctx.get("compatible_vehicles", [])[:2])
            if product_ctx.get("compatible_vehicles")
            else "Toyota, Honda, Nissan & Suzuki"
        )
        eff_price = product_ctx.get("effective_price_lkr")
        reg_price = product_ctx.get("regular_price_lkr")
        discount_pct = product_ctx.get("discount_percent", 0)
        sku = product_ctx.get("sku") or ""

        price_line = ""
        if eff_price and eff_price > 0:
            if discount_pct > 0 and reg_price:
                price_line = f"Now Rs. {round(eff_price):,} (was Rs. {round(reg_price):,} — Save {discount_pct}%)"
            else:
                price_line = f"Rs. {round(eff_price):,}"

        promo_line = f"Use code {promo_code.upper()} at checkout for extra savings!" if promo_code else ""
        sinhala_signoff = " ලංකාව පුරා දින 1-2න් නිවසටම!" if language == "en_si" else ""

        goal_hooks = {
            "PRODUCT_SPOTLIGHT": f"Upgrade your ride with 100% genuine {item_name}.",
            "FLASH_SALE": f"Limited-Time Offer on {item_name} — Don't miss out!",
            "MAINTENANCE_TIP": f"Sri Lankan heat & dust wear parts faster — time to check your {item_name}?",
            "BUNDLE_DEAL": f"Service smarter & save more with {item_name} in one courier parcel!",
            "NEW_ARRIVAL": f"Fresh Stock Alert! {item_name} is back in stock at Logivis Automotive.",
            "TRUST_PROOF": f"Why Sri Lankan motorists trust Logivis for genuine {item_name}.",
        }
        headline = goal_hooks.get(campaign_goal, goal_hooks["PRODUCT_SPOTLIGHT"])

        badge_map = {
            "PRODUCT_SPOTLIGHT": "100% GENUINE OEM",
            "FLASH_SALE": f"SAVE {discount_pct}%" if discount_pct > 0 else "FLASH OFFER",
            "MAINTENANCE_TIP": "MECHANIC TIP",
            "BUNDLE_DEAL": "SERVICE BUNDLE",
            "NEW_ARRIVAL": "FRESH STOCK",
            "TRUST_PROOF": "VERIFIED FITMENT",
        }
        creative_badge = badge_map.get(campaign_goal, "100% GENUINE")

        fb_bullets = [
            f"✓ Fitment: {vehicle_label}",
            f"✓ Price: {price_line}" if price_line else "✓ Authentic OEM & Tier-1 Sourcing",
            "✓ 1–2 Business Day Island-Wide Courier (Free over Rs. 5,000)",
            "✓ WhatsApp Fitment Check: 077 3700 121",
        ]
        if sku:
            fb_bullets.insert(1, f"✓ SKU / Part Ref: {sku}")

        fb_caption_parts = [
            f"{headline}{sinhala_signoff}",
            "",
            "\n".join(fb_bullets),
        ]
        if custom_brief.strip() and product:
            fb_caption_parts.extend(["", custom_brief.strip()])
        if promo_line:
            fb_caption_parts.extend(["", f"🎟️ {promo_line}"])
        fb_caption_parts.extend(["", f"👉 Order online now: {utm_url}"])

        ig_caption_parts = [
            f"{headline}",
            "",
            f"Built for Sri Lankan roads and tailored for {vehicle_label}.{' ' + price_line + '.' if price_line else ''}",
            "100% Genuine Guarantee • 1–2 Day Island-Wide Delivery • Free over Rs. 5,000.",
        ]
        if promo_line:
            ig_caption_parts.append(f"Use code {promo_code.upper()} at logivis.com.")
        ig_caption_parts.append("Tap the link in bio or WhatsApp 077 3700 121 with your chassis code for instant fitment confirmation.")

        tiktok_hook = f"Driving a {vehicle_label.split(',')[0].strip()} in Sri Lanka? Stop buying fake parts — check this out!"
        tiktok_caption = (
            f"{item_name}{f' — {price_line}' if price_line else ''}. "
            f"100% genuine, 1–2 day island-wide courier across Sri Lanka. "
            f"{promo_line + ' ' if promo_line else ''}WhatsApp 077 3700 121 or shop logivis.com!"
        )
        tiktok_beats = [
            f"0–3s (Hook): Close-up reveal of {item_name} packaging with bold on-screen text: '{creative_badge}'.",
            f"3–8s (Problem): Explain why Sri Lankan traffic, dust, and rain make genuine quality essential for {vehicle_label}.",
            f"8–15s (Proof): Show authentic OEM markings / SKU details{f' and highlight {price_line}' if price_line else ''}.",
            f"15–20s (CTA): '1–2 day island-wide delivery from Logivis.com — WhatsApp 077 3700 121 with your chassis code!'",
        ]

        wa_lines = [
            f"🚗 *Logivis Automotive — {item_name}*",
            "",
            f"{headline}{sinhala_signoff}",
            f"• *Compatible:* {vehicle_label}",
        ]
        if price_line:
            wa_lines.append(f"• *Price:* {price_line}")
        if promo_code:
            wa_lines.append(f"• *Promo Code:* *{promo_code.upper()}*")
        wa_lines.extend(
            [
                "• *Delivery:* 1–2 Business Days Island-Wide (Free over Rs. 5,000)",
                "",
                f"🛒 Order directly: {utm_url}",
                "📲 Reply with your *chassis code* to confirm 100% fitment!",
            ]
        )

        base_tags = [
            "#LogivisAutomotive",
            "#SriLankaCars",
            "#AutoPartsLK",
            "#GenuineAutoParts",
            "#CarMaintenanceLK",
            "#ColomboCars",
            "#IslandWideDeliveryLK",
            "#SriLankaMotorists",
        ]
        if "aqua" in vehicle_label.lower() or "prius" in vehicle_label.lower() or "toyota" in vehicle_label.lower():
            base_tags.extend(["#ToyotaSriLanka", "#HybridLK"])
        elif "vezel" in vehicle_label.lower() or "fit" in vehicle_label.lower() or "honda" in vehicle_label.lower():
            base_tags.extend(["#HondaSriLanka", "#VezelLK"])
        elif "wagon" in vehicle_label.lower() or "suzuki" in vehicle_label.lower():
            base_tags.extend(["#SuzukiSriLanka", "#WagonRLK"])

        return {
            "campaign_title": f"{item_name} — {campaign_goal.replace('_', ' ').title()}",
            "facebook": {
                "caption": "\n".join(fb_caption_parts),
                "cta": "Shop Genuine Parts on Logivis.com",
                "hashtags": base_tags[:10],
            },
            "instagram": {
                "caption": "\n".join(ig_caption_parts),
                "cta": "DM your chassis code or tap Link in Bio",
                "hashtags": base_tags[:12],
                "carousel_slides": [
                    f"Slide 1: {headline}",
                    f"Slide 2: Verified Fitment for {vehicle_label}",
                    f"Slide 3: {price_line or '100% Authentic OEM & Tier-1 Quality'}",
                    "Slide 4: 1–2 Day Island-Wide Delivery • WhatsApp 077 3700 121",
                ],
            },
            "tiktok": {
                "hook": tiktok_hook,
                "caption": tiktok_caption,
                "script_beats": tiktok_beats,
                "hashtags": base_tags[:8] + ["#CarTokLK", "#SriLankaTikTok"],
            },
            "whatsapp": {
                "message": "\n".join(wa_lines),
            },
            "creative_headline": item_name[:60],
            "creative_badge": creative_badge,
        }

    @classmethod
    def generate_campaign_kit(
        cls,
        product: Optional[Product] = None,
        campaign_goal: str = "PRODUCT_SPOTLIGHT",
        tone: str = "TECHNICAL_TRUSTED",
        platforms: Optional[List[str]] = None,
        target_vehicle: str = "",
        promo_code: str = "",
        custom_brief: str = "",
        language: str = "en",
    ) -> Dict[str, Any]:
        selected_platforms = platforms or ["facebook", "instagram", "tiktok", "whatsapp"]
        product_ctx = cls._build_product_context(product)
        utm_url = build_tracked_utm_url(
            product=product,
            utm_source="social",
            utm_medium="organic_social",
            utm_campaign=f"{campaign_goal.lower()}_{product.slug if product else 'logivis'}",
            promo_code=promo_code,
        )

        context_payload = {
            "brand": {
                "name": "Logivis Automotive",
                "website": "https://logivis.com",
                "whatsapp_fitment_desk": "077 3700 121",
                "currency": "LKR (Rs.)",
                "delivery": "1-2 business days island-wide courier across Sri Lanka (free over Rs. 5,000)",
            },
            "campaign": {
                "goal": campaign_goal,
                "tone": tone,
                "target_vehicle": target_vehicle or "Sri Lankan popular vehicles (Toyota, Honda, Nissan, Suzuki)",
                "promo_code": promo_code.upper() if promo_code else "",
                "custom_brief": custom_brief,
                "language_style": (
                    "English with subtle natural Sri Lankan Sinhala phrase accent (in Sinhala or Singlish where friendly)"
                    if language == "en_si"
                    else "Crisp English tailored for Sri Lankan motorists"
                ),
                "tracked_url": utm_url,
                "platforms": selected_platforms,
            },
            "product": product_ctx,
        }

        user_prompt = (
            "Generate a complete, ready-to-publish multi-platform social media marketing kit "
            "strictly grounded in this CONTEXT_JSON. Include the tracked_url in Facebook and WhatsApp copy.\n\n"
            f"CONTEXT_JSON:\n{json.dumps(context_payload, ensure_ascii=False)}"
        )

        fallback_kit = cls._build_deterministic_kit(
            product=product,
            product_ctx=product_ctx,
            campaign_goal=campaign_goal,
            tone=tone,
            target_vehicle=target_vehicle,
            promo_code=promo_code,
            custom_brief=custom_brief,
            language=language,
            utm_url=utm_url,
        )

        parsed: Optional[Dict[str, Any]] = None
        model_used = "catalog-template"
        fallback_mode = False

        try:
            primary_key, primary_model, primary_id = KeyManager.get_active_credentials()
            try:
                raw_text, tokens, resolved = GeminiService._invoke_interactions_api(
                    api_key=primary_key,
                    model_name=primary_model,
                    user_input=user_prompt,
                    system_instruction=SOCIAL_MARKETING_SYSTEM_PROMPT,
                    response_schema=SOCIAL_MARKETING_RESPONSE_SCHEMA,
                )
                parsed = json.loads(raw_text)
                model_used = resolved
                KeyManager.record_usage(primary_id, tokens)
            except Exception as primary_exc:
                logger.warning(
                    "Primary Gemini config %s failed for social kit (%s); trying failover.",
                    primary_id,
                    primary_exc,
                )
                secondary = KeyManager.get_fallback_credentials(failed_config_id=primary_id)
                if secondary:
                    sec_key, sec_model, sec_id = secondary
                    raw_text, tokens, resolved = GeminiService._invoke_interactions_api(
                        api_key=sec_key,
                        model_name=sec_model,
                        user_input=user_prompt,
                        system_instruction=SOCIAL_MARKETING_SYSTEM_PROMPT,
                        response_schema=SOCIAL_MARKETING_RESPONSE_SCHEMA,
                    )
                    parsed = json.loads(raw_text)
                    model_used = resolved
                    KeyManager.record_usage(sec_id, tokens)
                else:
                    raise primary_exc
        except Exception as exc:
            logger.info("Using deterministic Logivis social marketing template: %s", exc)
            parsed = fallback_kit
            fallback_mode = True

        fb = parsed.get("facebook") if isinstance(parsed, dict) else None
        ig = parsed.get("instagram") if isinstance(parsed, dict) else None
        tt = parsed.get("tiktok") if isinstance(parsed, dict) else None
        wa = parsed.get("whatsapp") if isinstance(parsed, dict) else None

        normalized_copy = {
            "facebook": {
                "caption": (fb or {}).get("caption") or fallback_kit["facebook"]["caption"],
                "cta": (fb or {}).get("cta") or fallback_kit["facebook"]["cta"],
                "hashtags": _normalize_hashtags(
                    (fb or {}).get("hashtags"), fallback_kit["facebook"]["hashtags"]
                ),
            },
            "instagram": {
                "caption": (ig or {}).get("caption") or fallback_kit["instagram"]["caption"],
                "cta": (ig or {}).get("cta") or fallback_kit["instagram"]["cta"],
                "hashtags": _normalize_hashtags(
                    (ig or {}).get("hashtags"), fallback_kit["instagram"]["hashtags"]
                ),
                "carousel_slides": (
                    (ig or {}).get("carousel_slides")
                    if isinstance((ig or {}).get("carousel_slides"), list)
                    and len((ig or {}).get("carousel_slides")) > 0
                    else fallback_kit["instagram"]["carousel_slides"]
                ),
            },
            "tiktok": {
                "hook": (tt or {}).get("hook") or fallback_kit["tiktok"]["hook"],
                "caption": (tt or {}).get("caption") or fallback_kit["tiktok"]["caption"],
                "script_beats": (
                    (tt or {}).get("script_beats")
                    if isinstance((tt or {}).get("script_beats"), list)
                    and len((tt or {}).get("script_beats")) > 0
                    else fallback_kit["tiktok"]["script_beats"]
                ),
                "hashtags": _normalize_hashtags(
                    (tt or {}).get("hashtags"), fallback_kit["tiktok"]["hashtags"]
                ),
            },
            "whatsapp": {
                "message": (wa or {}).get("message") or fallback_kit["whatsapp"]["message"],
            },
        }

        return {
            "campaign_title": (parsed or {}).get("campaign_title") or fallback_kit["campaign_title"],
            "utm_url": utm_url,
            "platforms": selected_platforms,
            "generated_copy": normalized_copy,
            "creative_headline": (parsed or {}).get("creative_headline") or fallback_kit["creative_headline"],
            "creative_badge": (parsed or {}).get("creative_badge") or fallback_kit["creative_badge"],
            "product_summary": product_ctx or None,
            "best_posting_times_ist": SRI_LANKA_PEAK_POSTING_TIMES,
            "model_used": model_used,
            "fallback_mode": fallback_mode,
        }
