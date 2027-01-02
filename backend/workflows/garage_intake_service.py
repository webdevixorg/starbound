import logging
import os
import re
import uuid
from typing import Any, Dict, Optional
from urllib.parse import quote

from django.conf import settings
from django.db import connection
from django.db.utils import OperationalError, ProgrammingError
from django.utils import timezone

from .models import GarageVehicleIntake, Vehicle, VehiclePartReplacement

logger = logging.getLogger(__name__)

BAY_STAGE_LABELS = dict(GarageVehicleIntake.BAY_STATUS_CHOICES)


def ensure_garage_intake_table() -> None:
    """Self-heal workflows_garagevehicleintake table on unmigrated databases."""
    try:
        GarageVehicleIntake.objects.exists()
        return
    except (OperationalError, ProgrammingError):
        pass

    with connection.cursor() as cursor:
        if connection.vendor == "postgresql":
            cursor.execute(
                """
                CREATE TABLE IF NOT EXISTS workflows_garagevehicleintake (
                    id uuid PRIMARY KEY,
                    public_token varchar(48) NOT NULL UNIQUE,
                    service_center_id integer NOT NULL REFERENCES workflows_servicecenterprofile(id) ON DELETE CASCADE,
                    vehicle_id integer NULL REFERENCES workflows_vehicle(id) ON DELETE SET NULL,
                    license_plate varchar(32) NOT NULL,
                    make varchar(80) NOT NULL,
                    model varchar(100) NOT NULL,
                    year integer NULL,
                    odometer_km integer NULL,
                    fuel_level varchar(16) NOT NULL DEFAULT '1/2',
                    customer_name varchar(120) NOT NULL DEFAULT '',
                    customer_phone varchar(32) NOT NULL DEFAULT '',
                    service_notes text NOT NULL DEFAULT '',
                    bay_status varchar(32) NOT NULL DEFAULT 'checked_in',
                    photos jsonb NOT NULL DEFAULT '[]'::jsonb,
                    workflow_events jsonb NOT NULL DEFAULT '[]'::jsonb,
                    created_at timestamptz NOT NULL DEFAULT NOW(),
                    updated_at timestamptz NOT NULL DEFAULT NOW()
                )
                """
            )
        else:
            cursor.execute(
                """
                CREATE TABLE IF NOT EXISTS workflows_garagevehicleintake (
                    id char(32) PRIMARY KEY,
                    public_token varchar(48) NOT NULL UNIQUE,
                    service_center_id integer NOT NULL,
                    vehicle_id integer NULL,
                    license_plate varchar(32) NOT NULL,
                    make varchar(80) NOT NULL,
                    model varchar(100) NOT NULL,
                    year integer NULL,
                    odometer_km integer NULL,
                    fuel_level varchar(16) NOT NULL DEFAULT '1/2',
                    customer_name varchar(120) NOT NULL DEFAULT '',
                    customer_phone varchar(32) NOT NULL DEFAULT '',
                    service_notes text NOT NULL DEFAULT '',
                    bay_status varchar(32) NOT NULL DEFAULT 'checked_in',
                    photos text NOT NULL DEFAULT '[]',
                    workflow_events text NOT NULL DEFAULT '[]',
                    created_at datetime NOT NULL,
                    updated_at datetime NOT NULL
                )
                """
            )


def get_public_tracking_url(public_token: str) -> str:
    base = (
        getattr(settings, "FRONTEND_URL", "")
        or os.getenv("FRONTEND_URL", "")
        or "https://www.logivis.com"
    ).rstrip("/")
    return f"{base}/service-track/{public_token}"


def _normalize_sl_phone(raw: str) -> Optional[str]:
    digits = re.sub(r"\D+", "", raw or "")
    if digits.startswith("0") and len(digits) == 10:
        return f"94{digits[1:]}"
    if digits.startswith("94") and len(digits) >= 11:
        return digits
    if len(digits) == 9 and digits.startswith("7"):
        return f"94{digits}"
    return None


