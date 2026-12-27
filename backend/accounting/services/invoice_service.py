import io
import logging
import os
from decimal import Decimal
from pathlib import Path
from typing import Optional
from xml.sax.saxutils import escape as xml_escape

from django.conf import settings
from django.utils import timezone
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Image, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from accounting.models import JournalEntry, TaxInvoice
from accounting.services.ledger_service import ZERO, extract_order_financials

logger = logging.getLogger(__name__)

BRAND_NAVY = colors.HexColor("#0B192C")
BRAND_RED = colors.HexColor("#C2002F")
BRAND_INK = colors.HexColor("#0B1320")
BRAND_SLATE = colors.HexColor("#475569")
BRAND_MUTED = colors.HexColor("#64748B")
SURFACE_CARD = colors.HexColor("#F8FAFC")
BORDER_LIGHT = colors.HexColor("#E2E8F0")
STATUS_PAID_BG = colors.HexColor("#ECFDF5")
STATUS_PAID_FG = colors.HexColor("#065F46")
STATUS_PENDING_BG = colors.HexColor("#FFFBEB")
STATUS_PENDING_FG = colors.HexColor("#92400E")
STATUS_REFUND_BG = colors.HexColor("#FFF0F3")
STATUS_REFUND_FG = colors.HexColor("#991B1B")


def _fmt_lkr(val) -> str:
    try:
        dec = Decimal(str(val or "0.00")).quantize(Decimal("0.01"))
    except Exception:
        dec = ZERO
    return f"Rs. {dec:,.2f}"


def _resolve_logo_path() -> Optional[str]:
    """Locate the bundled Logivis logo PNG for PDF letterhead embedding."""
    candidates = [
        Path(__file__).resolve().parent.parent / "assets" / "logivis_logo.png",
        Path(getattr(settings, "BASE_DIR", ".")) / "accounting" / "assets" / "logivis_logo.png",
        Path(getattr(settings, "BASE_DIR", ".")).parent / "frontend" / "public" / "logo.png",
    ]
    for path in candidates:
        if path.is_file():
            return str(path)
    return None


def _build_logo_flowable() -> Optional[Image]:
    logo_path = _resolve_logo_path()
    if not logo_path:
        return None
    try:
        # logo.png is 760x500 (aspect ratio 1.52:1)
        return Image(logo_path, width=24 * mm, height=15.8 * mm)
    except Exception as exc:
        logger.warning("Could not load Logivis logo for PDF invoice (%s)", exc)
        return None


def _status_colors(payment_status: str):
    normalized = (payment_status or "").upper()
    if "PAID" in normalized:
        return STATUS_PAID_BG, STATUS_PAID_FG
    if "REFUND" in normalized or "CANCEL" in normalized or "VOID" in normalized:
        return STATUS_REFUND_BG, STATUS_REFUND_FG
    return STATUS_PENDING_BG, STATUS_PENDING_FG


