import json
import logging
import os
from typing import Any, Dict, List, Optional

from django.db.models import Q

from ai_engine.services.gemini_service import GeminiService
from ai_engine.services.key_manager import KeyManager
from app.product.models import Product

from .models import ObdDtcDefinition, Vehicle, VehicleObdScanLog, VehiclePartReplacement

logger = logging.getLogger(__name__)

DIAGNOSIS_RESPONSE_SCHEMA: Dict[str, Any] = {
    "type": "object",
    "properties": {
        "urgency": {
            "type": "string",
            "enum": ["safe_to_drive", "service_soon", "inspect_immediately", "do_not_drive"],
        },
        "headline": {"type": "string"},
        "summary": {"type": "string"},
        "likely_causes": {"type": "array", "items": {"type": "string"}},
        "recommended_checks": {"type": "array", "items": {"type": "string"}},
        "sri_lanka_tips": {"type": "array", "items": {"type": "string"}},
    },
    "required": [
        "urgency",
        "headline",
        "summary",
        "likely_causes",
        "recommended_checks",
        "sri_lanka_tips",
    ],
}

DIAGNOSIS_SYSTEM_PROMPT = """You are the Senior Automotive Diagnostic Engineer at Logivis Automotive Sri Lanka.
Analyze the customer's exact vehicle, powertrain (ev, hybrid, diesel, or petrol), mileage, maintenance history, live OBD-II telemetry, and resolved SAE J2012/OEM Diagnostic Trouble Codes (DTCs).
Rules:
- Be accurate, calm, practical, and honest. Never invent fault codes or claim a part fixes something unrelated.
- Respect `vehicle.powertrain` strictly:
  - For pure Battery Electric Vehicles ("ev", e.g., Nissan LEAF, BYD Atto 3/Dolphin, MG4/ZS EV, Tesla, Hyundai Ioniq 5), NEVER mention or recommend engine oil, oil filters, engine air filters, spark plugs, petrol/fuel additives, or CVT/combustion transmissions. Focus on HV traction battery SOH & cell balance, 12V auxiliary battery health, inverter/battery coolant, cabin air filter, DOT 4 brake fluid, wiper blades, and tyres.
  - For diesel vehicles ("diesel"), never recommend spark plugs or 0W-20 petrol hybrid oils.
- Tailor advice to Sri Lankan driving conditions (tropical heat, hill-country climbs, dusty roads, RON 92/95 fuel quality for petrol/hybrid, thermal battery care for EVs, authentic OEM fluids).
- Choose urgency strictly:
  - "do_not_drive": flashing MIL / severe misfire, brake/ABS failure, overheating (>108C), HV isolation fault, or loss of oil pressure.
  - "inspect_immediately": critical fault codes (active misfires, HV battery/inverter cooling, transmission MIL, low 12V <11.8V).
  - "service_soon": warning DTCs (O2/catalyst/air-fuel/EVAP) or overdue maintenance items.
  - "safe_to_drive": 0 DTCs and healthy telemetry/maintenance.
- Keep headline under 90 characters, summary 2-4 crisp sentences, likely_causes 2-5 bullets, recommended_checks 2-5 actionable steps, sri_lanka_tips 1-3 practical local notes."""


_PURE_EV_TOKENS = (
    "leaf",
    "aze0",
    "ze0",
    "ze1",
    "atto 3",
    "dolphin",
    "byd seal",
    "yuan plus",
    "mg4",
    "zs ev",
    "ioniq 5",
    "ioniq 6",
    "kona ev",
    "ev6",
    "ev9",
    "bz4x",
    "model 3",
    "model y",
    "model s",
    "model x",
    "omoda e5",
    "ariya",
    "id.3",
    "id.4",
    "taycan",
    "ora good cat",
    "binguo",
    "air ev",
    "electric",
    "bev",
)

_HYBRID_EXCLUSION_TOKENS = ("hybrid", "phev", "plug-in", "e-power", "e:hev")

