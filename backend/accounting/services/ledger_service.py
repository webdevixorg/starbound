import logging
from datetime import date
from decimal import Decimal
from typing import Any, Dict, Iterable, List, Optional, Tuple

from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone

from accounting.models import (
    Account,
    CourierShipment,
    JournalEntry,
    JournalLine,
    VendorBill,
)

logger = logging.getLogger(__name__)

ZERO = Decimal("0.00")

# LKAS-compliant default Chart of Accounts for Logivis Automotive (Sri Lanka)
DEFAULT_CHART_OF_ACCOUNTS: List[Tuple[str, str, str, str]] = [
    ("1010", "Operating Bank", Account.AccountType.ASSET, "Primary LKR commercial operating bank account."),
    ("1020", "Courier COD Receivable", Account.AccountType.ASSET, "Dedicated clearing account for Cash-on-Delivery parcels awaiting courier remittance."),
    ("1200", "Inventory", Account.AccountType.ASSET, "Automotive parts, lubricants, and detailing products held for sale."),
    ("2000", "Accounts Payable", Account.AccountType.LIABILITY, "Approved supplier and vendor bills awaiting payment."),
    ("3000", "Owner Equity", Account.AccountType.EQUITY, "Share capital and retained earnings."),
    ("4000", "Sales Revenue", Account.AccountType.REVENUE, "Gross product and automotive accessory sales revenue."),
    ("4100", "Sales Returns & Refunds", Account.AccountType.REVENUE, "Contra-revenue account for customer order refunds and cancellations."),
    ("5000", "Cost of Goods Sold", Account.AccountType.EXPENSE, "Direct acquisition cost of inventory sold to customers."),
    ("5100", "Courier & Delivery Fees", Account.AccountType.EXPENSE, "Local courier shipping charges and COD collection fees."),
    ("5200", "Operating Expenses", Account.AccountType.EXPENSE, "General business operating expenses and vendor overheads."),
]


def _to_decimal(value: Any, default: Decimal = ZERO) -> Decimal:
    if value is None or value == "":
        return default
    try:
        return Decimal(str(value)).quantize(Decimal("0.01"))
    except Exception:
        return default


def seed_default_chart_of_accounts() -> Dict[str, Any]:
    """Idempotently ensure all 10 LKAS baseline accounts exist."""
    created_codes: List[str] = []
    for code, name, account_type, description in DEFAULT_CHART_OF_ACCOUNTS:
        _, created = Account.objects.get_or_create(
            code=code,
            defaults={
                "name": name,
                "account_type": account_type,
                "description": description,
                "is_system": True,
                "is_active": True,
            },
        )
        if created:
            created_codes.append(code)
    return {
        "created_count": len(created_codes),
        "created_codes": created_codes,
        "total_accounts": Account.objects.count(),
    }


def _get_account(code: str) -> Account:
    account = Account.objects.filter(code=code).first()
    if account:
        return account
    seed_default_chart_of_accounts()
    account = Account.objects.filter(code=code).first()
    if not account:
        raise ValidationError(f"Account code '{code}' does not exist in Chart of Accounts.")
    return account


