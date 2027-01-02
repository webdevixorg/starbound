import logging
import secrets
from typing import Any, Dict

from django.db import connection
from django.db.utils import OperationalError, ProgrammingError
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import DiagnosticEscalation

logger = logging.getLogger(__name__)


def ensure_diagnostic_escalation_table() -> None:
    """Self-heal workflows_diagnosticescalation table on unmigrated databases."""
    try:
        DiagnosticEscalation.objects.exists()
        return
    except (OperationalError, ProgrammingError):
        pass

    with connection.cursor() as cursor:
        if connection.vendor == "postgresql":
            cursor.execute(
                """
                CREATE TABLE IF NOT EXISTS workflows_diagnosticescalation (
                    id uuid PRIMARY KEY,
                    reference_code varchar(32) NOT NULL UNIQUE,
                    source_type varchar(24) NOT NULL DEFAULT 'customer',
                    submitted_by_id integer NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
                    service_center_id integer NULL REFERENCES workflows_servicecenterprofile(id) ON DELETE SET NULL,
                    license_plate varchar(32) NOT NULL DEFAULT '',
                    vehicle_label varchar(160) NOT NULL DEFAULT '',
                    odometer_km integer NULL,
                    contact_phone varchar(32) NOT NULL DEFAULT '',
                    dtc_codes jsonb NOT NULL DEFAULT '[]'::jsonb,
                    telemetry jsonb NOT NULL DEFAULT '{}'::jsonb,
                    symptoms_note text NOT NULL DEFAULT '',
                    status varchar(24) NOT NULL DEFAULT 'open',
                    advisor_response text NOT NULL DEFAULT '',
                    recommended_parts jsonb NOT NULL DEFAULT '[]'::jsonb,
                    advised_by_id integer NULL REFERENCES auth_user(id) ON DELETE SET NULL,
                    advised_at timestamptz NULL,
                    created_at timestamptz NOT NULL DEFAULT NOW(),
                    updated_at timestamptz NOT NULL DEFAULT NOW()
                )
                """
            )
        else:
            cursor.execute(
                """
                CREATE TABLE IF NOT EXISTS workflows_diagnosticescalation (
                    id char(32) PRIMARY KEY,
                    reference_code varchar(32) NOT NULL UNIQUE,
                    source_type varchar(24) NOT NULL DEFAULT 'customer',
                    submitted_by_id integer NOT NULL,
                    service_center_id integer NULL,
                    license_plate varchar(32) NOT NULL DEFAULT '',
                    vehicle_label varchar(160) NOT NULL DEFAULT '',
                    odometer_km integer NULL,
                    contact_phone varchar(32) NOT NULL DEFAULT '',
                    dtc_codes text NOT NULL DEFAULT '[]',
                    telemetry text NOT NULL DEFAULT '{}',
                    symptoms_note text NOT NULL DEFAULT '',
                    status varchar(24) NOT NULL DEFAULT 'open',
                    advisor_response text NOT NULL DEFAULT '',
                    recommended_parts text NOT NULL DEFAULT '[]',
                    advised_by_id integer NULL,
                    advised_at datetime NULL,
                    created_at datetime NOT NULL,
                    updated_at datetime NOT NULL
                )
                """
            )


def _is_central_advisor(user) -> bool:
    return bool(
        user
        and user.is_authenticated
        and (user.is_staff or user.is_superuser or hasattr(user, "staff_profile"))
    )