def render_tax_invoice_pdf_bytes(invoice: TaxInvoice) -> bytes:
    """Render a branded Logivis Automotive LKAS Tax Invoice PDF into bytes."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=14 * mm,
        bottomMargin=16 * mm,
        title=f"Logivis Tax Invoice {invoice.invoice_number}",
    )

    page_w = A4[0] - doc.leftMargin - doc.rightMargin  # ~178 mm
    styles = getSampleStyleSheet()

    brand_title_style = ParagraphStyle(
        "LogivisBrandTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=15,
        leading=18,
        textColor=BRAND_NAVY,
        spaceAfter=1,
    )
    brand_sub_style = ParagraphStyle(
        "LogivisBrandSub",
        parent=styles["Normal"],
        fontSize=8,
        leading=11,
        textColor=BRAND_MUTED,
    )
    kicker_right_style = ParagraphStyle(
        "LogivisKickerRight",
        parent=styles["Normal"],
        alignment=2,
        fontName="Helvetica-Bold",
        fontSize=8,
        leading=10,
        textColor=BRAND_RED,
    )
    inv_num_right_style = ParagraphStyle(
        "LogivisInvNumRight",
        parent=styles["Normal"],
        alignment=2,
        fontName="Helvetica-Bold",
        fontSize=16,
        leading=20,
        textColor=BRAND_NAVY,
    )
    meta_right_style = ParagraphStyle(
        "LogivisMetaRight",
        parent=styles["Normal"],
        alignment=2,
        fontSize=8.5,
        leading=12,
        textColor=BRAND_SLATE,
    )
    card_title_style = ParagraphStyle(
        "LogivisCardTitle",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=7.5,
        leading=10,
        textColor=BRAND_MUTED,
        spaceAfter=4,
    )
    card_body_style = ParagraphStyle(
        "LogivisCardBody",
        parent=styles["Normal"],
        fontSize=8.8,
        leading=13,
        textColor=BRAND_INK,
    )
    item_cell_style = ParagraphStyle(
        "LogivisItemCell",
        parent=styles["Normal"],
        fontSize=8.5,
        leading=11.5,
        textColor=BRAND_INK,
    )
    footer_style = ParagraphStyle(
        "LogivisFooter",
        parent=styles["Normal"],
        fontSize=8,
        leading=11.5,
        textColor=BRAND_MUTED,
    )

    story = []

    # 1. Dual-tone top accent bar (Midnight Navy + Logivis Crimson)
    accent_bar = Table([["", ""]], colWidths=[page_w * 0.68, page_w * 0.32], rowHeights=[2.2 * mm])
    accent_bar.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, 0), BRAND_NAVY),
                ("BACKGROUND", (1, 0), (1, 0), BRAND_RED),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 0),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
            ]
        )
    )
    story.append(accent_bar)
    story.append(Spacer(1, 5 * mm))

    # 2. Branded Letterhead (Logo + Company Identity | Invoice Metadata & Status)
    logo_img = _build_logo_flowable()
    brand_text = Paragraph(
        "<b>LOGIVIS AUTOMOTIVE</b><br/>"
        "<font size='8' color='#64748B'>Genuine OEM Parts &amp; Tier-1 Car Care · Sri Lanka</font><br/>"
        "<font size='7.8' color='#475569'>Island-Wide, Sri Lanka · Tel: 077 3700 121 · orders@logivis.com · logivis.com</font>",
        brand_title_style,
    )

    if logo_img is not None:
        left_header = Table(
            [[logo_img, brand_text]],
            colWidths=[27 * mm, 81 * mm],
        )
        left_header.setStyle(
            TableStyle(
                [
                    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 0),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 2),
                    ("TOPPADDING", (0, 0), (-1, -1), 0),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
                ]
            )
        )
    else:
        left_header = brand_text

    status_label = xml_escape((invoice.payment_status or "PAID").replace("_", " ").upper())
    st_bg, st_fg = _status_colors(invoice.payment_status)
    status_pill = Table(
        [[Paragraph(f"<b>{status_label}</b>", ParagraphStyle("St", fontSize=7.5, textColor=st_fg, alignment=1))]],
        colWidths=[34 * mm],
    )
    status_pill.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), st_bg),
                ("BOX", (0, 0), (-1, -1), 0.5, st_fg),
                ("TOPPADDING", (0, 0), (-1, -1), 3),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    status_pill.hAlign = "RIGHT"

    right_header = Table(
        [
            [Paragraph("LKAS OFFICIAL TAX INVOICE", kicker_right_style)],
            [Paragraph(xml_escape(invoice.invoice_number), inv_num_right_style)],
            [
                Paragraph(
                    f"Order #: <b>LGV-{invoice.order_id:05d}</b><br/>"
                    f"Issue Date: <b>{xml_escape(invoice.issue_date.isoformat())}</b><br/>"
                    f"Currency: <b>LKR</b>",
                    meta_right_style,
                )
            ],
            [Spacer(1, 2 * mm)],
            [status_pill],
        ],
        colWidths=[68 * mm],
    )
    right_header.setStyle(
        TableStyle(
            [
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 0),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 1),
            ]
        )
    )

    header_tbl = Table([[left_header, right_header]], colWidths=[110 * mm, 68 * mm])
    header_tbl.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LINEBELOW", (0, 0), (-1, 0), 0.8, BORDER_LIGHT),
                ("BOTTOMPADDING", (0, 0), (-1, 0), 8),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ]
        )
    )
    story.append(header_tbl)
    story.append(Spacer(1, 6 * mm))

    # 3. Structured From / Bill-To Cards
    from_card = Table(
        [
            [Paragraph("ISSUED BY", card_title_style)],
            [
                Paragraph(
                    "<b>Logivis Automotive (Pvt) Ltd</b><br/>"
                    "Colombo, Sri Lanka<br/>"
                    "Tel: 077 3700 121<br/>"
                    "Email: orders@logivis.com · Web: logivis.com",
                    card_body_style,
                )
            ],
        ],
        colWidths=[86 * mm],
    )
    from_card.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), SURFACE_CARD),
                ("BOX", (0, 0), (-1, -1), 0.6, BORDER_LIGHT),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, 0), 8),
                ("BOTTOMPADDING", (0, -1), (-1, -1), 8),
            ]
        )
    )

    cust_name = xml_escape(invoice.customer_name or "Customer")
    cust_addr = xml_escape(invoice.billing_address or "Sri Lanka")
    cust_phone = xml_escape(invoice.customer_phone or "N/A")
    cust_email = xml_escape(invoice.customer_email or "N/A")

    bill_card = Table(
        [
            [Paragraph("BILL / SHIP TO", card_title_style)],
            [
                Paragraph(
                    f"<b>{cust_name}</b><br/>"
                    f"{cust_addr}<br/>"
                    f"Phone: {cust_phone}<br/>"
                    f"Email: {cust_email}",
                    card_body_style,
                )
            ],
        ],
        colWidths=[86 * mm],
    )
    bill_card.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), SURFACE_CARD),
                ("BOX", (0, 0), (-1, -1), 0.6, BORDER_LIGHT),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, 0), 8),
                ("BOTTOMPADDING", (0, -1), (-1, -1), 8),
            ]
        )
    )

    parties_tbl = Table([[from_card, Spacer(6 * mm, 1), bill_card]], colWidths=[86 * mm, 6 * mm, 86 * mm])
    parties_tbl.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 0),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
            ]
        )
    )
    story.append(parties_tbl)
    story.append(Spacer(1, 7 * mm))

    # 4. Line Items Table
    rows = [["#", "Item Description", "SKU", "Qty", "Unit Price", "Line Total"]]
    items = invoice.line_items or []
    for idx, item in enumerate(items, start=1):
        title = xml_escape(str(item.get("title") or "Automotive Part")[:80])
        sku = xml_escape(str(item.get("sku") or "—")[:18])
        rows.append(
            [
                str(idx),
                Paragraph(title, item_cell_style),
                sku,
                str(item.get("qty") or 1),
                _fmt_lkr(item.get("unit_price")),
                _fmt_lkr(item.get("line_total")),
            ]
        )
    if len(rows) == 1:
        rows.append(
            [
                "1",
                Paragraph(f"Order LGV-{invoice.order_id:05d}", item_cell_style),
                "—",
                "1",
                _fmt_lkr(invoice.total_lkr),
                _fmt_lkr(invoice.total_lkr),
            ]
        )

    items_tbl = Table(
        rows,
        colWidths=[10 * mm, 76 * mm, 26 * mm, 12 * mm, 27 * mm, 27 * mm],
        repeatRows=1,
    )
    items_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), BRAND_NAVY),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, 0), 8),
                ("FONTSIZE", (0, 1), (-1, -1), 8.5),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("ALIGN", (0, 0), (0, -1), "CENTER"),
                ("ALIGN", (3, 0), (-1, -1), "RIGHT"),
                ("FONTNAME", (5, 1), (5, -1), "Helvetica-Bold"),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, SURFACE_CARD]),
                ("LINEBELOW", (0, 1), (-1, -2), 0.4, BORDER_LIGHT),
                ("LINEBELOW", (0, -1), (-1, -1), 1.2, BRAND_NAVY),
                ("BOX", (0, 0), (-1, -1), 0.5, BORDER_LIGHT),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(items_tbl)
    story.append(Spacer(1, 6 * mm))

    # 5. Warranty Note (Left) + Totals Box (Right)
    subtotal_dec = Decimal(str(invoice.subtotal_lkr or "0.00"))
    tax_dec = Decimal(str(invoice.tax_lkr or "0.00"))
    total_dec = Decimal(str(invoice.total_lkr or "0.00"))
    discount_dec = max(ZERO, (subtotal_dec + tax_dec) - total_dec)

    totals_rows = [["Subtotal", _fmt_lkr(subtotal_dec)]]
    if discount_dec > ZERO:
        totals_rows.append(["Promo Discount", f"-{_fmt_lkr(discount_dec)}"])
    totals_rows.append(["Tax / VAT", _fmt_lkr(tax_dec)])
    totals_rows.append(["GRAND TOTAL (LKR)", _fmt_lkr(total_dec)])

    last_row = len(totals_rows) - 1
    totals_tbl = Table(totals_rows, colWidths=[40 * mm, 36 * mm])
    totals_style = [
        ("ALIGN", (0, 0), (-1, -1), "RIGHT"),
        ("FONTSIZE", (0, 0), (-1, last_row - 1), 8.8),
        ("TEXTCOLOR", (0, 0), (-1, last_row - 1), BRAND_SLATE),
        ("FONTNAME", (0, last_row), (-1, last_row), "Helvetica-Bold"),
        ("FONTSIZE", (0, last_row), (-1, last_row), 9.8),
        ("BACKGROUND", (0, last_row), (-1, last_row), BRAND_NAVY),
        ("TEXTCOLOR", (0, last_row), (-1, last_row), colors.white),
        ("LINEABOVE", (0, last_row), (-1, last_row), 1.5, BRAND_RED),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
    ]
    if discount_dec > ZERO:
        totals_style.append(("TEXTCOLOR", (0, 1), (-1, 1), STATUS_PAID_FG))
        totals_style.append(("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"))
    totals_tbl.setStyle(TableStyle(totals_style))

    warranty_box = Table(
        [
            [Paragraph("GENUINE PARTS &amp; WARRANTY GUARANTEE", card_title_style)],
            [
                Paragraph(
                    "All automotive parts supplied by Logivis Automotive are 100% genuine OEM or Tier-1 "
                    "quality. For fitment assistance, warranty claims, or exchanges, contact "
                    "<b>077 3700 121</b> or <b>orders@logivis.com</b>.",
                    footer_style,
                )
            ],
        ],
        colWidths=[96 * mm],
    )
    warranty_box.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), SURFACE_CARD),
                ("BOX", (0, 0), (-1, -1), 0.6, BORDER_LIGHT),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, 0), 8),
                ("BOTTOMPADDING", (0, -1), (-1, -1), 8),
            ]
        )
    )

    summary_row = Table([[warranty_box, Spacer(6 * mm, 1), totals_tbl]], colWidths=[96 * mm, 6 * mm, 76 * mm])
    summary_row.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 0),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
            ]
        )
    )
    story.append(summary_row)
    story.append(Spacer(1, 10 * mm))

    # 6. Footer bar
    footer_tbl = Table(
        [
            [
                Paragraph(
                    "This is a computer-generated LKAS-compliant tax invoice issued by Logivis Automotive — no signature required.",
                    footer_style,
                ),
                Paragraph(
                    "<b>100% Genuine Parts · logivis.com</b>",
                    ParagraphStyle("FootRight", parent=footer_style, alignment=2, textColor=BRAND_NAVY),
                ),
            ]
        ],
        colWidths=[122 * mm, 56 * mm],
    )
    footer_tbl.setStyle(
        TableStyle(
            [
                ("LINEABOVE", (0, 0), (-1, 0), 0.6, BORDER_LIGHT),
                ("TOPPADDING", (0, 0), (-1, 0), 6),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ]
        )
    )
    story.append(footer_tbl)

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