def post_balanced_journal(
    *,
    reference: str,
    entry_date: date,
    description: str,
    lines: Iterable[Dict[str, Any]],
    source_model: str = "Manual",
    source_id: str = "",
    created_by=None,
) -> Tuple[JournalEntry, bool]:
    """
    Atomically post a balanced double-entry JournalEntry.
    Returns (entry, created). Enforces idempotency via unique `reference` and
    strictly validates SUM(debit) == SUM(credit) > 0 before committing.
    """
    ref = (reference or "").strip()
    if not ref:
        raise ValidationError("Journal entry reference is required for idempotency.")

    existing = JournalEntry.objects.filter(reference=ref).first()
    if existing:
        return existing, False

    parsed_lines: List[Dict[str, Any]] = []
    total_debit = ZERO
    total_credit = ZERO

    for raw in lines:
        account_obj = raw.get("account")
        if not isinstance(account_obj, Account):
            account_code = raw.get("account_code")
            account_id = raw.get("account_id")
            if account_code:
                account_obj = _get_account(str(account_code).strip())
            elif account_id:
                account_obj = Account.objects.get(pk=account_id)
            else:
                raise ValidationError("Each journal line must specify an account_code or account_id.")

        debit = _to_decimal(raw.get("debit"), ZERO)
        credit = _to_decimal(raw.get("credit"), ZERO)
        memo = (raw.get("memo") or "").strip()[:255]

        if debit < ZERO or credit < ZERO:
            raise ValidationError("Debit and credit amounts must be non-negative.")
        if debit > ZERO and credit > ZERO:
            raise ValidationError(f"Account {account_obj.code} line cannot have both debit and credit.")
        if debit == ZERO and credit == ZERO:
            continue

        total_debit += debit
        total_credit += credit
        parsed_lines.append(
            {
                "account": account_obj,
                "debit": debit,
                "credit": credit,
                "memo": memo,
            }
        )

    if len(parsed_lines) < 2:
        raise ValidationError("A double-entry journal must contain at least two non-zero lines.")

    if total_debit != total_credit:
        raise ValidationError(
            f"Unbalanced journal entry: SUM(debit)={total_debit} != SUM(credit)={total_credit}."
        )

    if total_debit <= ZERO:
        raise ValidationError("Journal entry total must be greater than zero.")

    with transaction.atomic():
        # Double-check inside the atomic block to eliminate race conditions
        existing = JournalEntry.objects.select_for_update().filter(reference=ref).first()
        if existing:
            return existing, False

        entry = JournalEntry.objects.create(
            reference=ref,
            date=entry_date,
            description=(description or ref)[:255],
            source_model=(source_model or "Manual")[:50],
            source_id=str(source_id or "")[:64],
            is_posted=True,
            created_by=created_by,
        )

        JournalLine.objects.bulk_create(
            [
                JournalLine(
                    entry=entry,
                    account=line["account"],
                    debit=line["debit"],
                    credit=line["credit"],
                    memo=line["memo"],
                )
                for line in parsed_lines
            ]
        )
        return entry, True


def reverse_journal_entry(
    entry: JournalEntry,
    *,
    reason: str = "",
    created_by=None,
) -> JournalEntry:
    """
    Post an immutable reversing journal entry with swapped debits and credits.
    Original entry remains untouched except for linking `reversed_by`.
    """
    if entry.reversed_by_id:
        return entry.reversed_by

    rev_ref = f"REV-{entry.reference}"[:64]
    swapped_lines = [
        {
            "account": line.account,
            "debit": line.credit,
            "credit": line.debit,
            "memo": f"Reversal: {line.memo}"[:255] if line.memo else f"Reversal of {entry.reference}",
        }
        for line in entry.lines.select_related("account").all()
    ]
    desc = f"Reversal of {entry.reference}"
    if reason:
        desc = f"{desc} — {reason}"

    with transaction.atomic():
        rev_entry, _ = post_balanced_journal(
            reference=rev_ref,
            entry_date=timezone.localdate(),
            description=desc[:255],
            lines=swapped_lines,
            source_model="Reversal",
            source_id=str(entry.id),
            created_by=created_by,
        )
        entry.reversed_by = rev_entry
        entry.save(update_fields=["reversed_by"])
        return rev_entry