def _serialize_escalation(esc: DiagnosticEscalation) -> Dict[str, Any]:
    submitter = esc.submitted_by
    submitter_name = (
        f"{submitter.first_name} {submitter.last_name}".strip() or submitter.username
        if submitter
        else ""
    )
    advisor = esc.advised_by
    advisor_name = (
        f"{advisor.first_name} {advisor.last_name}".strip() or advisor.username
        if advisor
        else ""
    )
    return {
        "id": str(esc.id),
        "reference_code": esc.reference_code,
        "source_type": esc.source_type,
        "submitted_by_name": submitter_name,
        "submitted_by_email": getattr(submitter, "email", "") if submitter else "",
        "service_center_name": esc.service_center.center_name if esc.service_center else "",
        "license_plate": esc.license_plate,
        "vehicle_label": esc.vehicle_label,
        "odometer_km": esc.odometer_km,
        "contact_phone": esc.contact_phone,
        "dtc_codes": esc.dtc_codes or [],
        "telemetry": esc.telemetry or {},
        "symptoms_note": esc.symptoms_note,
        "status": esc.status,
        "advisor_response": esc.advisor_response,
        "recommended_parts": esc.recommended_parts or [],
        "advised_by_name": advisor_name,
        "advised_at": esc.advised_at.isoformat() if esc.advised_at else None,
        "created_at": esc.created_at.isoformat() if esc.created_at else None,
        "updated_at": esc.updated_at.isoformat() if esc.updated_at else None,
    }