def _build_whatsapp_url(phone: str, message: str) -> str:
    norm = _normalize_sl_phone(phone)
    encoded = quote(message)
    return f"https://wa.me/{norm}?text={encoded}" if norm else f"https://wa.me/?text={encoded}"


def dispatch_garage_sms_link(phone: str, message: str) -> Dict[str, Any]:
    """Send SMS via Dialog eSMS (and WhatsApp if configured) with the public web tracking link."""
    if not (phone or "").strip():
        return {"skipped": "no_phone"}

    result: Dict[str, Any] = {}
    try:
        from integrations.messaging import SriLankaSMSClient

        sms = SriLankaSMSClient()
        if sms.is_configured:
            result["sms"] = sms.send_sms(phone, message, allow_dry_run=False)
        else:
            result["sms"] = {"skipped": "not_configured"}
    except Exception as exc:
        logger.warning("Dialog eSMS dispatch failed for garage update (%s): %s", phone, exc)
        result["sms_error"] = str(exc)

    try:
        from integrations.messaging import WhatsAppCloudClient

        wa = WhatsAppCloudClient()
        if wa.is_configured:
            result["whatsapp"] = wa.send_text(phone, message, allow_dry_run=False)
    except Exception as exc:
        logger.debug("WhatsApp garage update skipped (%s): %s", phone, exc)

    return result


def match_and_sync_customer_vehicle(
    license_plate: str,
    odometer_km: Optional[int] = None,
) -> Optional[Vehicle]:
    """Auto-link a garage check-in to a registered customer Vehicle by normalized license plate."""
    norm = re.sub(r"[^A-Z0-9]", "", (license_plate or "").upper())
    if not norm:
        return None
    for v in Vehicle.objects.all().only("id", "license_plate", "current_mileage"):
        v_norm = re.sub(r"[^A-Z0-9]", "", (v.license_plate or "").upper())
        if v_norm == norm:
            if odometer_km and odometer_km > (v.current_mileage or 0):
                v.current_mileage = odometer_km
                v.save(update_fields=["current_mileage"])
            return v
    return None


def maybe_log_vehicle_part_replacement(
    intake: GarageVehicleIntake,
    stage: str,
    title: str,
    note: str,
) -> None:
    """When a garage logs an oil or filter change on a linked customer vehicle, record it in their maintenance history."""
    if not intake.vehicle_id:
        return
    combined = f"{stage} {title} {note}".lower()
    part_key = None
    part_name = None
    interval_km = 5000

    if "oil filter" in combined or ("oil" in combined and "filter" in combined):
        part_key = "engine_oil"
        part_name = "Engine Oil & Oil Filter"
        interval_km = 5000
    elif "engine oil" in combined or "oil change" in combined or stage == "oil_and_filters":
        part_key = "engine_oil"
        part_name = "Engine Oil"
        interval_km = 5000
    elif "air filter" in combined:
        part_key = "air_filter"
        part_name = "Engine Air Filter"
        interval_km = 15000
    elif "cabin filter" in combined or "ac filter" in combined:
        part_key = "cabin_filter"
        part_name = "Cabin / AC Filter"
        interval_km = 15000
    elif "brake" in combined:
        part_key = "brake_pads_front"
        part_name = "Brake Service / Pads"
        interval_km = 30000

    if not part_key:
        return

    try:
        VehiclePartReplacement.objects.create(
            vehicle_id=intake.vehicle_id,
            part_key=part_key,
            part_name=part_name,
            replaced_at_km=intake.odometer_km or intake.vehicle.current_mileage or 0,
            interval_km=interval_km,
            replaced_date=timezone.localdate(),
            notes=f"{intake.service_center.center_name}: {title}. {note}".strip()[:500],
        )
    except Exception as exc:
        logger.debug("Could not auto-log VehiclePartReplacement for intake %s: %s", intake.id, exc)