def extract_order_financials(order) -> Dict[str, Any]:
    """
    Safely normalize Logivis `orders.Order` JSON payloads (`order_data`, `billing_data`, `shipping_data`)
    into deterministic amounts, COGS, COD status, parcel weight, and customer contact fields.
    """
    from app.product.models import Product
    from workflows.models import SupplierInventory

    order_data = order.order_data
    billing = order.billing_data if isinstance(order.billing_data, dict) else {}
    shipping = order.shipping_data if isinstance(order.shipping_data, dict) and order.shipping_data else billing

    raw_items: List[Dict[str, Any]] = []
    explicit_total: Optional[Decimal] = None

    if isinstance(order_data, list):
        raw_items = [item for item in order_data if isinstance(item, dict)]
    elif isinstance(order_data, dict):
        for key in ("items", "products", "cart", "line_items"):
            if isinstance(order_data.get(key), list):
                raw_items = [item for item in order_data[key] if isinstance(item, dict)]
                break
        for total_key in ("total", "grand_total", "total_amount", "subtotal"):
            if order_data.get(total_key) is not None:
                candidate = _to_decimal(order_data.get(total_key), ZERO)
                if candidate > ZERO:
                    explicit_total = candidate
                    break

    product_ids = []
    for item in raw_items:
        pid = item.get("product_id") or item.get("id")
        if pid is not None:
            try:
                product_ids.append(int(pid))
            except (ValueError, TypeError):
                pass

    products_by_id = {
        p.id: p for p in Product.objects.filter(id__in=product_ids)
    } if product_ids else {}

    cost_by_product_id: Dict[int, Decimal] = {}
    if product_ids:
        for inv in SupplierInventory.objects.filter(product_id__in=product_ids):
            if inv.product_id and inv.cost_price is not None:
                cost_by_product_id[inv.product_id] = _to_decimal(inv.cost_price, ZERO)

    computed_subtotal = ZERO
    computed_cogs = ZERO
    total_qty = 0
    normalized_items: List[Dict[str, Any]] = []

    for item in raw_items:
        qty = int(item.get("qty") or item.get("quantity") or 1)
        qty = max(1, qty)
        total_qty += qty
        pid = item.get("product_id") or item.get("id")
        product = None
        if pid is not None:
            try:
                product = products_by_id.get(int(pid))
            except (ValueError, TypeError):
                product = None

        unit_price = _to_decimal(
            item.get("sale_price") or item.get("price") or item.get("unit_price"),
            ZERO,
        )
        if unit_price <= ZERO and product is not None:
            unit_price = _to_decimal(
                product.sale_price if (product.sale_price and product.sale_price > 0) else product.price,
                ZERO,
            )

        unit_cost = ZERO
        if product is not None:
            if product.id in cost_by_product_id and cost_by_product_id[product.id] > ZERO:
                unit_cost = cost_by_product_id[product.id]
            elif unit_price > ZERO:
                # Default LKAS automotive retail gross-margin baseline (65% COGS) if supplier cost is not populated
                unit_cost = (unit_price * Decimal("0.65")).quantize(Decimal("0.01"))

        line_total = (unit_price * qty).quantize(Decimal("0.01"))
        line_cogs = (unit_cost * qty).quantize(Decimal("0.01"))
        computed_subtotal += line_total
        computed_cogs += line_cogs

        normalized_items.append(
            {
                "product_id": product.id if product else pid,
                "title": (product.title if product else item.get("title") or item.get("name") or f"Product #{pid}"),
                "sku": (product.sku if product else item.get("sku") or ""),
                "qty": qty,
                "unit_price": str(unit_price),
                "unit_cost": str(unit_cost),
                "line_total": str(line_total),
            }
        )

    total_amount = explicit_total if (explicit_total and explicit_total > ZERO) else computed_subtotal
    if computed_cogs <= ZERO and total_amount > ZERO:
        computed_cogs = (total_amount * Decimal("0.65")).quantize(Decimal("0.01"))

    payment_method = (order.selected_payment_method or "").strip().lower()
    is_cod = any(
        token in payment_method
        for token in ("cod", "cash on delivery", "cash_on_delivery", "cash")
    )

    user = getattr(order, "user", None)
    recipient_name = (
        shipping.get("name")
        or f"{shipping.get('first_name', '')} {shipping.get('last_name', '')}".strip()
        or billing.get("name")
        or (f"{user.first_name} {user.last_name}".strip() if user else "")
        or (user.username if user else f"Customer #{order.id}")
    )
    recipient_phone = str(shipping.get("phone") or billing.get("phone") or "").strip()
    recipient_email = str(
        shipping.get("email")
        or billing.get("email")
        or (user.email if user else "")
    ).strip()

    addr_parts = [
        shipping.get("address") or shipping.get("address_1") or billing.get("address") or "",
        shipping.get("address_2") or "",
        shipping.get("city") or billing.get("city") or "",
        shipping.get("district") or billing.get("district") or "",
        shipping.get("postal_code") or "",
    ]
    shipping_address = ", ".join(str(p).strip() for p in addr_parts if str(p).strip()) or "Colombo, Sri Lanka"
    weight_kg = max(Decimal("0.50"), Decimal(str(max(1, total_qty))) * Decimal("0.85")).quantize(Decimal("0.01"))

    return {
        "order_number": f"LGV-{order.id:05d}",
        "total_amount": total_amount,
        "cogs_amount": computed_cogs,
        "is_cod": is_cod,
        "payment_method": order.selected_payment_method or "Card",
        "weight_kg": weight_kg,
        "recipient_name": recipient_name,
        "recipient_phone": recipient_phone,
        "recipient_email": recipient_email,
        "shipping_address": shipping_address,
        "items": normalized_items,
    }