_DIESEL_TOKENS = (
    "diesel",
    "kdh",
    "hiace",
    "hilux",
    "land cruiser",
    "prado",
    "montero",
    "pajero",
    "l200",
    "triton",
    "caravan",
    "navara",
    "bongo",
    "canter",
    "elf",
    "d-max",
    "bolero",
    "commuter",
)

_HYBRID_TOKENS = (
    "hybrid",
    "phev",
    "aqua",
    "prius",
    "vezel",
    "fit gp",
    "grace",
    "insight",
    "e-power",
    "e:hev",
    "c-hr",
    "nke165",
)

_OEM_MAKE_TOKENS = (
    "toyota",
    "honda",
    "suzuki",
    "nissan",
    "mitsubishi",
    "mazda",
    "subaru",
    "daihatsu",
    "hyundai",
    "kia",
    "bmw",
    "mercedes",
    "audi",
    "volkswagen",
)


def _classify_powertrain(vehicle: Vehicle) -> str:
    """Returns 'ev', 'diesel', 'hybrid', or 'petrol' for the given vehicle."""
    combined = f"{vehicle.make or ''} {vehicle.model or ''} {vehicle.vin_number or ''}".lower()
    is_hybrid_tagged = any(tok in combined for tok in _HYBRID_EXCLUSION_TOKENS)
    if not is_hybrid_tagged and (
        any(tok in combined for tok in _PURE_EV_TOKENS)
        or " ev" in combined
        or combined.endswith(" ev")
    ):
        return "ev"
    if any(tok in combined for tok in _DIESEL_TOKENS):
        return "diesel"
    if is_hybrid_tagged or any(tok in combined for tok in _HYBRID_TOKENS):
        return "hybrid"
    return "petrol"


def _resolve_codes(codes: List[str], make: str) -> List[Dict[str, Any]]:
    clean = list(dict.fromkeys(str(c).strip().upper() for c in codes if str(c).strip()))
    if not clean:
        return []
    norm_make = make.strip().upper()
    rows = list(ObdDtcDefinition.objects.filter(code__in=clean))
    grouped: Dict[str, List[ObdDtcDefinition]] = {}
    for row in rows:
        grouped.setdefault(row.code, []).append(row)

    out: List[Dict[str, Any]] = []
    for code in clean:
        candidates = grouped.get(code, [])
        chosen = None
        if norm_make:
            for r in candidates:
                if r.manufacturer == norm_make:
                    chosen = r
                    break
        if chosen is None:
            for r in candidates:
                if r.manufacturer == "GENERIC" or r.is_generic:
                    chosen = r
                    break
        if chosen is None and candidates:
            chosen = candidates[0]

        if chosen:
            out.append(
                {
                    "code": chosen.code,
                    "manufacturer": chosen.manufacturer,
                    "title": chosen.title,
                    "system": chosen.system,
                    "severity": chosen.severity,
                    "description": chosen.description,
                    "driver_advice": chosen.driver_advice,
                }
            )
        else:
            out.append(
                {
                    "code": code,
                    "manufacturer": "GENERIC",
                    "title": f"OBD-II Trouble Code {code}",
                    "system": "Diagnostics",
                    "severity": "warning",
                    "description": "Reported by vehicle ECU.",
                    "driver_advice": "",
                }
            )
    return out


