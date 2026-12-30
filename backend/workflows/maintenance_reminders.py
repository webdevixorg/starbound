import json
import logging
import urllib.request
from datetime import timedelta
from typing import Any, Dict, List

from django.utils import timezone

from .models import (
    CustomerProfile,
    ExpoPushToken,
    MaintenanceReminderLog,
    Vehicle,
    VehiclePartReplacement,
)

logger = logging.getLogger(__name__)

EXPO_PUSH_ENDPOINT = "https://exp.host/--/api/v2/push/send"


def _latest_replacements_by_part(vehicle: Vehicle) -> List[VehiclePartReplacement]:
    """Return the most recent replacement record per part_key for a vehicle."""
    seen = {}
    for rec in VehiclePartReplacement.objects.filter(vehicle=vehicle).order_by(
        "-replaced_at_km", "-replaced_date", "-id"
    ):
        if rec.part_key not in seen:
            seen[rec.part_key] = rec
    return list(seen.values())


def evaluate_replacement_urgency(
    rec: VehiclePartReplacement,
    current_km: int | None,
    today=None,
) -> Dict[str, Any]:
    today = today or timezone.localdate()
    km_remaining = (rec.next_due_km - current_km) if current_km is not None else None
    days_remaining = (
        (rec.next_due_date - today).days if rec.next_due_date is not None else None
    )

    is_overdue = (km_remaining is not None and km_remaining <= 0) or (
        days_remaining is not None and days_remaining < 0
    )
    soon_km_threshold = max(500, int(round(rec.interval_km * 0.15)))
    is_due_soon = not is_overdue and (
        (km_remaining is not None and km_remaining <= soon_km_threshold)
        or (days_remaining is not None and days_remaining <= 14)
    )

    status = "overdue" if is_overdue else "due_soon" if is_due_soon else "ok"
    return {
        "status": status,
        "km_remaining": km_remaining,
        "days_remaining": days_remaining,
    }


def compute_due_reminders_for_customer(customer: CustomerProfile) -> List[Dict[str, Any]]:
    """Return all overdue and due-soon part replacements across the customer's vehicles."""
    today = timezone.localdate()
    alerts: List[Dict[str, Any]] = []
    vehicles = Vehicle.objects.filter(owner=customer).order_by("-id")

    for vehicle in vehicles:
        latest_records = _latest_replacements_by_part(vehicle)
        for rec in latest_records:
            info = evaluate_replacement_urgency(rec, vehicle.current_mileage_km, today=today)
            if info["status"] in ("overdue", "due_soon"):
                alerts.append(
                    {
                        "vehicle_id": vehicle.id,
                        "vehicle_label": f"{vehicle.year} {vehicle.make} {vehicle.model}",
                        "license_plate": vehicle.license_plate,
                        "replacement_id": rec.id,
                        "part_key": rec.part_key,
                        "part_label": rec.part_label,
                        "next_due_km": rec.next_due_km,
                        "next_due_date": rec.next_due_date.isoformat() if rec.next_due_date else None,
                        "current_mileage_km": vehicle.current_mileage_km,
                        "km_remaining": info["km_remaining"],
                        "days_remaining": info["days_remaining"],
                        "status": info["status"],
                        "promo_code": "COMBO10",
                    }
                )

    rank = {"overdue": 0, "due_soon": 1}
    alerts.sort(
        key=lambda a: (
            rank.get(a["status"], 2),
            a["km_remaining"] if a["km_remaining"] is not None else 999999,
        )
    )
    return alerts


def _send_expo_push(messages: List[Dict[str, Any]]) -> Dict[str, Any]:
    if not messages:
        return {"sent": 0, "errors": 0}
    sent = 0
    errors = 0
    # Expo Push API accepts up to 100 messages per batch
    for i in range(0, len(messages), 100):
        batch = messages[i : i + 100]
        req = urllib.request.Request(
            EXPO_PUSH_ENDPOINT,
            data=json.dumps(batch).encode("utf-8"),
            headers={
                "Accept": "application/json",
                "Accept-Encoding": "gzip, deflate",
                "Content-Type": "application/json",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                if 200 <= resp.status < 300:
                    sent += len(batch)
                else:
                    errors += len(batch)
        except Exception as exc:
            logger.warning("Expo Push dispatch failed: %s", exc)
            errors += len(batch)
    return {"sent": sent, "errors": errors}


def dispatch_daily_maintenance_reminders() -> Dict[str, Any]:
    """
    Scan all customer vehicles for overdue / due-soon part replacements (<= 14 days or <= 500 km),
    deduplicate against reminders sent in the last 7 days, and dispatch Expo Push Notifications.
    """
    today = timezone.localdate()
    dedupe_cutoff = timezone.now() - timedelta(days=7)

    vehicles = Vehicle.objects.select_related("owner", "owner__user").all()
    checked = 0
    due_found = 0
    skipped_recent = 0
    push_messages: List[Dict[str, Any]] = []
    logs_to_create: List[MaintenanceReminderLog] = []

    for vehicle in vehicles:
        checked += 1
        user = vehicle.owner.user
        tokens = list(
            ExpoPushToken.objects.filter(user=user, is_active=True).values_list("token", flat=True)
        )
        latest_records = _latest_replacements_by_part(vehicle)

        for rec in latest_records:
            info = evaluate_replacement_urgency(rec, vehicle.current_mileage_km, today=today)
            if info["status"] not in ("overdue", "due_soon"):
                continue
            due_found += 1

            already_sent = MaintenanceReminderLog.objects.filter(
                vehicle=vehicle,
                replacement=rec,
                sent_at__gte=dedupe_cutoff,
            ).exists()
            if already_sent:
                skipped_recent += 1
                continue

            prefix = "OVERDUE" if info["status"] == "overdue" else "DUE SOON"
            due_detail = (
                f"{abs(info['km_remaining']):,} km overdue"
                if info["km_remaining"] is not None and info["km_remaining"] <= 0
                else f"{info['km_remaining']:,} km left"
                if info["km_remaining"] is not None
                else f"due {rec.next_due_date}"
            )
            title = f"{prefix}: {rec.part_label} ({vehicle.license_plate})"
            body = (
                f"Your {vehicle.year} {vehicle.make} {vehicle.model} {rec.part_label} is {due_detail}. "
                f"Tap to reorder genuine OEM parts with 10% off (COMBO10)."
            )

            for tok in tokens:
                push_messages.append(
                    {
                        "to": tok,
                        "sound": "default",
                        "title": title,
                        "body": body,
                        "data": {
                            "type": "maintenance_reminder",
                            "vehicleId": vehicle.id,
                            "partKey": rec.part_key,
                            "promoCode": "COMBO10",
                        },
                    }
                )

            logs_to_create.append(
                MaintenanceReminderLog(
                    vehicle=vehicle,
                    replacement=rec,
                    channel="expo_push" if tokens else "in_app",
                    status="sent" if tokens else "queued_in_app",
                    message=body,
                )
            )

    push_result = _send_expo_push(push_messages)
    if logs_to_create:
        MaintenanceReminderLog.objects.bulk_create(logs_to_create)

    return {
        "vehicles_checked": checked,
        "due_found": due_found,
        "skipped_recent": skipped_recent,
        "push_sent": push_result["sent"],
        "push_errors": push_result["errors"],
        "logged": len(logs_to_create),
    }
