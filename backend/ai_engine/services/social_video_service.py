import logging
import mimetypes
import os
import re
import tempfile
import threading
import time
import urllib.request
from typing import Any, Dict, List, Optional, Tuple

from django.conf import settings
from django.db import close_old_connections
from django.utils import timezone
from google import genai
from google.genai import types

from ai_engine.models import SocialVideoJob
from ai_engine.services.gemini_service import _extract_product_image
from ai_engine.services.key_manager import KeyManager
from app.product.models import Product

logger = logging.getLogger(__name__)

VIDEO_MODEL = "gemini-omni-1.2-flash"
BASE_CLIP_SECONDS = 15
MIN_TOTAL_SECONDS = 20
MAX_TOTAL_SECONDS = 25

SRI_LANKA_SETTINGS: Dict[str, Dict[str, str]] = {
    "shaded_driveway": {
        "label": "Sri Lankan Shaded Home Driveway",
        "description": (
            "a shaded residential Sri Lankan driveway with grey-and-terracotta interlock paving stones, "
            "lush tropical palm and hibiscus foliage along a cream garden wall, and warm natural tropical daylight"
        ),
    },
    "colombo_detailing_bay": {
        "label": "Sri Lankan Detailing Bay",
        "description": (
            "a realistic local Colombo automotive detailing bay with wet concrete floor, open roller shutter "
            "showing bright tropical Sri Lankan daylight outside, pressure washer hose, and clean microfiber towels on a trolley"
        ),
    },
    "tropical_morning_courtyard": {
        "label": "Morning Courtyard (Golden Light)",
        "description": (
            "an airy Sri Lankan home courtyard in soft morning golden sunlight, tiled veranda edge, "
            "tropical greenery in the background, and crisp natural reflections on the vehicle bodywork"
        ),
    },
}

HAND_STYLES: Dict[str, Dict[str, str]] = {
    "black_nitrile_gloves": {
        "label": "Black Nitrile Gloves (Pro Detailer)",
        "description": "hands wearing matte black nitrile detailing gloves",
    },
    "natural_bare_hands": {
        "label": "Natural Bare Hands (DIY Enthusiast)",
        "description": "natural Sri Lankan bare hands (medium-brown skin tone, sleeves pushed up)",
    },
}