def _deterministic_diagnosis(
    vehicle: Vehicle,
    resolved_dtcs: List[Dict[str, Any]],
    telemetry: Dict[str, Any],
) -> Dict[str, Any]:
    powertrain = _classify_powertrain(vehicle)
    has_critical = any(d.get("severity") == "critical" for d in resolved_dtcs)
    coolant = telemetry.get("coolantTempC")
    volt = telemetry.get("batteryVoltage")

    if (isinstance(coolant, (int, float)) and coolant >= 108) or any(
        d["code"] in ("P0AA6", "P31E7", "C1310") for d in resolved_dtcs
    ):
        urgency = "do_not_drive"
    elif has_critical or (isinstance(volt, (int, float)) and volt < 11.8):
        urgency = "inspect_immediately"
    elif resolved_dtcs:
        urgency = "service_soon"
    else:
        urgency = "safe_to_drive"

    if not resolved_dtcs:
        headline = f"{vehicle.year} {vehicle.make} {vehicle.model} — No Active Fault Codes"
        if powertrain == "ev":
            summary = (
                f"Your {vehicle.year} {vehicle.make} {vehicle.model} ({vehicle.license_plate}) shows no stored OBD-II/EV trouble codes. "
                f"Keep up with regular EV checks—cabin air filter, DOT 4 brake fluid, wiper blades, 12V auxiliary battery voltage, and HV battery cell balance."
            )
            checks = [
                "Monitor HV battery SOH and cell voltage delta periodically, especially after long trips or fast charging.",
                "Keep 12V auxiliary battery healthy (12.4V–12.7V resting; 13.4V–14.4V in READY mode) to prevent false EV CAN errors.",
            ]
        else:
            summary = (
                f"Your {vehicle.year} {vehicle.make} {vehicle.model} ({vehicle.license_plate}) shows no stored OBD-II trouble codes. "
                f"Continue regular oil, filter, and fluid replacement intervals to keep the engine and transmission healthy."
            )
            checks = [
                "Keep odometer mileage updated in Logivis Garage for automatic next-service alerts.",
                "Check 12V battery voltage periodically (healthy resting voltage is 12.4V–12.7V; engine running 13.8V–14.4V).",
            ]
        causes = ["No active ECU malfunctions detected in this diagnostic snapshot."]
    else:
        codes_str = ", ".join(d["code"] for d in resolved_dtcs[:4])
        headline = f"{len(resolved_dtcs)} Fault Code(s) Detected ({codes_str})"
        summary = " ".join(
            f"{d['code']}: {d['title']} ({d['system']})." for d in resolved_dtcs[:3]
        )
        causes = [
            f"{d['code']} — {d['title']}" + (f": {d['description']}" if d.get("description") and d["description"] != d["title"] else "")
            for d in resolved_dtcs[:5]
        ]
        checks = [
            d["driver_advice"]
            for d in resolved_dtcs
            if d.get("driver_advice")
        ][:4] or [
            "Verify battery voltage and inspect connectors/sensors associated with the reported codes.",
            "Have a qualified technician inspect freeze-frame data before clearing trouble codes.",
        ]

    if powertrain == "ev":
        tips = [
            "In Sri Lanka's tropical heat, avoid back-to-back DC fast charging when the HV battery pack is hot (>40°C) and keep daily AC charging around 20%–80%.",
            "Replace the cabin air filter every 10,000–15,000 km and flush DOT 4 brake fluid every 2 years to keep regenerative/hydraulic braking crisp.",
        ]
    else:
        tips = [
            "In Sri Lanka's tropical heat & dusty traffic, inspect engine & cabin air filters every 10,000–15,000 km.",
            "Always use manufacturer-specified OEM fluids (e.g. Toyota SLLC/CVT FE, Honda HCF-2, Suzuki ECSTAR) rather than universal substitutes.",
        ]

    return {
        "urgency": urgency,
        "headline": headline[:95],
        "summary": summary,
        "likely_causes": causes,
        "recommended_checks": checks,
        "sri_lanka_tips": tips,
    }