def post_sale_journal(order, *, created_by=None) -> Dict[str, Any]:
    """
    Atomically post balanced double-entry sale & COGS journals for a confirmed order:
      1. ORD-{id}-SALE: Debit 1020 (COD) or 1010 (Bank), Credit 4000 Sales Revenue.
      2. ORD-{id}-COGS: Debit 5000 Cost of Goods Sold, Credit 1200 Inventory.
    """
    seed_default_chart_of_accounts()
    fin = extract_order_financials(order)
    total_amount: Decimal = fin["total_amount"]
    cogs_amount: Decimal = fin["cogs_amount"]

    if total_amount <= ZERO:
        raise ValidationError(
            f"Order #{order.id} has zero computable total; cannot post sale journal."
        )

    entry_date = order.created_at.date() if order.created_at else timezone.localdate()
    receivable_code = "1020" if fin["is_cod"] else "1010"

    with transaction.atomic():
        sale_entry, sale_created = post_balanced_journal(
            reference=f"ORD-{order.id}-SALE",
            entry_date=entry_date,
            description=f"Sale Order {fin['order_number']} ({'COD' if fin['is_cod'] else fin['payment_method']})",
            source_model="Order",
            source_id=str(order.id),
            created_by=created_by,
            lines=[
                {
                    "account_code": receivable_code,
                    "debit": total_amount,
                    "credit": ZERO,
                    "memo": f"{'COD receivable' if fin['is_cod'] else 'Bank/Card receipt'} for {fin['order_number']}",
                },
                {
                    "account_code": "4000",
                    "debit": ZERO,
                    "credit": total_amount,
                    "memo": f"Sales revenue for {fin['order_number']}",
                },
            ],
        )

        cogs_entry = None
        cogs_created = False
        if cogs_amount > ZERO:
            cogs_entry, cogs_created = post_balanced_journal(
                reference=f"ORD-{order.id}-COGS",
                entry_date=entry_date,
                description=f"COGS & Inventory Reduction for {fin['order_number']}",
                source_model="Order",
                source_id=str(order.id),
                created_by=created_by,
                lines=[
                    {
                        "account_code": "5000",
                        "debit": cogs_amount,
                        "credit": ZERO,
                        "memo": f"COGS for {fin['order_number']}",
                    },
                    {
                        "account_code": "1200",
                        "debit": ZERO,
                        "credit": cogs_amount,
                        "memo": f"Inventory dispatch for {fin['order_number']}",
                    },
                ],
            )

    return {
        "sale_entry": sale_entry,
        "sale_created": sale_created,
        "cogs_entry": cogs_entry,
        "cogs_created": cogs_created,
        "financials": fin,
    }


def post_cod_settlement_journal(
    shipment: CourierShipment,
    *,
    courier_fee_lkr: Optional[Decimal] = None,
    created_by=None,
) -> JournalEntry:
    """
    Clear 1020 Courier COD Receivable into 1010 Operating Bank net of 5100 Courier & Delivery Fees
    when the courier settlement statement reconciles.
    """
    if not shipment.is_cod or shipment.cod_amount <= ZERO:
        raise ValidationError("Shipment is not a Cash-on-Delivery parcel.")

    if shipment.cod_settled and shipment.settlement_journal_entry_id:
        return shipment.settlement_journal_entry

    seed_default_chart_of_accounts()
    cod_total = _to_decimal(shipment.cod_amount, ZERO)
    fee = _to_decimal(
        courier_fee_lkr if courier_fee_lkr is not None else shipment.courier_fee_lkr,
        ZERO,
    )
    if fee < ZERO or fee >= cod_total:
        raise ValidationError(
            f"Courier fee (Rs. {fee}) must be non-negative and less than COD total (Rs. {cod_total})."
        )

    net_bank_remittance = (cod_total - fee).quantize(Decimal("0.01"))
    lines = [
        {
            "account_code": "1010",
            "debit": net_bank_remittance,
            "credit": ZERO,
            "memo": f"Net COD remittance from {shipment.courier_partner} ({shipment.tracking_id})",
        },
        {
            "account_code": "1020",
            "debit": ZERO,
            "credit": cod_total,
            "memo": f"Clear COD receivable for Order #{shipment.order_id}",
        },
    ]
    if fee > ZERO:
        lines.append(
            {
                "account_code": "5100",
                "debit": fee,
                "credit": ZERO,
                "memo": f"Courier delivery & COD fee ({shipment.tracking_id})",
            }
        )

    with transaction.atomic():
        entry, _ = post_balanced_journal(
            reference=f"COD-SETTLE-{shipment.order_id}",
            entry_date=timezone.localdate(),
            description=f"Courier COD Settlement — {shipment.tracking_id} (Order #{shipment.order_id})",
            source_model="CourierSettlement",
            source_id=str(shipment.id),
            created_by=created_by,
            lines=lines,
        )
        shipment.courier_fee_lkr = fee
        shipment.cod_settled = True
        shipment.cod_settled_at = timezone.now()
        shipment.settlement_journal_entry = entry
        shipment.save(
            update_fields=[
                "courier_fee_lkr",
                "cod_settled",
                "cod_settled_at",
                "settlement_journal_entry",
                "updated_at",
            ]
        )
        return entry