DETAILING_VIDEO_PRESETS: List[Dict[str, Any]] = [
    {
        "key": "exterior_detailing",
        "label": "1. Exterior Detailing",
        "short_desc": "Wash, decontamination, clay bar & exterior shine",
        "services": [
            {
                "key": "snow_foam_hand_wash",
                "label": "Snow foam wash & hand wash",
                "dirty_state": "dusty, tropical-rain-streaked exterior paint on the car hood and front fender",
                "active_action": (
                    "pouring/measuring the detailing product into a foam lance bottle, blanketing the car panels in thick clinging white snow foam, "
                    "and gently gliding a plush wash mitt across the soapy paint in straight overlapping strokes"
                ),
                "reveal_action": (
                    "a clean pressurized water rinse sheeting cleanly off the freshly washed glossy paintwork, "
                    "followed by a plush drying towel gliding across the wet hood to reveal crisp tropical sky reflections"
                ),
                "soundscape": "Crisp foam cannon hiss, bubbly wash mitt suds, pressurized water rinse spray, soft birds in tropical background.",
            },
            {
                "key": "wheel_tyre_cleaning",
                "label": "Wheel & tyre cleaning",
                "dirty_state": "brake-dust-coated alloy wheel spokes and brownish road-grimed tyre sidewall",
                "active_action": (
                    "spraying the wheel and tyre cleaner generously across the alloy spokes and rubber sidewall, "
                    "watching dark grime dissolve into foam while a soft detailing brush and barrel brush agitate around lug nuts and tyre lettering"
                ),
                "reveal_action": (
                    "a satisfying high-pressure rinse washing away dark brake dust to expose sparkling clean silver-and-black alloy spokes "
                    "and rich dark satin rubber"
                ),
                "soundscape": "Trigger spray bursts, crisp bristle scrubbing against alloy and rubber, splashing water rinse.",
            },
            {
                "key": "tar_iron_removal",
                "label": "Tar & iron contamination removal",
                "dirty_state": "lower door panel and rear bumper speckled with stubborn black Sri Lankan asphalt tar dots and embedded brake iron fallout",
                "active_action": (
                    "spraying the decontamination product evenly onto the lower painted panel, showing the liquid reacting and turning purple/dissolving dark tar streaks, "
                    "then gently wiping loosened specks with a folded microfiber cloth"
                ),
                "reveal_action": (
                    "rinsing the lower door panel clean so the paint looks smooth, spotless, and completely free of tar specks under bright daylight"
                ),
                "soundscape": "Fine trigger spray mists, gentle liquid drip, soft microfiber wipe, crisp water rinse.",
            },
            {
                "key": "clay_bar_treatment",
                "label": "Clay bar treatment",
                "dirty_state": "dull, slightly rough-feeling clear coat on a freshly washed bonnet panel",
                "active_action": (
                    "misting clay lubricant/detailer generously onto the paint with one hand while the other hand glides a kneaded blue detailing clay bar "
                    "in smooth back-and-forth motions, flipping the clay to show picked-up dark surface contaminants"
                ),
                "reveal_action": (
                    "wiping away the lubricant residue with a clean plush microfiber towel to reveal glass-smooth, ultra-clear paintwork"
                ),
                "soundscape": "Trigger mist sprays, subtle smooth glide of wet clay over clear coat, soft microfiber buffing sound.",
            },
            {
                "key": "paint_decontamination",
                "label": "Paint decontamination",
                "dirty_state": "sun-baked clear coat coated in invisible road film, industrial dust, and water-spot mineral haze",
                "active_action": (
                    "spraying the paint decontamination solution across the bonnet and fender, gently agitating with a soft decontamination mitt/applicator "
                    "as bonded surface grime breaks down and loosens cleanly"
                ),
                "reveal_action": (
                    "rinsing and wiping the panel dry to reveal crisp, crystal-clear metallic flake popping in Sri Lankan daylight"
                ),
                "soundscape": "Crisp mist sprays, soft wet mitt glide, clean water sheeting sound, gentle microfiber wipe.",
            },
            {
                "key": "wax_sealant_application",
                "label": "Wax or sealant application",
                "dirty_state": "clean but bare, unprotected painted hood panel with flat water contact",
                "active_action": (
                    "dispensing the wax/sealant product onto a yellow foam applicator pad and spreading an ultra-thin, even layer "
                    "in neat overlapping strokes across the car hood and front fender"
                ),
                "reveal_action": (
                    "buffing off the light haze with a thick edgeless microfiber towel to unveil a deep wet-look mirror gloss "
                    "with tight spherical water beads rolling off"
                ),
                "soundscape": "Bottle squeeze/spray click, smooth foam applicator glide, crisp plush microfiber buffing whisper.",
            },
        ],
    },
    {
        "key": "paint_correction",
        "label": "2. Paint Correction",
        "short_desc": "Swirl removal, light scratch reduction & gloss restoration",
        "services": [
            {
                "key": "swirl_mark_removal",
                "label": "Removal of swirl marks",
                "dirty_state": "dark metallic car hood showing dense spider-web wash swirl marks under angled inspection light",
                "active_action": (
                    "applying four pea-sized drops of the polishing compound onto a foam polishing pad, tapping it onto the panel, "
                    "and slowly working a dual-action polisher in controlled cross-hatch passes across the taped 50/50 test section"
                ),
                "reveal_action": (
                    "wiping off the polish residue with a clean microfiber towel and peeling back the masking tape to reveal a dramatic 50/50 split: "
                    "swirl-free mirror clarity next to the uncorrected side"
                ),
                "soundscape": "Bottle flip-cap click, steady smooth dual-action polisher hum, soft microfiber wipe, crisp tape peel.",
            },
            {
                "key": "light_scratch_reduction",
                "label": "Reduction of light scratches",
                "dirty_state": "car door handle cup and fender edge showing visible light fingernail and brush scuff marks",
                "active_action": (
                    "squeezing a small dab of scratch remover/compound onto a microfiber applicator or compact spot pad and working it firmly "
                    "in tight overlapping strokes directly along the scuffed clear coat"
                ),
                "reveal_action": (
                    "buffing the area clean with a fresh microfiber towel so the light scuffs visibly fade away into glossy, uniform paint"
                ),
                "soundscape": "Squeeze bottle sound, steady hand-polishing friction, clean microfiber wipe.",
            },
            {
                "key": "machine_polishing",
                "label": "Machine polishing",
                "dirty_state": "oxidized, hazy clear coat on a car bonnet lacking depth and reflection",
                "active_action": (
                    "priming a clean foam cutting/polishing pad with the polish bottle held clearly in frame, "
                    "then gliding a dual-action machine polisher smoothly across the hood in slow methodical passes with visible polish film"
                ),
                "reveal_action": (
                    "wiping the corrected hood clean with a plush towel and tilting the handheld camera to catch razor-sharp tropical palm reflections in the deep paint"
                ),
                "soundscape": "Smooth electric dual-action polisher hum, subtle pad glide on clear coat, soft buff-off wipe.",
            },
            {
                "key": "paint_gloss_restoration",
                "label": "Restoration of paint gloss",
                "dirty_state": "weathered, dull-looking paint finish faded by harsh Sri Lankan tropical sun",
                "active_action": (
                    "applying the gloss-enhancing finishing polish with a soft finishing pad in smooth overlapping sweeps "
                    "to refine micro-haze and bring back deep wet clarity"
                ),
                "reveal_action": (
                    "buffing to a liquid-glass showroom reflection as the handheld camera pans slowly across the revitalized bonnet curve"
                ),
                "soundscape": "Soft polishing machine hum, gentle plush microfiber buffing, subtle tropical outdoor ambience.",
            },
        ],
    },
    {
        "key": "paint_protection",
        "label": "3. Paint Protection",
        "short_desc": "Carnauba wax, synthetic sealant, ceramic coating & PPF",
        "services": [
            {
                "key": "carnauba_wax",
                "label": "Carnauba wax",
                "dirty_state": "freshly prepped, clean painted hood ready for warm gloss protection",
                "active_action": (
                    "opening the carnauba wax tin/bottle clearly in frame, loading a soft foam wax applicator pad, "
                    "and gliding rich wax smoothly across the curved fender in even circular and straight motions"
                ),
                "reveal_action": (
                    "hand-buffing the light wax haze with an ultra-plush microfiber cloth to reveal a deep, warm, buttery showroom gloss"
                ),
                "soundscape": "Wax tin/cap twist open, soft foam pad glide across clear coat, plush microfiber buffing sound.",
            },
            {
                "key": "synthetic_paint_sealant",
                "label": "Synthetic paint sealant",
                "dirty_state": "clean, decontaminated car panel awaiting long-lasting tropical UV protection",
                "active_action": (
                    "dispensing the synthetic paint sealant onto a clean applicator pad or misting onto the panel, "
                    "spreading a sleek uniform protective coat across the door and hood"
                ),
                "reveal_action": (
                    "buffing to a slick candy-like sheen followed by a quick spray of water beading tightly and racing off the protected surface"
                ),
                "soundscape": "Dispense click, silky applicator glide, crisp microfiber buff, satisfying water droplets beading and rolling.",
            },
            {
                "key": "ceramic_coating",
                "label": "Ceramic coating",
                "dirty_state": "immaculately polished dark car hood prepped for 9H ceramic protection",
                "active_action": (
                    "applying crisp drops of ceramic coating from the bottle onto a suede-wrapped foam applicator block, "
                    "laying down a straight cross-hatch pattern across the paint and watching the subtle rainbow flash appear"
                ),
                "reveal_action": (
                    "gently leveling and buffing with two clean short-pile microfiber towels to reveal a dazzling glass-like mirror gloss "
                    "and intense hydrophobic water beading"
                ),
                "soundscape": "Glass dropper/cap click, silky suede block glide across paint, ultra-crisp microfiber leveling wipe.",
            },
            {
                "key": "paint_protection_film",
                "label": "Paint Protection Film (PPF)",
                "dirty_state": "clean front bumper corner and headlight edge vulnerable to Sri Lankan highway stone chips",
                "active_action": (
                    "misting slip solution using the detailing product bottle onto the painted panel, carefully aligning a crystal-clear sheet of PPF with both hands, "
                    "and smoothly pushing out moisture with a soft rubber squeegee in firm overlapping strokes"
                ),
                "reveal_action": (
                    "wiping the edges dry with a microfiber cloth so the transparent film becomes virtually invisible with ultra-glossy clarity"
                ),
                "soundscape": "Slip solution mist spray, smooth rubber squeegee gliding water out from under film, soft towel dry.",
            },
        ],
    },
    {
        "key": "interior_detailing",
        "label": "4. Interior Detailing",
        "short_desc": "Right-hand-drive cabin cleaning, leather, dash & odour care",
        "services": [
            {
                "key": "deep_vacuuming",
                "label": "Deep vacuuming",
                "dirty_state": "dusty right-hand-drive Sri Lankan car footwell, sandy floor mat, and crumbs tucked into seat crevices",
                "active_action": (
                    "agitating embedded dust from carpet fibers and seat seams with a soft interior brush while a narrow crevice vacuum nozzle "
                    "draws up sand and debris cleanly, with the selected interior product nearby for follow-up care"
                ),
                "reveal_action": (
                    "brushing clean vacuum lines into the spotless dark carpet and sliding the freshly cleaned mat cleanly back into the RHD footwell"
                ),
                "soundscape": "Focused vacuum suction hum, soft interior brush strokes, crisp fabric rustle.",
            },
            {
                "key": "seat_carpet_shampooing",
                "label": "Seat & carpet shampooing",
                "dirty_state": "stained fabric car seat bolster and dusty carpet inside a right-hand-drive Sri Lankan hatchback",
                "active_action": (
                    "spraying the fabric/carpet cleaner evenly onto the stained seat surface, agitating into light cleaning foam with a soft upholstery brush, "
                    "and lifting dirt cleanly with a damp microfiber towel or extraction pass"
                ),
                "reveal_action": (
                    "revealing a refreshed, spotless, even-toned fabric seat and clean carpet looking factory-fresh in natural cabin daylight"
                ),
                "soundscape": "Trigger spray mists, gentle foamy upholstery brush agitation, soft microfiber blot and lift.",
            },
            {
                "key": "leather_cleaning_conditioning",
                "label": "Leather cleaning & conditioning",
                "dirty_state": "shiny, sweat-and-oil-soiled leather car seat and steering wheel inside a right-hand-drive cabin",
                "active_action": (
                    "applying the leather cleaner/conditioner onto a soft horsehair brush and foam applicator, "
                    "gently lathering along the leather stitching and wiping away grime to restore a soft factory matte finish"
                ),
                "reveal_action": (
                    "buffing the conditioned leather gently with a clean microfiber towel to reveal supple, rich, non-greasy OEM-matte leather seats"
                ),
                "soundscape": "Pump/spray dispense, soft horsehair brush lathering on leather grain, gentle microfiber wipe.",
            },
            {
                "key": "dashboard_trim_restoration",
                "label": "Dashboard & trim restoration",
                "dirty_state": "dusty, sun-dulled right-hand-drive dashboard, AC vents, and door trim panel",
                "active_action": (
                    "spraying the interior detailer/trim restorer onto a plush microfiber applicator and soft detailing brush, "
                    "cleaning around AC louvers and smoothly dressing the dashboard and door plastics to a clean OEM satin sheen"
                ),
                "reveal_action": (
                    "a slow handheld pan across the crisp, dust-free, UV-protected RHD dashboard and center console with a natural satin factory finish"
                ),
                "soundscape": "Soft trigger spray into microfiber, fine brush dusting AC vents, smooth wiping across trim.",
            },
            {
                "key": "odour_removal",
                "label": "Odour removal",
                "dirty_state": "closed right-hand-drive cabin interior with dusty AC vents and stale humid-weather atmosphere",
                "active_action": (
                    "shaking the odour eliminator / cabin refresher bottle clearly in frame and misting fine neutralizing spray "
                    "across the floor carpets, headliner air space, and AC intake zone while wiping the center console clean"
                ),
                "reveal_action": (
                    "crisp sunlight streaming through the clean windscreen onto a spotless, fresh, inviting Sri Lankan car cabin"
                ),
                "soundscape": "Bottle shake, fine pressurized mist spritz, gentle AC airflow whisper, soft microfiber finish.",
            },
        ],
    },
    {
        "key": "engine_bay_detailing",
        "label": "5. Engine Bay Detailing",
        "short_desc": "Safe cleaning, degreasing & factory satin dressing",
        "services": [
            {
                "key": "safe_engine_bay_cleaning",
                "label": "Safe engine-bay cleaning",
                "dirty_state": "dusty Japanese hybrid/petrol engine bay under an open bonnet coated in fine red Sri Lankan road dust",
                "active_action": (
                    "misting the safe engine bay cleaner onto plastic engine covers, airbox, and hoses while avoiding exposed electronics, "
                    "and gently agitating corners and lettering with a long-handled soft detailing brush"
                ),
                "reveal_action": (
                    "wiping clean with damp and dry microfiber towels to expose a crisp, spotless, showroom-clean engine compartment"
                ),
                "soundscape": "Trigger spray mists, soft brush agitating textured engine plastics, crisp microfiber wipe.",
            },
            {
                "key": "engine_degreasing",
                "label": "Engine degreasing",
                "dirty_state": "oil-smudged valve cover edge, intake tubing, and grimy engine bay brackets",
                "active_action": (
                    "spraying the engine degreaser directly onto oily grime deposits, watching grease emulsify as a soft detailing brush works around hoses and bolts, "
                    "then lifting the dissolved grease away cleanly with a dedicated dark microfiber towel"
                ),
                "reveal_action": (
                    "revealing bright, grease-free aluminum, hoses, and clean engine bay components under bright natural daylight"
                ),
                "soundscape": "Firm trigger sprays, brisk bristle scrubbing, wet wipe lifting grime cleanly.",
            },
            {
                "key": "plastic_rubber_dressing",
                "label": "Plastic & rubber dressing",
                "dirty_state": "clean but chalky, sun-faded grey plastic engine cover, cowl trim, and rubber radiator hoses",
                "active_action": (
                    "spraying the plastic and rubber dressing onto a foam applicator pad and smoothly wiping it across the engine cover, airbox, "
                    "and rubber hoses, transforming faded grey plastic into rich deep satin black right before the camera"
                ),
                "reveal_action": (
                    "a smooth handheld pan over the deeply restored, non-greasy OEM-satin engine bay looking brand new"
                ),
                "soundscape": "Fine spray onto foam pad, smooth wiping across textured plastic and rubber, light buff with microfiber.",
            },
        ],
    },
]