def diagnose_vehicle_with_ai(
    vehicle: Vehicle,
    dtc_codes: Optional[List[str]] = None,
    telemetry: Optional[Dict[str, Any]] = None,
    notes: str = "",
) -> Dict[str, Any]:
    telemetry = telemetry or {}
    codes = list(dtc_codes or [])
    powertrain = _classify_powertrain(vehicle)

    # If caller didn't pass explicit DTC codes, pull from the vehicle's latest OBD scan log
    latest_scan = VehicleObdScanLog.objects.filter(vehicle=vehicle).first()
    if not codes and latest_scan and isinstance(latest_scan.dtc_codes, list):
        for entry in latest_scan.dtc_codes:
            if isinstance(entry, dict) and entry.get("code"):
                codes.append(str(entry["code"]))
            elif isinstance(entry, str) and entry.strip():
                codes.append(entry.strip())
    if not telemetry and latest_scan and isinstance(latest_scan.live_data, dict):
        telemetry = latest_scan.live_data

    resolved_dtcs = _resolve_codes(codes, vehicle.make)
    recent_replacements = list(
        VehiclePartReplacement.objects.filter(vehicle=vehicle)[:10].values(
            "part_label", "replaced_at_km", "next_due_km", "replaced_date", "next_due_date"
        )
    )

    context = {
        "vehicle": {
            "year": vehicle.year,
            "make": vehicle.make,
            "model": vehicle.model,
            "powertrain": powertrain,
            "license_plate": vehicle.license_plate,
            "vin_number": vehicle.vin_number,
            "current_mileage_km": vehicle.current_mileage_km,
            "last_service_date": vehicle.last_service_date.isoformat() if vehicle.last_service_date else None,
        },
        "dtc_codes": resolved_dtcs,
        "live_telemetry": telemetry,
        "recent_part_replacements": [
            {
                **r,
                "replaced_date": r["replaced_date"].isoformat() if r["replaced_date"] else None,
                "next_due_date": r["next_due_date"].isoformat() if r["next_due_date"] else None,
            }
            for r in recent_replacements
        ],
        "driver_notes": notes,
    }

    prompt = f"VEHICLE_DIAGNOSTIC_CONTEXT_JSON:\n{json.dumps(context, ensure_ascii=False)}"
    model_used = "deterministic-dtc-engine"
    result: Optional[Dict[str, Any]] = None

    try:
        api_key = ""
        model_name = "gemini-helium"
        config_id = None
        try:
            api_key, model_name, config_id = KeyManager.get_active_credentials()
        except Exception:
            api_key = (os.environ.get("GEMINI_API_KEY") or "").strip()
            model_name = "gemini-helium"

        if api_key:
            raw_text, tokens, resolved_model = GeminiService._invoke_interactions_api(
                api_key=api_key,
                model_name=model_name,
                user_input=prompt,
                system_instruction=DIAGNOSIS_SYSTEM_PROMPT,
                response_schema=DIAGNOSIS_RESPONSE_SCHEMA,
            )
            parsed = json.loads(raw_text)
            if isinstance(parsed, dict) and parsed.get("summary"):
                result = parsed
                model_used = resolved_model
                if config_id:
                    KeyManager.record_usage(config_id, tokens)
    except Exception as exc:
        logger.warning("Gemini vehicle diagnosis fallback triggered: %s", exc)

    if result is None:
        result = _deterministic_diagnosis(vehicle, resolved_dtcs, telemetry)

    return {
        **result,
        "vehicle_label": f"{vehicle.year} {vehicle.make} {vehicle.model} ({vehicle.license_plate})",
        "resolved_dtcs": resolved_dtcs,
        "model_used": model_used,
    }


def _exclude_terms_q(terms: tuple[str, ...]) -> Q:
    q = Q()
    for term in terms:
        q |= Q(title__icontains=term) | Q(categories__name__icontains=term)
    return q


def _exclude_wrong_oem_makes_q(vehicle_make: str) -> Q:
    make_low = (vehicle_make or "").strip().lower()
    q = Q()
    for oem in _OEM_MAKE_TOKENS:
        if oem not in make_low:
            q |= Q(title__icontains=oem)
    return q