class DiagnosticEscalationListCreateView(APIView):
    """
    Tenant-isolated DTC escalation endpoint:
      - Customers & partner garages POST DTC codes to Logivis central advisory and GET only their own records.
      - Central staff/admins GET all escalations to provide resolution advice.
    """

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        ensure_diagnostic_escalation_table()
        qs = DiagnosticEscalation.objects.select_related(
            "submitted_by", "service_center", "advised_by"
        )
        if not _is_central_advisor(request.user):
            # Strict tenant isolation: only return records created by this user
            qs = qs.filter(submitted_by=request.user)
        status_filter = (request.query_params.get("status") or "").strip().lower()
        if status_filter in ("open", "advised", "resolved"):
            qs = qs.filter(status=status_filter)
        return Response([_serialize_escalation(e) for e in qs[:100]])

    def post(self, request):
        ensure_diagnostic_escalation_table()
        data = request.data if isinstance(request.data, dict) else {}
        raw_codes = data.get("dtc_codes")
        if isinstance(raw_codes, str):
            dtc_codes = [c.strip().upper() for c in raw_codes.split(",") if c.strip()]
        elif isinstance(raw_codes, list):
            dtc_codes = [str(c).strip().upper() for c in raw_codes if str(c).strip()]
        else:
            dtc_codes = []

        if not dtc_codes:
            return Response(
                {"detail": "Provide at least one DTC code in dtc_codes."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        sc = getattr(request.user, "service_center_profile", None)
        source_type = "partner_garage" if sc else "customer"
        phone = str(
            data.get("contact_phone")
            or (getattr(sc, "phone", "") if sc else "")
            or getattr(getattr(request.user, "customer_profile", None), "phone", "")
            or ""
        ).strip()[:32]
        raw_odo = data.get("odometer_km")
        odo_val = int(raw_odo) if str(raw_odo or "").strip().isdigit() else None

        ref = f"DTC-{timezone.now().strftime('%Y%m%d')}-{secrets.token_hex(2).upper()}"
        esc = DiagnosticEscalation.objects.create(
            reference_code=ref,
            source_type=source_type,
            submitted_by=request.user,
            service_center=sc,
            license_plate=str(data.get("license_plate") or "").strip().upper()[:32],
            vehicle_label=str(data.get("vehicle_label") or "").strip()[:160],
            odometer_km=odo_val,
            contact_phone=phone,
            dtc_codes=dtc_codes[:50],
            telemetry=data.get("telemetry") if isinstance(data.get("telemetry"), dict) else {},
            symptoms_note=str(data.get("symptoms_note") or "").strip()[:2000],
            status="open",
        )

        # Alert central technical desk via Zoho Mail
        try:
            from integrations.zoho_mail import ZohoMailClient

            ZohoMailClient().send_admin_alert(
                subject=f"DTC Advisory Request {ref} ({source_type}) — {', '.join(dtc_codes[:5])}",
                html_content=(
                    f"<p><strong>{ref}</strong> submitted by {request.user.username} "
                    f"({sc.center_name if sc else 'Customer'}).</p>"
                    f"<p>Vehicle: {esc.license_plate} {esc.vehicle_label}</p>"
                    f"<p><strong>DTC Codes:</strong> {', '.join(dtc_codes)}</p>"
                    f"<p>Symptoms: {esc.symptoms_note or 'None provided'}</p>"
                ),
            )
        except Exception as exc:
            logger.debug("Admin DTC alert email skipped for %s: %s", ref, exc)

        return Response(_serialize_escalation(esc), status=status.HTTP_201_CREATED)


class DiagnosticEscalationDetailView(APIView):
    """
    Retrieve a single escalation (owner or central staff) or post technical advisory (central staff only).
    """

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, escalation_id: str):
        ensure_diagnostic_escalation_table()
        esc = get_object_or_404(
            DiagnosticEscalation.objects.select_related("submitted_by", "service_center", "advised_by"),
            id=escalation_id,
        )
        if not _is_central_advisor(request.user) and esc.submitted_by_id != request.user.id:
            return Response({"detail": "Not authorized."}, status=status.HTTP_403_FORBIDDEN)
        return Response(_serialize_escalation(esc))

    def patch(self, request, escalation_id: str):
        ensure_diagnostic_escalation_table()
        if not _is_central_advisor(request.user):
            return Response(
                {"detail": "Only Logivis central technical advisors can post resolution advice."},
                status=status.HTTP_403_FORBIDDEN,
            )

        esc = get_object_or_404(
            DiagnosticEscalation.objects.select_related("submitted_by", "service_center", "advised_by"),
            id=escalation_id,
        )
        data = request.data if isinstance(request.data, dict) else {}
        if "advisor_response" in data and data["advisor_response"] is not None:
            esc.advisor_response = str(data["advisor_response"]).strip()
            esc.advised_by = request.user
            esc.advised_at = timezone.now()
            if esc.status == "open":
                esc.status = "advised"
        if isinstance(data.get("recommended_parts"), list):
            esc.recommended_parts = [str(p).strip() for p in data["recommended_parts"] if str(p).strip()]
        new_status = str(data.get("status") or "").strip().lower()
        if new_status in ("open", "advised", "resolved"):
            esc.status = new_status
        esc.save()

        # Notify submitter via Zoho Mail + Dialog eSMS/WhatsApp when advice is posted
        if esc.advisor_response:
            submitter_email = getattr(esc.submitted_by, "email", "") if esc.submitted_by else ""
            if submitter_email:
                try:
                    from integrations.zoho_mail import ZohoMailClient

                    ZohoMailClient().send_email(
                        to_address=submitter_email,
                        subject=f"Logivis Technical Advisory for {esc.reference_code} ({', '.join((esc.dtc_codes or [])[:3])})",
                        html_content=(
                            f"<div style='font-family:Arial,sans-serif;max-width:600px;'>"
                            f"<h2 style='color:#C2002F;'>Technical Resolution Advice — {esc.reference_code}</h2>"
                            f"<p><strong>Vehicle:</strong> {esc.license_plate} {esc.vehicle_label}</p>"
                            f"<p><strong>DTC Codes:</strong> {', '.join(esc.dtc_codes or [])}</p>"
                            f"<p><strong>Advisor Recommendation:</strong><br/>{esc.advisor_response}</p>"
                            + (
                                f"<p><strong>Recommended Parts:</strong> {', '.join(esc.recommended_parts)}</p>"
                                if esc.recommended_parts
                                else ""
                            )
                            + "</div>"
                        ),
                    )
                except Exception as exc:
                    logger.debug("DTC advisory email skipped for %s: %s", esc.reference_code, exc)

            if esc.contact_phone:
                try:
                    from .garage_intake_service import dispatch_garage_sms_link

                    dispatch_garage_sms_link(
                        esc.contact_phone,
                        f"Logivis Technical Advisory ({esc.reference_code}): {esc.advisor_response[:240]}",
                    )
                except Exception as exc:
                    logger.debug("DTC advisory SMS skipped for %s: %s", esc.reference_code, exc)

        return Response(_serialize_escalation(esc))