def save_garage_media_file(uploaded_file, request) -> Dict[str, str]:
    """Upload arrival photo or service video clip to Supabase Storage (with local MEDIA_ROOT fallback)."""
    orig_name = getattr(uploaded_file, "name", "") or "media.jpg"
    ext = os.path.splitext(orig_name)[1].lower() or ".jpg"
    content_type = getattr(uploaded_file, "content_type", "") or ""
    is_video = content_type.startswith("video/") or ext in (".mp4", ".mov", ".m4v", ".3gp", ".webm")
    if not content_type:
        content_type = "video/mp4" if is_video else "image/jpeg"

    media_type = "video" if is_video else "image"
    file_bytes = uploaded_file.read()
    rel_path = f"garage-media/{timezone.now().strftime('%Y/%m')}/{uuid.uuid4().hex}{ext}"

    url = ""
    try:
        from uploads.supabase_storage import upload_to_supabase

        url = upload_to_supabase(file_bytes, rel_path, content_type=content_type)
    except Exception as exc:
        logger.warning("Supabase upload unavailable for garage media, falling back to local storage: %s", exc)
        full_path = os.path.join(settings.MEDIA_ROOT, rel_path)
        os.makedirs(os.path.dirname(full_path), exist_ok=True)
        with open(full_path, "wb") as fh:
            fh.write(file_bytes)
        media_url = f"{settings.MEDIA_URL.rstrip('/')}/{rel_path}"
        url = request.build_absolute_uri(media_url) if request else media_url

    return {
        "url": url,
        "media_type": media_type,
        "content_type": content_type,
        "path": rel_path,
    }


def serialize_garage_intake(intake: GarageVehicleIntake, include_private: bool = True) -> Dict[str, Any]:
    tracking_url = get_public_tracking_url(intake.public_token)
    bay_label = BAY_STAGE_LABELS.get(intake.bay_status, intake.bay_status.replace("_", " ").title())
    vehicle_desc = " ".join(
        str(p) for p in (intake.year, intake.make, intake.model) if p
    ).strip()

    checkin_msg = (
        f"Logivis Partner Garage ({intake.service_center.center_name}): "
        f"Your {intake.license_plate} ({vehicle_desc}) is checked in"
        + (f" at {intake.odometer_km:,} km" if intake.odometer_km else "")
        + f". Track live photos & service video clips here: {tracking_url}"
    )

    events = list(intake.workflow_events or [])
    latest_title = events[0].get("title") if events else bay_label
    update_msg = (
        f"Logivis Service Update ({intake.license_plate}): {latest_title}. "
        f"Watch live service photos & video clips: {tracking_url}"
    )

    data: Dict[str, Any] = {
        "id": str(intake.id),
        "public_token": intake.public_token,
        "tracking_url": tracking_url,
        "service_center_name": intake.service_center.center_name,
        "service_center_phone": intake.service_center.phone,
        "service_center_city": intake.service_center.city,
        "license_plate": intake.license_plate,
        "make": intake.make,
        "model": intake.model,
        "year": intake.year,
        "odometer_km": intake.odometer_km,
        "fuel_level": intake.fuel_level,
        "customer_name": intake.customer_name,
        "service_notes": intake.service_notes,
        "bay_status": intake.bay_status,
        "bay_status_label": bay_label,
        "photos": intake.photos or [],
        "workflow_events": events,
        "created_at": intake.created_at.isoformat() if intake.created_at else None,
        "updated_at": intake.updated_at.isoformat() if intake.updated_at else None,
    }
    if include_private:
        data["customer_phone"] = intake.customer_phone
        data["customer_whatsapp_url"] = _build_whatsapp_url(intake.customer_phone, checkin_msg)
        data["whatsapp_update_url"] = _build_whatsapp_url(intake.customer_phone, update_msg)
    return data