def build_vehicle_service_kit(vehicle: Vehicle) -> Dict[str, Any]:
    """
    Build a real, in-stock Service Maintenance Kit tailored to the customer's exact vehicle
    and powertrain (EV, Diesel, Hybrid, or Petrol) from live Logivis catalog products
    with genuine 10% COMBO10 Smart Bundle pricing.
    """
    make_token = (vehicle.make or "").strip()
    model_token = (vehicle.model or "").split("(")[0].strip()
    powertrain = _classify_powertrain(vehicle)
    vehicle_year = int(vehicle.year) if getattr(vehicle, "year", None) else None

    base_qs = (
        Product.objects.filter(status=Product.StatusChoices.PUBLISHED, stock_quantity__gt=0)
        .prefetch_related("images", "categories", "compatible_vehicles")
        .order_by("-is_featured", "-id")
    )

    # Always exclude 4T motorcycle / scooter oils from passenger car maintenance bundles
    motorcycle_excl = _exclude_terms_q(("4t", "motorcycle", "scooter", "20w-50"))
    base_qs = base_qs.exclude(motorcycle_excl)

    # Each slot: (slot_label, model_match_keywords, universal_fallback_keywords)
    # - model_match_keywords are matched strictly to this vehicle's model/make (no cross-make leak)
    # - universal_fallback_keywords (if non-empty) allow safe universal items (e.g. DOT 4 brake fluid,
    #   windscreen rain repellent, 12V jump starter, car care, or viscosity-matched synthetic oil).
    if powertrain == "ev":
        # Pure Battery Electric Vehicles NEVER need engine oil, oil filters, engine air filters, or spark plugs
        ev_ice_excl = _exclude_terms_q(
            (
                "engine oil",
                "motor oil",
                "0w-20",
                "0w20",
                "5w-30",
                "5w30",
                "5w-40",
                "10w-30",
                "10w-40",
                "oil filter",
                "engine air filter",
                "spark plug",
                "ignition coil",
                "fuel filter",
                "injection cleaner",
                "throttle body",
                "cvt",
                "hcf-2",
            )
        )
        base_qs = base_qs.exclude(ev_ice_excl)
        slots = [
            ("Cabin Air Filter", ["cabin filter", "cabin air"], []),
            (
                "Brake Fluid & Care",
                ["brake pad"],
                ["dot 4", "bf4", "brake fluid", "brake cleaner"],
            ),
            (
                "Wipers & Glass Visibility",
                ["wiper"],
                ["rain repellent", "windscreen cleaner", "glass cleaner"],
            ),
            ("EV Inverter Coolant", ["coolant", "sllc"], []),
            (
                "12V Roadside & EV Care",
                [],
                ["jump starter", "tyre inflator", "car shampoo", "wash & wax", "interior cleaner", "microfiber", "ceramic"],
            ),
        ]
    elif powertrain == "diesel":
        diesel_excl = _exclude_terms_q(("0w-20", "0w20", "spark plug", "ignition coil", "hybrid", "hcf-2"))
        base_qs = base_qs.exclude(diesel_excl)
        slots = [
            ("Oil Filter", ["oil filter"], []),
            (
                "Diesel Engine Oil",
                ["diesel", "ck-4", "dl-1", "acea c3", "15w-40", "10w-30", "5w-30"],
                ["diesel", "ck-4", "dl-1", "15w-40"],
            ),
            ("Cabin Air Filter", ["cabin filter", "cabin air"], []),
            ("Engine Air Filter", ["air filter"], []),
            ("Brake Fluid & Care", ["brake pad"], ["dot 4", "bf4", "brake fluid", "brake cleaner"]),
        ]
    else:
        # Petrol & Hybrid vehicles
        oil_keywords = (
            ["5w-30", "10w-30", "10w-40", "engine oil"]
            if (vehicle_year is not None and vehicle_year < 2007)
            else ["0w-20", "5w-30", "engine oil"]
        )
        oil_fallback_keywords = (
            ["5w-30", "10w-30", "10w-40"]
            if (vehicle_year is not None and vehicle_year < 2007)
            else ["0w-20", "5w-30"]
        )
        slots = [
            ("Oil Filter", ["oil filter"], []),
            ("Engine Oil", oil_keywords, oil_fallback_keywords),
            ("Cabin Air Filter", ["cabin filter", "cabin air"], []),
            ("Engine Air Filter", ["air filter"], []),
            ("Spark Plugs / CVT", ["spark plug", "cvt", "hcf-2"], []),
        ]

    wrong_make_excl = _exclude_wrong_oem_makes_q(make_token)
    picked_items: List[Dict[str, Any]] = []
    picked_ids = set()

    for slot_label, model_keywords, universal_keywords in slots:
        chosen = None

        if model_keywords:
            kw_q = Q()
            for kw in model_keywords:
                kw_q |= Q(title__icontains=kw) | Q(categories__name__icontains=kw)
            slot_qs = base_qs.filter(kw_q).exclude(id__in=picked_ids).distinct()
            if slot_label == "Engine Air Filter":
                slot_qs = slot_qs.exclude(Q(title__icontains="cabin") | Q(categories__name__icontains="cabin"))

            # Priority 1: matches BOTH make and model (or compatible_vehicles)
            if make_token and model_token:
                chosen = slot_qs.filter(
                    Q(title__icontains=model_token)
                    | Q(compatible_vehicles__name__icontains=model_token)
                    | Q(compatible_vehicles__parent__name__icontains=model_token)
                ).exclude(wrong_make_excl).first()

            # Priority 2: matches make (for make-specific OEM oils/coolants/filters)
            if chosen is None and make_token and slot_label in ("Engine Oil", "Diesel Engine Oil", "EV Inverter Coolant"):
                chosen = slot_qs.filter(
                    Q(title__icontains=make_token)
                    | Q(compatible_vehicles__name__icontains=make_token)
                    | Q(compatible_vehicles__parent__parent__name__icontains=make_token)
                ).first()

        # Priority 3: safe universal / cross-brand fallback ONLY from explicitly approved universal keywords
        # and excluding other manufacturers' OEM-branded parts/fluids.
        if chosen is None and universal_keywords:
            uni_q = Q()
            for kw in universal_keywords:
                uni_q |= Q(title__icontains=kw) | Q(categories__name__icontains=kw)
            uni_qs = (
                base_qs.filter(uni_q)
                .exclude(id__in=picked_ids)
                .exclude(wrong_make_excl)
                .distinct()
            )
            if vehicle_year is not None and vehicle_year < 2007 and slot_label == "Engine Oil":
                uni_qs = uni_qs.exclude(Q(title__icontains="0w-20") | Q(title__icontains="0w20"))
            chosen = uni_qs.first()

        if chosen is not None:
            picked_ids.add(chosen.id)
            sale = getattr(chosen, "sale_price", None)
            reg = getattr(chosen, "regular_price", None) or getattr(chosen, "price", 0)
            eff = float(sale if (sale and float(sale) > 0) else (reg or 0))
            first_img = chosen.images.first()
            image_path = ""
            if first_img:
                image_path = getattr(first_img, "image_path", "") or getattr(first_img, "image", "") or ""
                if hasattr(image_path, "url"):
                    image_path = image_path.url
            picked_items.append(
                {
                    "slot": slot_label,
                    "id": chosen.id,
                    "slug": chosen.slug,
                    "title": chosen.title,
                    "sku": chosen.sku,
                    "price_lkr": round(eff, 2),
                    "image": str(image_path),
                    "stock_quantity": int(chosen.stock_quantity or 0),
                }
            )

    regular_total = round(sum(item["price_lkr"] for item in picked_items), 2)
    discount_pct = 10.0 if len(picked_items) >= 2 else 0.0
    savings_lkr = round(regular_total * (discount_pct / 100.0), 2)
    bundle_total = round(max(0.0, regular_total - savings_lkr), 2)

    kit_prefix = "EV Maintenance Kit" if powertrain == "ev" else "Recommended Service Kit"
    return {
        "vehicle_id": vehicle.id,
        "vehicle_label": f"{vehicle.year} {vehicle.make} {vehicle.model}",
        "powertrain": powertrain,
        "kit_name": f"{kit_prefix} — {vehicle.make} {model_token or vehicle.model}",
        "promo_code": "COMBO10" if discount_pct > 0 else "",
        "discount_percent": discount_pct,
        "regular_total_lkr": regular_total,
        "savings_lkr": savings_lkr,
        "bundle_total_lkr": bundle_total,
        "free_shipping_unlocked": bundle_total >= 5000,
        "items": picked_items,
    }