def _find_preset(category_key: str, service_key: str) -> Tuple[Dict[str, Any], Dict[str, Any]]:
    for cat in DETAILING_VIDEO_PRESETS:
        if cat["key"] == category_key:
            for svc in cat["services"]:
                if svc["key"] == service_key:
                    return cat, svc
            return cat, cat["services"][0]
    default_cat = DETAILING_VIDEO_PRESETS[0]
    return default_cat, default_cat["services"][0]


def get_video_presets_payload() -> Dict[str, Any]:
    return {
        "model": VIDEO_MODEL,
        "categories": [
            {
                "key": cat["key"],
                "label": cat["label"],
                "short_desc": cat["short_desc"],
                "services": [
                    {"key": svc["key"], "label": svc["label"]}
                    for svc in cat["services"]
                ],
            }
            for cat in DETAILING_VIDEO_PRESETS
        ],
        "settings": [
            {"key": k, "label": v["label"]} for k, v in SRI_LANKA_SETTINGS.items()
        ],
        "hand_styles": [
            {"key": k, "label": v["label"]} for k, v in HAND_STYLES.items()
        ],
        "durations": [20, 22, 25],
        "resolutions": [
            {"key": "720p", "label": "720p Vertical HD (720×1280 — Faster)"},
            {"key": "1080p", "label": "1080p Vertical Full HD (1080×1920 — Sharpest)"},
        ],
    }


