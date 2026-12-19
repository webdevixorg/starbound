import io
import logging
import os
from decimal import Decimal
from typing import Optional

from django.conf import settings
from django.utils import timezone
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet

from accounting.models import JournalEntry, TaxInvoice
from accounting.services.ledger_service import ZERO, extract_order_financials

logger = logging.getLogger(__name__)

BRAND_RED = colors.HexColor("#C2002F")
BRAND_DARK = colors.HexColor("#111827")
BRAND_MUTED = colors.HexColor("#6B7280")
ROW_ALT = colors.HexColor("#F9FAFB")


def _fmt_lkr(val) -> str:
    try:
        dec = Decimal(str(val or "0.00")).quantize(Decimal("0.01"))
    except Exception:
        dec = ZERO
    return f"Rs. {dec:,.2f}"


def render_tax_invoice_pdf_bytes(invoice: TaxInvoice) -> bytes:
    """Render a branded Logivis Automotive LKAS Tax Invoice PDF into bytes."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
        title=f"Logivis Tax Invoice {invoice.invoice_number}",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "LogivisTitle",
        parent=styles["Heading1"],
        fontSize=20,
        textColor=BRAND_RED,
        spaceAfter=2,
    )
    subtitle_style = ParagraphStyle(
        "LogivisSub",
        parent=styles["Normal"],
        fontSize=9,
        textColor=BRAND_MUTED,
        leading=12,
    )
    label_style = ParagraphStyle(
        "Label",
        parent=styles["Normal"],
        fontSize=9,
        textColor=BRAND_DARK,
        leading=13,
    )

    story = []

    # Header banner
    header_data = [
        [
            Paragraph("<b>LOGIVIS AUTOMOTIVE</b>", title_style),
            Paragraph(
                f"<b>TAX INVOICE</b><br/>"
                f"<font size='9' color='#6B7280'>Invoice #: {invoice.invoice_number}<br/>"
                f"Date: {invoice.issue_date.isoformat()}<br/>"
                f"Order #: LGV-{invoice.order_id:05d}<br/>"
                f"Status: {invoice.payment_status.replace('_', ' ')}</font>",
                ParagraphStyle("RightHead", parent=styles["Normal"], alignment=2, fontSize=11, leading=14),
            ),
        ]
    ]
    header_tbl = Table(header_data, colWidths=[105 * mm, 69 * mm])
    header_tbl.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LINEBELOW", (0, 0), (-1, 0), 2, BRAND_RED),
                ("BOTTOMPADDING", (0, 0), (-1, 0), 10),
            ]
        )
    )
    story.append(header_tbl)
    story.append(Spacer(1, 6 * mm))

    # Company & Bill-To block
    meta_data = [
        [
            Paragraph(
                "<b>From:</b><br/>Logivis Automotive (Pvt) Ltd<br/>"
                "Colombo, Sri Lanka<br/>"
                "Web: logivis.com | Tel: 077 3700 121<br/>"
                "Email: orders@logivis.com",
                label_style,
            ),
            Paragraph(
                f"<b>Bill / Ship To:</b><br/>{invoice.customer_name}<br/>"
                f"{invoice.billing_address or 'Sri Lanka'}<br/>"
                f"Phone: {invoice.customer_phone or 'N/A'}<br/>"
                f"Email: {invoice.customer_email or 'N/A'}",
                label_style,
            ),
        ]
    ]
    meta_tbl = Table(meta_data, colWidths=[87 * mm, 87 * mm])
    meta_tbl.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP")]))
    story.append(meta_tbl)
    story.append(Spacer(1, 8 * mm))

    # Line items table
    rows = [["#", "Item Description", "SKU", "Qty", "Unit Price", "Line Total"]]
    items = invoice.line_items or []
    for idx, item in enumerate(items, start=1):
        rows.append(
            [
                str(idx),
                str(item.get("title") or "Automotive Part")[:56],
                str(item.get("sku") or "—")[:18],
                str(item.get("qty") or 1),
                _fmt_lkr(item.get("unit_price")),
                _fmt_lkr(item.get("line_total")),
            ]
        )
    if len(rows) == 1:
        rows.append(["1", f"Order LGV-{invoice.order_id:05d}", "—", "1", _fmt_lkr(invoice.total_lkr), _fmt_lkr(invoice.total_lkr)])

    items_tbl = Table(
        rows,
        colWidths=[10 * mm, 74 * mm, 26 * mm, 12 * mm, 26 * mm, 26 * mm],
        repeatRows=1,
    )
    items_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), BRAND_DARK),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("ALIGN", (3, 0), (-1, -1), "RIGHT"),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, ROW_ALT]),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#E5E7EB")),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(items_tbl)
    story.append(Spacer(1, 6 * mm))

    # Totals summary
    totals_rows = [
        ["Subtotal", _fmt_lkr(invoice.subtotal_lkr)],
        ["Tax / VAT", _fmt_lkr(invoice.tax_lkr)],
        ["Grand Total (LKR)", _fmt_lkr(invoice.total_lkr)],
    ]
    totals_tbl = Table(totals_rows, colWidths=[45 * mm, 35 * mm], hAlign="RIGHT")
    totals_tbl.setStyle(
        TableStyle(
            [
                ("ALIGN", (0, 0), (-1, -1), "RIGHT"),
                ("FONTSIZE", (0, 0), (-1, -1), 9.5),
                ("FONTNAME", (0, 2), (-1, 2), "Helvetica-Bold"),
                ("BACKGROUND", (0, 2), (-1, 2), BRAND_RED),
                ("TEXTCOLOR", (0, 2), (-1, 2), colors.white),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ("LINEABOVE", (0, 0), (-1, 0), 0.5, colors.HexColor("#D1D5DB")),
            ]
        )
    )
    story.append(totals_tbl)
    story.append(Spacer(1, 10 * mm))

    story.append(
        Paragraph(
            "This is a computer-generated LKAS-compliant tax invoice issued by Logivis Automotive. "
            "For fitment assistance, warranty claims, or exchanges, contact 077 3700 121 or orders@logivis.com.",
            subtitle_style,
        )
    )

    doc.build(story)
    return buffer.getvalue()


def _persist_invoice_pdf(invoice_number: str, pdf_bytes: bytes) -> str:
    try:
        from uploads.supabase_storage import upload_bytes_to_supabase

        destination = f"invoices/{invoice_number}.pdf"
        public_url = upload_bytes_to_supabase(
            pdf_bytes, destination, content_type="application/pdf"
        )
        if public_url:
            return str(public_url)
    except Exception as exc:
        logger.info("Supabase invoice upload fallback for %s (%s)", invoice_number, exc)

    media_root = getattr(settings, "MEDIA_ROOT", None) or os.path.join(settings.BASE_DIR, "media")
    out_dir = os.path.join(str(media_root), "invoices")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, f"{invoice_number}.pdf")
    with open(out_path, "wb") as fh:
        fh.write(pdf_bytes)
    media_url = getattr(settings, "MEDIA_URL", "/media/").rstrip("/")
    return f"{media_url}/invoices/{invoice_number}.pdf"


def generate_order_tax_invoice(
    order, *, journal_entry: Optional[JournalEntry] = None
) -> TaxInvoice:
    """Idempotently generate & persist a branded LKAS PDF Tax Invoice for an Order."""
    existing = TaxInvoice.objects.filter(order=order).first()
    if existing and existing.pdf_url:
        return existing

    fin = extract_order_financials(order)
    invoice_number = f"INV-{fin['order_number']}"
    payment_status = (
        TaxInvoice.PaymentStatus.COD_PENDING if fin["is_cod"] else TaxInvoice.PaymentStatus.PAID
    )

    invoice, _ = TaxInvoice.objects.update_or_create(
        order=order,
        defaults={
            "invoice_number": invoice_number,
            "issue_date": order.created_at.date() if order.created_at else timezone.localdate(),
            "customer_name": fin["recipient_name"][:160],
            "customer_email": fin["recipient_email"][:254],
            "customer_phone": fin["recipient_phone"][:40],
            "billing_address": fin["shipping_address"],
            "subtotal_lkr": fin["total_amount"],
            "tax_lkr": ZERO,
            "total_lkr": fin["total_amount"],
            "payment_status": payment_status,
            "line_items": fin["items"],
            "journal_entry": journal_entry,
        },
    )

    pdf_bytes = render_tax_invoice_pdf_bytes(invoice)
    pdf_url = _persist_invoice_pdf(invoice.invoice_number, pdf_bytes)
    invoice.pdf_url = pdf_url[:500]
    invoice.save(update_fields=["pdf_url", "updated_at"])
    return invoice
