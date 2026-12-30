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
Analyze the customer's exact vehicle, mileage, maintenance history, live OBD-II telemetry, and resolved SAE J2012/OEM Diagnostic Trouble Codes (DTCs).
Rules:
- Be accurate, calm, practical, and honest. Never invent fault codes or claim a part fixes something unrelated.
- Tailor advice to Sri Lankan driving conditions (tropical heat, hill-country climbs, dusty roads, RON 92/95 fuel quality, hybrid inverter cooling, authentic OEM CVT/HCF-2/SLLC fluids).
- Choose urgency strictly:
  - "do_not_drive": flashing MIL / severe misfire, brake/ABS failure, overheating (>108C), HV isolation fault, or loss of oil pressure.
  - "inspect_immediately": critical fault codes (active misfires, HV battery/inverter cooling, transmission MIL, low 12V <11.8V).
  - "service_soon": warning DTCs (O2/catalyst/air-fuel/EVAP) or overdue maintenance items.
  - "safe_to_drive": 0 DTCs and healthy telemetry/maintenance.
- Keep headline under 90 characters, summary 2-4 crisp sentences, likely_causes 2-5 bullets, recommended_checks 2-5 actionable steps, sri_lanka_tips 1-3 practical local notes."""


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
        summary = (
            f"Your {vehicle.year} {vehicle.make} {vehicle.model} ({vehicle.license_plate}) shows no stored OBD-II trouble codes. "
            f"Continue regular oil, filter, and fluid replacement intervals to keep the engine and transmission healthy."
        )
        causes = ["No active ECU malfunctions detected in this diagnostic snapshot."]
        checks = [
            "Keep odometer mileage updated in Logivis Garage for automatic next-service alerts.",
            "Check 12V battery voltage periodically (healthy resting voltage is 12.4V–12.7V; engine running 13.8V–14.4V).",
        ]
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


def build_vehicle_service_kit(vehicle: Vehicle) -> Dict[str, Any]:
    """
    Build a real, in-stock Service Maintenance Kit tailored to the customer's vehicle
    from live Logivis catalog products with genuine 10% COMBO10 Smart Bundle pricing.
    """
    make_token = (vehicle.make or "").strip()
    model_token = (vehicle.model or "").split("(")[0].strip()

    base_qs = (
        Product.objects.filter(status=Product.StatusChoices.PUBLISHED, stock_quantity__gt=0)
        .prefetch_related("images", "categories", "compatible_vehicles")
        .order_by("-is_featured", "-id")
    )

    slots = [
        ("Oil Filter", ["oil filter"]),
        ("Engine Oil", ["0w-20", "5w-30", "engine oil"]),
        ("Cabin Air Filter", ["cabin filter", "cabin air"]),
        ("Engine Air Filter", ["air filter"]),
        ("Spark Plugs / CVT", ["spark plug", "cvt", "hcf-2"]),
    ]

    picked_items: List[Dict[str, Any]] = []
    picked_ids = set()

    for slot_label, keywords in slots:
        kw_q = Q()
        for kw in keywords:
            kw_q |= Q(title__icontains=kw) | Q(categories__name__icontains=kw)

        slot_qs = base_qs.filter(kw_q).exclude(id__in=picked_ids).distinct()
        chosen = None

        # Priority 1: matches BOTH make and model
        if make_token and model_token:
            chosen = slot_qs.filter(
                Q(title__icontains=model_token)
                | Q(compatible_vehicles__name__icontains=model_token)
            ).first()
        # Priority 2: matches make
        if chosen is None and make_token:
            chosen = slot_qs.filter(
                Q(title__icontains=make_token)
                | Q(compatible_vehicles__name__icontains=make_token)
            ).first()
        # Priority 3: universal / top featured in-stock item in that service slot (e.g. 0W-20 synthetic oil)
        if chosen is None and slot_label == "Engine Oil":
            chosen = slot_qs.first()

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

    return {
        "vehicle_id": vehicle.id,
        "vehicle_label": f"{vehicle.year} {vehicle.make} {vehicle.model}",
        "kit_name": f"Recommended Service Kit — {vehicle.make} {model_token or vehicle.model}",
        "promo_code": "COMBO10" if discount_pct > 0 else "",
        "discount_percent": discount_pct,
        "regular_total_lkr": regular_total,
        "savings_lkr": savings_lkr,
        "bundle_total_lkr": bundle_total,
        "free_shipping_unlocked": bundle_total >= 5000,
        "items": picked_items,
    }