def post_vendor_bill_approval_journal(bill: VendorBill, *, created_by=None) -> JournalEntry:
    """
    Human-in-the-loop approval of a supplier bill:
    Debit Expense / Inventory account (defaults to 5200 Operating Expenses),
    Credit 2000 Accounts Payable.
    """
    if bill.status == VendorBill.Status.REJECTED:
        raise ValidationError("Cannot approve a rejected vendor bill.")
    if bill.ap_journal_entry_id:
        return bill.ap_journal_entry

    seed_default_chart_of_accounts()
    debit_account = bill.expense_account or _get_account("5200")
    amount = _to_decimal(bill.total_amount, ZERO)
    if amount <= ZERO:
        raise ValidationError("Vendor bill total_amount must be greater than zero.")

    with transaction.atomic():
        entry, _ = post_balanced_journal(
            reference=f"VB-AP-{bill.bill_number}"[:64],
            entry_date=bill.bill_date or timezone.localdate(),
            description=f"Approved Vendor Bill {bill.bill_number} — {bill.vendor_name}",
            source_model="VendorBill",
            source_id=str(bill.id),
            created_by=created_by,
            lines=[
                {
                    "account": debit_account,
                    "debit": amount,
                    "credit": ZERO,
                    "memo": f"Vendor bill {bill.bill_number} ({bill.vendor_name})",
                },
                {
                    "account_code": "2000",
                    "debit": ZERO,
                    "credit": amount,
                    "memo": f"Accounts payable to {bill.vendor_name}",
                },
            ],
        )
        bill.expense_account = debit_account
        bill.ap_journal_entry = entry
        bill.status = VendorBill.Status.APPROVED
        bill.approved_by = created_by
        bill.approved_at = timezone.now()
        bill.save(
            update_fields=[
                "expense_account",
                "ap_journal_entry",
                "status",
                "approved_by",
                "approved_at",
                "updated_at",
            ]
        )
        return entry


def post_vendor_bill_payment_journal(bill: VendorBill, *, created_by=None) -> JournalEntry:
    """
    Settle an approved VendorBill out of 1010 Operating Bank:
    Debit 2000 Accounts Payable, Credit 1010 Operating Bank.
    """
    if bill.status not in (VendorBill.Status.APPROVED, VendorBill.Status.PAID):
        raise ValidationError("Vendor bill must be approved before marking as paid.")
    if bill.payment_journal_entry_id:
        return bill.payment_journal_entry

    seed_default_chart_of_accounts()
    amount = _to_decimal(bill.total_amount, ZERO)

    with transaction.atomic():
        entry, _ = post_balanced_journal(
            reference=f"VB-PAY-{bill.bill_number}"[:64],
            entry_date=timezone.localdate(),
            description=f"Bank Payment for Vendor Bill {bill.bill_number} — {bill.vendor_name}",
            source_model="VendorBillPayment",
            source_id=str(bill.id),
            created_by=created_by,
            lines=[
                {
                    "account_code": "2000",
                    "debit": amount,
                    "credit": ZERO,
                    "memo": f"Settle AP for {bill.bill_number}",
                },
                {
                    "account_code": "1010",
                    "debit": ZERO,
                    "credit": amount,
                    "memo": f"Operating bank transfer to {bill.vendor_name}",
                },
            ],
        )
        bill.payment_journal_entry = entry
        bill.status = VendorBill.Status.PAID
        bill.paid_at = timezone.now()
        bill.save(
            update_fields=[
                "payment_journal_entry",
                "status",
                "paid_at",
                "updated_at",
            ]
        )
        return entry