def _sanitize_error(err: Any, api_key: str = "") -> str:
    text = str(err or "Unknown error")
    if api_key and len(api_key) >= 8:
        text = text.replace(api_key, "[REDACTED_KEY]")
    text = re.sub(r"AIza[0-9A-Za-z_\-]{20,}", "[REDACTED_KEY]", text)
    text = re.sub(r"AQ\.[0-9A-Za-z_\-]{16,}", "[REDACTED_KEY]", text)
    text = re.sub(r"Bearer\s+[A-Za-z0-9_\-\.]+", "Bearer [REDACTED]", text, flags=re.IGNORECASE)
    text = re.sub(r"([?&](?:key|api_key|token|signature)=)[^&\s\"']+", r"\1[REDACTED]", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text[:480]


def resolve_product_public_image_url(product: Optional[Product], override_url: str = "") -> str:
    if override_url and override_url.strip().startswith(("http://", "https://")):
        return override_url.strip()
    if not product:
        return ""
    raw = _extract_product_image(product).strip()
    if not raw:
        return ""
    if raw.startswith(("http://", "https://")):
        return raw

    supabase_url = (
        os.environ.get("SUPABASE_URL")
        or os.environ.get("NEXT_PUBLIC_SUPABASE_URL")
        or ""
    ).rstrip("/")
    bucket = os.environ.get("SUPABASE_BUCKET", "starbound-media")
    storage_base = (
        os.environ.get("NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL")
        or (f"{supabase_url}/storage/v1/object/public/{bucket}" if supabase_url else "")
    ).rstrip("/")

    clean_name = raw.lstrip("/")
    if clean_name.startswith("media/"):
        clean_name = clean_name[len("media/"):]
    if not clean_name.startswith("products/"):
        filename = clean_name.split("/")[-1]
        if not re.search(r"\.[a-zA-Z0-9]+$", filename):
            filename = f"{filename}_full.webp"
        clean_name = f"products/{product.id}/{filename}"

    if storage_base:
        return f"{storage_base}/{clean_name}"
    return ""


def build_detailing_video_prompts(
    *,
    product: Optional[Product],
    category_key: str,
    service_key: str,
    target_vehicle: str = "Toyota Aqua NHP10",
    sri_lanka_setting: str = "shaded_driveway",
    hand_style: str = "black_nitrile_gloves",
    duration_seconds: int = 22,
    include_text_overlay: bool = False,
    custom_notes: str = "",
    has_product_reference_image: bool = True,
) -> Tuple[str, str, str]:
    """
    Returns (campaign_title, segment_1_prompt_15s, segment_2_extension_prompt_5_to_10s).
    Strictly tailored for 9:16 vertical YouTube Shorts / TikTok / Facebook Reels.
    """
    cat, svc = _find_preset(category_key, service_key)
    setting_info = SRI_LANKA_SETTINGS.get(
        sri_lanka_setting, SRI_LANKA_SETTINGS["shaded_driveway"]
    )
    hand_info = HAND_STYLES.get(hand_style, HAND_STYLES["black_nitrile_gloves"])

    product_name = product.title if product else f"{svc['label']} detailing product"
    vehicle = (target_vehicle or "Toyota Aqua NHP10").strip()
    total_sec = max(MIN_TOTAL_SECONDS, min(MAX_TOTAL_SECONDS, int(duration_seconds or 22)))
    ext_sec = total_sec - BASE_CLIP_SECONDS

    is_interior = cat["key"] == "interior_detailing"
    rhd_clause = (
        " Right-hand-drive (RHD) Sri Lankan vehicle cabin layout (steering wheel on the right)."
        if is_interior
        else ""
    )

    ref_clause = (
        f"Use the uploaded reference image strictly as the exact real-world bottle/container reference for '{product_name}' "
        "(preserve its exact bottle shape, colors, cap, and label design — do NOT use the image as a static starting frame). "
        if has_product_reference_image
        else f"Feature a realistic automotive detailing bottle labeled cleanly for '{product_name}'. "
    )

    text_clause = (
        f"Include minimal, clean vertical-safe lower-center title text at the end reading '{product_name[:34]}' (no cluttered banners). "
        if include_text_overlay
        else "Strictly NO on-screen text, NO watermarks, NO logos, NO subtitles, and NO UI graphics so the clip stays 100% clean for native TikTok, Reels, and YouTube Shorts overlays. "
    )

    extra_clause = f"Additional direction: {custom_notes.strip()}. " if custom_notes.strip() else ""

    title = f"{svc['label']} — {product_name}"[:200]

    segment_1 = (
        f"Vertical 9:16 natural handheld smartphone-style automotive detailing short video filmed in {setting_info['description']}, "
        f"working on a {vehicle} in authentic Sri Lankan context.{rhd_clause} "
        f"{ref_clause}"
        f"FRAMING RULES: Strictly HANDS-ONLY close-up and POV framing showing {hand_info['description']} — "
        "NEVER show any person's face, head, or full body. Keep all core hand action and the product container centered in the middle 60% safe zone "
        "for YouTube Shorts, TikTok, and Facebook Reels. Natural organic handheld camera movement with subtle realistic micro-motion, authentic daylight reflections, "
        "and real surface textures — never glossy CGI or artificial studio looks. "
        f"[0-3s] Hook close-up showing {svc['dirty_state']}; the detailer's hands bring the '{product_name}' product clearly into frame and give it a quick natural shake/ready motion. "
        f"[3-9s] Close-up handheld action of the hands actively using '{product_name}' — {svc['active_action']}, keeping the product bottle naturally visible in hand or right next to the active work area. "
        f"[9-15s] Tight, deeply satisfying close-up of the product actively transforming the surface texture with authentic foam, mist, sheen, or polishing action. "
        f"{extra_clause}"
        f"Sound design: Authentic crisp ASMR detailing foley — {svc['soundscape']} No spoken dialogue, no voiceover. {text_clause}"
    )

    segment_2 = (
        f"Extend this vertical 9:16 handheld Sri Lankan detailing video seamlessly for {ext_sec} seconds with identical lighting, vehicle ({vehicle}), "
        f"{hand_info['description']}, and the exact '{product_name}' container from the reference image. "
        "Keep strictly hands-only framing (no person or face ever visible) and keep key visuals inside the center safe zone for Shorts, TikTok, and Reels. "
        f"[0-{max(3, ext_sec - 3)}s] Continuing smoothly from the active detailing pass, show {svc['reveal_action']} with a crisp, unmistakable real-world finish improvement. "
        f"[{max(3, ext_sec - 3)}-{ext_sec}s] Smooth handheld hero close-up: one hand gently sets the '{product_name}' bottle/container beside the freshly detailed gleaming surface "
        "as the camera slowly glides past to showcase the mirror-clean result in natural Sri Lankan daylight. "
        f"Audio continues seamlessly with crisp natural ASMR finishing sounds ({svc['soundscape']}) and a subtle clean finish. No spoken dialogue. {text_clause}"
    )

    return title, segment_1.strip(), segment_2.strip()


class SocialVideoService:
    """
    Background worker orchestrating 20–25s vertical (9:16) AI detailing short videos
    via Gemini Omni 1.2 Flash (15s base R2V + 5–10s seamless extension with product reference image).
    """

    @classmethod
    def _resolve_api_key(cls) -> Tuple[str, Optional[str]]:
        """
        Try active encrypted Gemini API key from KeyManager first;
        fall back to GEMINI_API_KEY env var if no DB key is active.
        Returns (api_key, config_id_or_none).
        """
        try:
            key, _model, cfg_id = KeyManager.get_active_credentials()
            if key:
                return key, cfg_id
        except Exception as exc:
            logger.info("No active DB AI config for video generation (%s); checking env fallback.", exc)

        env_key = (os.environ.get("GEMINI_API_KEY") or "").strip()
        if env_key:
            return env_key, None
        raise RuntimeError(
            "No active Gemini API key found. Add and activate a Gemini API key under Admin -> Integrations & Keys."
        )

    @classmethod
    def _download_reference_image(cls, image_url: str) -> Optional[Tuple[str, str]]:
        if not image_url or not image_url.startswith(("http://", "https://")):
            return None

        candidates = [image_url]
        if image_url.endswith("_full.webp"):
            candidates.append(image_url.replace("_full.webp", "_medium.webp"))
            candidates.append(image_url.replace("_full.webp", ".webp"))

        for url in candidates:
            try:
                req = urllib.request.Request(
                    url, headers={"User-Agent": "LogivisAutomotiveVideoStudio/1.0"}
                )
                with urllib.request.urlopen(req, timeout=20) as resp:
                    if resp.status != 200:
                        continue
                    content_type = (resp.headers.get("Content-Type") or "").split(";")[0].strip().lower()
                    data = resp.read()
                    if not data:
                        continue
                    if not content_type or not content_type.startswith("image/"):
                        guessed, _ = mimetypes.guess_type(url)
                        content_type = guessed or "image/webp"

                    # Convert WebP/exotic formats to standard PNG via Pillow for maximum Gemini Files compatibility
                    if content_type not in ("image/png", "image/jpeg"):
                        try:
                            from io import BytesIO
                            from PIL import Image as PILImage

                            with PILImage.open(BytesIO(data)) as pil_img:
                                converted = pil_img.convert("RGBA" if pil_img.mode in ("RGBA", "LA", "P") else "RGB")
                                out_buf = BytesIO()
                                converted.save(out_buf, format="PNG")
                                data = out_buf.getvalue()
                                content_type = "image/png"
                        except Exception as conv_exc:
                            logger.warning("Pillow PNG conversion skipped (%s); using original bytes.", conv_exc)

                    ext = ".png" if content_type == "image/png" else (mimetypes.guess_extension(content_type) or ".jpg")
                    if ext == ".jpe":
                        ext = ".jpg"
                    fd, tmp_path = tempfile.mkstemp(prefix="logivis_prod_ref_", suffix=ext)
                    with os.fdopen(fd, "wb") as f:
                        f.write(data)
                    return tmp_path, content_type
            except Exception as exc:
                logger.warning("Could not download product reference image %s: %s", url, exc)
                continue
        return None

    @classmethod
    def _upload_image_to_gemini(
        cls, client: genai.Client, local_path: str, mime_type: str
    ) -> Tuple[str, str]:
        uploaded = client.files.upload(
            file=local_path,
            config={"mime_type": mime_type},
        )
        file_name = uploaded.name
        deadline = time.time() + 120
        current = uploaded
        while time.time() < deadline:
            state = getattr(current, "state", None)
            state_name = getattr(state, "name", str(state or "")).upper()
            if state_name in ("ACTIVE", ""):
                break
            if state_name == "FAILED":
                raise RuntimeError("Gemini Files API failed to process the product reference image.")
            time.sleep(2)
            current = client.files.get(name=file_name)

        raw_uri = getattr(current, "uri", None) or getattr(uploaded, "uri", None) or ""
        match = re.search(r"files/([a-zA-Z0-9]+)", raw_uri)
        normalized_uri = (
            f"https://generativelanguage.googleapis.com/files/{match.group(1)}"
            if match
            else raw_uri
        )
        return normalized_uri, (getattr(current, "mime_type", None) or mime_type)

    @classmethod
    def _persist_mp4(cls, job_id: str, video_bytes: bytes) -> str:
        """Upload final MP4 to Supabase Storage, falling back to local Django MEDIA_ROOT."""
        destination = f"social-videos/{job_id}.mp4"
        try:
            from uploads.supabase_storage import upload_to_supabase

            public_url = upload_to_supabase(
                video_bytes, destination, content_type="video/mp4"
            )
            if public_url:
                return str(public_url)
        except Exception as exc:
            logger.warning("Supabase upload unavailable for video %s (%s); saving to MEDIA_ROOT.", job_id, exc)

        media_root = getattr(settings, "MEDIA_ROOT", None) or os.path.join(
            settings.BASE_DIR, "media"
        )
        out_dir = os.path.join(str(media_root), "social-videos")
        os.makedirs(out_dir, exist_ok=True)
        out_path = os.path.join(out_dir, f"{job_id}.mp4")
        with open(out_path, "wb") as f:
            f.write(video_bytes)
        media_url = getattr(settings, "MEDIA_URL", "/media/").rstrip("/")
        return f"{media_url}/social-videos/{job_id}.mp4"

    @classmethod
    def _update_job(cls, job_id: str, **fields) -> None:
        SocialVideoJob.objects.filter(pk=job_id).update(**fields, updated_at=timezone.now())

    @classmethod
    def execute_job(cls, job_id: str) -> None:
        close_old_connections()
        api_key = ""
        tmp_img_path: Optional[str] = None
        try:
            job = SocialVideoJob.objects.select_related("product").get(pk=job_id)
            api_key, config_id = cls._resolve_api_key()

            cls._update_job(
                job_id,
                status="PREPARING",
                progress_percent=12,
                progress_stage="Uploading selected product reference image to Gemini...",
                error_message="",
            )

            client = genai.Client(
                api_key=api_key,
                http_options=types.HttpOptions(timeout=900_000),
            )

            img_uri: Optional[str] = None
            img_mime: Optional[str] = None
            if job.product_image_url:
                downloaded = cls._download_reference_image(job.product_image_url)
                if downloaded:
                    tmp_img_path, detected_mime = downloaded
                    img_uri, img_mime = cls._upload_image_to_gemini(
                        client, tmp_img_path, detected_mime
                    )

            # Turn 1: Generate 15s vertical (9:16) base detailing sequence
            cls._update_job(
                job_id,
                status="GENERATING_BASE",
                progress_percent=30,
                progress_stage="Generating 15s vertical detailing clip with Gemini Omni 1.2 Flash...",
            )

            input_parts_1: List[Dict[str, Any]] = []
            if img_uri and img_mime:
                input_parts_1.append(
                    {"type": "image", "uri": img_uri, "mime_type": img_mime}
                )
            input_parts_1.append({"type": "text", "text": job.segment_1_prompt})

            interaction_1 = client.interactions.create(
                model=VIDEO_MODEL,
                input=input_parts_1,
                response_format={
                    "type": "video",
                    "delivery": "uri",
                    "aspect_ratio": "9:16",
                    "duration": f"{BASE_CLIP_SECONDS}s",
                    "resolution": job.resolution or "720p",
                },
            )

            base_interaction_id = getattr(interaction_1, "id", "") or ""
            base_video = getattr(interaction_1, "output_video", None)
            if not base_video or not getattr(base_video, "uri", None):
                raise RuntimeError(
                    "Gemini Omni 1.2 Flash returned no video output for the base 15s clip. "
                    "Verify your Gemini API key has access to gemini-omni-1.2-flash and check regional availability."
                )

            usage_1 = getattr(interaction_1, "usage", None)
            tokens_1 = int(getattr(usage_1, "total_tokens", 0) or 0) if usage_1 else 0
            if config_id and tokens_1 > 0:
                KeyManager.record_usage(config_id, tokens_1)

            # Turn 2: Seamless extension (+5s to +10s) to reach 20–25s total
            extend_seconds = max(5, min(10, int(job.duration_seconds) - BASE_CLIP_SECONDS))
            cls._update_job(
                job_id,
                status="EXTENDING",
                progress_percent=65,
                progress_stage=f"Extending clip by +{extend_seconds}s for finish reveal & product hero shot ({job.duration_seconds}s total)...",
                base_interaction_id=base_interaction_id,
            )

            input_parts_2: List[Dict[str, Any]] = []
            if img_uri and img_mime:
                input_parts_2.append(
                    {"type": "image", "uri": img_uri, "mime_type": img_mime}
                )
            input_parts_2.append({"type": "text", "text": job.segment_2_prompt})

            final_interaction = interaction_1
            final_video = base_video
            if base_interaction_id:
                interaction_2 = client.interactions.create(
                    model=VIDEO_MODEL,
                    previous_interaction_id=base_interaction_id,
                    input=input_parts_2,
                    response_format={
                        "type": "video",
                        "delivery": "uri",
                        "aspect_ratio": "9:16",
                        "duration": f"{extend_seconds}s",
                        "resolution": job.resolution or "720p",
                    },
                )
                ext_video = getattr(interaction_2, "output_video", None)
                if ext_video and getattr(ext_video, "uri", None):
                    final_interaction = interaction_2
                    final_video = ext_video
                    usage_2 = getattr(interaction_2, "usage", None)
                    tokens_2 = int(getattr(usage_2, "total_tokens", 0) or 0) if usage_2 else 0
                    if config_id and tokens_2 > 0:
                        KeyManager.record_usage(config_id, tokens_2)
                else:
                    logger.warning(
                        "Extension turn returned empty video for job %s; falling back to 15s base clip.",
                        job_id,
                    )

            cls._update_job(
                job_id,
                status="UPLOADING",
                progress_percent=88,
                progress_stage="Downloading MP4 and saving to Logivis media storage...",
                final_interaction_id=getattr(final_interaction, "id", "") or base_interaction_id,
            )

            video_bytes = client.files.download(file=final_video.uri)
            if not video_bytes:
                raise RuntimeError("Downloaded video file was empty.")

            public_video_url = cls._persist_mp4(str(job.id), video_bytes)

            cls._update_job(
                job_id,
                status="COMPLETED",
                progress_percent=100,
                progress_stage="Ready for YouTube Shorts, TikTok & Facebook Reels",
                video_url=public_video_url,
                file_size_bytes=len(video_bytes),
                completed_at=timezone.now(),
            )
        except Exception as exc:
            sanitized = _sanitize_error(exc, api_key=api_key)
            logger.error("Social AI Video Job %s failed: %s", job_id, sanitized)
            cls._update_job(
                job_id,
                status="FAILED",
                progress_stage="Generation failed",
                error_message=sanitized,
            )
        finally:
            if tmp_img_path and os.path.exists(tmp_img_path):
                try:
                    os.remove(tmp_img_path)
                except OSError:
                    pass
            close_old_connections()

    @classmethod
    def launch_background_job(cls, job_id: str) -> None:
        try:
            from accounting.services.job_queue import enqueue_job

            enqueue_job(
                job_type="social_video_generation",
                payload={"video_job_id": str(job_id)},
                idempotency_key=f"social_video:{job_id}:{int(timezone.now().timestamp())}",
                max_attempts=2,
            )
            return
        except Exception as exc:
            logger.warning("Durable BackgroundJob enqueue unavailable (%s); falling back to thread.", exc)

        thread = threading.Thread(
            target=cls.execute_job,
            args=(str(job_id),),
            name=f"social-video-{str(job_id)[:8]}",
            daemon=True,
        )
        thread.start()
