import json
import logging
import os
import re
from datetime import date, timedelta
from decimal import Decimal
from typing import Any, Dict, Optional

from django.utils import timezone

logger = logging.getLogger(__name__)

ZERO = Decimal("0.00")


def _regex_extract_bill(text: str, filename: str = "") -> Dict[str, Any]:
    amount = ZERO
    for pattern in (
        r"(?:LKR|Rs\.?)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)",
        r"(?:grand\s*total|total\s*payable|total|amount|invoice\s*total)\s*[:=-]?\s*(?:LKR|Rs\.?)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)",
    ):
        match = re.search(pattern, text or "", flags=re.IGNORECASE)
        if match:
            try:
                val = Decimal(match.group(1).replace(",", "")).quantize(Decimal("0.01"))
                if val > ZERO:
                    amount = val
                    break
            except Exception:
                continue

    inv_match = re.search(
        r"(?:invoice\s*(?:no|#|number)|bill\s*(?:no|#))\s*[:=-]?\s*([A-Z0-9][A-Z0-9\-/]{2,30})",
        text or "",
        flags=re.IGNORECASE,
    )
    bill_number = inv_match.group(1).strip() if inv_match else ""

    today = timezone.localdate()
    return {
        "vendor_name": "",
        "bill_number": bill_number,
        "bill_date": today.isoformat(),
        "due_date": (today + timedelta(days=30)).isoformat(),
        "total_amount": str(amount),
        "currency": "LKR",
        "suggested_account_code": "1200" if re.search(r"stock|part|filter|oil|wiper|wax|polish", text or "", re.I) else "5200",
        "summary_notes": f"Regex extraction from {filename or 'email text'}",
        "confidence": 0.45 if amount > ZERO else 0.15,
        "extraction_method": "regex_fallback",
    }


def _resolve_gemini_api_key() -> Optional[str]:
    try:
        from ai_engine.services.key_manager import KeyManager

        key_info = KeyManager.get_active_key()
        if isinstance(key_info, tuple) and key_info[0]:
            return str(key_info[0]).strip()
        if isinstance(key_info, dict) and key_info.get("api_key"):
            return str(key_info["api_key"]).strip()
    except Exception:
        pass
    env_key = (os.environ.get("GEMINI_API_KEY") or "").strip()
    return env_key or None


def extract_vendor_bill_with_ai(
    *,
    text_content: str = "",
    file_bytes: Optional[bytes] = None,
    mime_type: str = "application/pdf",
    filename: str = "",
) -> Dict[str, Any]:
    """
    Use Gemini multimodal extraction to parse supplier PDF/image invoices or email text
    into structured LKAS VendorBill fields. Gracefully falls back to regex if Gemini is unavailable.
    """
    fallback = _regex_extract_bill(text_content, filename=filename)
    api_key = _resolve_gemini_api_key()
    if not api_key:
        return fallback

    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)
        prompt = (
            "Extract supplier invoice data for Logivis Automotive (Sri Lanka, currency LKR) "
            "and return ONLY valid JSON with these exact keys:\n"
            "{\n"
            '  "vendor_name": "string",\n'
            '  "bill_number": "string",\n'
            '  "bill_date": "YYYY-MM-DD",\n'
            '  "due_date": "YYYY-MM-DD",\n'
            '  "total_amount": "numeric string with 2 decimals, e.g. 24500.00",\n'
            '  "currency": "LKR",\n'
            '  "suggested_account_code": "1200 for parts/inventory purchases, 5100 for courier/shipping, or 5200 for general operating expenses",\n'
            '  "summary_notes": "short 1-sentence summary of items billed",\n'
            '  "confidence": 0.92\n'
            "}\n"
            "If a date is missing, use today's date for bill_date and +30 days for due_date."
        )

        contents: list[Any] = [prompt]
        if text_content:
            contents.append(f"Email/Document Text:\n{text_content[:6000]}")
        if file_bytes:
            contents.append(
                types.Part.from_bytes(
                    data=file_bytes,
                    mime_type=mime_type or "application/pdf",
                )
            )

        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=contents,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.1,
            ),
        )
        raw_text = (getattr(response, "text", None) or "").strip()
        parsed = json.loads(raw_text)
        if not isinstance(parsed, dict):
            return fallback

        today = timezone.localdate()
        # Validate and sanitize numeric total and ISO dates
        try:
            amt = Decimal(str(parsed.get("total_amount") or "0").replace(",", "")).quantize(Decimal("0.01"))
        except Exception:
            amt = Decimal(fallback["total_amount"])

        bill_date_str = str(parsed.get("bill_date") or today.isoformat()).strip()[:10]
        due_date_str = str(parsed.get("due_date") or (today + timedelta(days=30)).isoformat()).strip()[:10]
        try:
            date.fromisoformat(bill_date_str)
        except ValueError:
            bill_date_str = today.isoformat()
        try:
            date.fromisoformat(due_date_str)
        except ValueError:
            due_date_str = (today + timedelta(days=30)).isoformat()

        suggested_code = str(parsed.get("suggested_account_code") or "5200").strip()
        if suggested_code not in ("1200", "5100", "5200"):
            suggested_code = "5200"

        return {
            "vendor_name": str(parsed.get("vendor_name") or "").strip()[:160],
            "bill_number": str(parsed.get("bill_number") or fallback["bill_number"]).strip()[:80],
            "bill_date": bill_date_str,
            "due_date": due_date_str,
            "total_amount": str(amt),
            "currency": str(parsed.get("currency") or "LKR").strip()[:10],
            "suggested_account_code": suggested_code,
            "summary_notes": str(parsed.get("summary_notes") or "").strip()[:500],
            "confidence": float(parsed.get("confidence") or 0.85),
            "extraction_method": "gemini_2.5_flash",
        }
    except Exception as exc:
        logger.warning("Gemini bill extraction failed (%s); using regex fallback.", exc)
        return fallback