def compute_trial_balance(
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
) -> Dict[str, Any]:
    qs = JournalLine.objects.filter(entry__is_posted=True)
    if date_from:
        qs = qs.filter(entry__date__gte=date_from)
    if date_to:
        qs = qs.filter(entry__date__lte=date_to)

    agg = {
        row["account_id"]: row
        for row in qs.values("account_id").annotate(
            total_debit=Sum("debit"),
            total_credit=Sum("credit"),
        )
    }

    rows = []
    grand_debit = ZERO
    grand_credit = ZERO
    for acc in Account.objects.filter(is_active=True).order_by("code"):
        data = agg.get(acc.id, {})
        debit = _to_decimal(data.get("total_debit"), ZERO)
        credit = _to_decimal(data.get("total_credit"), ZERO)
        grand_debit += debit
        grand_credit += credit

        # Normal balance convention: Assets & Expenses are Debit-normal; Liability/Equity/Revenue are Credit-normal
        if acc.account_type in (Account.AccountType.ASSET, Account.AccountType.EXPENSE):
            net_balance = debit - credit
        else:
            net_balance = credit - debit

        rows.append(
            {
                "account_id": str(acc.id),
                "code": acc.code,
                "name": acc.name,
                "account_type": acc.account_type,
                "debit": str(debit),
                "credit": str(credit),
                "net_balance": str(net_balance.quantize(Decimal("0.01"))),
            }
        )

    return {
        "rows": rows,
        "total_debit": str(grand_debit.quantize(Decimal("0.01"))),
        "total_credit": str(grand_credit.quantize(Decimal("0.01"))),
        "is_balanced": grand_debit == grand_credit,
    }


def compute_profit_and_loss(
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
) -> Dict[str, Any]:
    tb = compute_trial_balance(date_from=date_from, date_to=date_to)
    revenue_rows = []
    expense_rows = []
    total_revenue = ZERO
    total_expenses = ZERO

    for row in tb["rows"]:
        net = _to_decimal(row["net_balance"], ZERO)
        if row["account_type"] == Account.AccountType.REVENUE:
            total_revenue += net
            revenue_rows.append(row)
        elif row["account_type"] == Account.AccountType.EXPENSE:
            total_expenses += net
            expense_rows.append(row)

    net_profit = (total_revenue - total_expenses).quantize(Decimal("0.01"))
    return {
        "revenue_accounts": revenue_rows,
        "expense_accounts": expense_rows,
        "total_revenue": str(total_revenue.quantize(Decimal("0.01"))),
        "total_expenses": str(total_expenses.quantize(Decimal("0.01"))),
        "net_profit": str(net_profit),
    }


def compute_balance_sheet(as_of: Optional[date] = None) -> Dict[str, Any]:
    tb = compute_trial_balance(date_to=as_of)
    pnl = compute_profit_and_loss(date_to=as_of)

    assets = []
    liabilities = []
    equity = []
    total_assets = ZERO
    total_liabilities = ZERO
    total_equity = ZERO

    for row in tb["rows"]:
        net = _to_decimal(row["net_balance"], ZERO)
        if row["account_type"] == Account.AccountType.ASSET:
            total_assets += net
            assets.append(row)
        elif row["account_type"] == Account.AccountType.LIABILITY:
            total_liabilities += net
            liabilities.append(row)
        elif row["account_type"] == Account.AccountType.EQUITY:
            total_equity += net
            equity.append(row)

    current_earnings = _to_decimal(pnl["net_profit"], ZERO)
    total_equity_with_earnings = (total_equity + current_earnings).quantize(Decimal("0.01"))
    liabilities_and_equity = (total_liabilities + total_equity_with_earnings).quantize(Decimal("0.01"))

    return {
        "assets": assets,
        "liabilities": liabilities,
        "equity": equity,
        "current_period_earnings": str(current_earnings),
        "total_assets": str(total_assets.quantize(Decimal("0.01"))),
        "total_liabilities": str(total_liabilities.quantize(Decimal("0.01"))),
        "total_equity": str(total_equity_with_earnings),
        "total_liabilities_and_equity": str(liabilities_and_equity),
        "equation_balanced": total_assets.quantize(Decimal("0.01")) == liabilities_and_equity,
    }
