from datetime import date
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.test import TestCase

from accounting.models import Account, JournalEntry, VendorBill
from accounting.services.ledger_service import (
    compute_balance_sheet,
    compute_profit_and_loss,
    compute_trial_balance,
    post_balanced_journal,
    post_vendor_bill_approval_journal,
    post_vendor_bill_payment_journal,
    reverse_journal_entry,
    seed_default_chart_of_accounts,
)


class AccountingLedgerTests(TestCase):
    def setUp(self):
        seed_default_chart_of_accounts()

    def test_seed_creates_lkas_baseline_accounts(self):
        self.assertTrue(Account.objects.filter(code="1010").exists())
        self.assertTrue(Account.objects.filter(code="1020").exists())
        self.assertTrue(Account.objects.filter(code="4000").exists())
        self.assertTrue(Account.objects.filter(code="5000").exists())

    def test_balanced_journal_is_idempotent_and_immutable(self):
        entry, created = post_balanced_journal(
            reference="ORD-9001-SALE",
            entry_date=date(2026, 12, 19),
            description="Test sale order",
            lines=[
                {"account_code": "1020", "debit": Decimal("12500.00"), "credit": Decimal("0.00")},
                {"account_code": "4000", "debit": Decimal("0.00"), "credit": Decimal("12500.00")},
            ],
        )
        self.assertTrue(created)

        duplicate, created_again = post_balanced_journal(
            reference="ORD-9001-SALE",
            entry_date=date(2026, 12, 19),
            description="Duplicate attempt",
            lines=[
                {"account_code": "1020", "debit": Decimal("12500.00"), "credit": Decimal("0.00")},
                {"account_code": "4000", "debit": Decimal("0.00"), "credit": Decimal("12500.00")},
            ],
        )
        self.assertFalse(created_again)
        self.assertEqual(entry.id, duplicate.id)

        entry.description = "Tampered"
        with self.assertRaises(ValidationError):
            entry.save()

    def test_unbalanced_journal_rejected(self):
        with self.assertRaises(ValidationError):
            post_balanced_journal(
                reference="BAD-ENTRY-1",
                entry_date=date(2026, 12, 19),
                description="Unbalanced",
                lines=[
                    {"account_code": "1010", "debit": Decimal("1000.00"), "credit": Decimal("0.00")},
                    {"account_code": "4000", "debit": Decimal("0.00"), "credit": Decimal("900.00")},
                ],
            )

    def test_reversal_and_financial_statements_stay_balanced(self):
        entry, _ = post_balanced_journal(
            reference="SALE-100",
            entry_date=date(2026, 12, 19),
            description="Cash sale",
            lines=[
                {"account_code": "1010", "debit": Decimal("10000.00"), "credit": Decimal("0.00")},
                {"account_code": "4000", "debit": Decimal("0.00"), "credit": Decimal("10000.00")},
            ],
        )
        tb = compute_trial_balance()
        pnl = compute_profit_and_loss()
        bs = compute_balance_sheet()
        self.assertTrue(tb["is_balanced"])
        self.assertEqual(pnl["net_profit"], "10000.00")
        self.assertTrue(bs["equation_balanced"])

        rev = reverse_journal_entry(entry, reason="Customer refund")
        self.assertEqual(rev.reference, "REV-SALE-100")
        pnl_after = compute_profit_and_loss()
        self.assertEqual(pnl_after["net_profit"], "0.00")

    def test_vendor_bill_approval_and_payment_flow(self):
        bill = VendorBill.objects.create(
            bill_number="SUP-INV-2026-01",
            vendor_name="Lanka Detailing Distributors",
            bill_date=date(2026, 12, 19),
            total_amount=Decimal("25000.00"),
            status=VendorBill.Status.WAITING_APPROVAL,
        )
        ap_entry = post_vendor_bill_approval_journal(bill)
        self.assertEqual(ap_entry.reference, "VB-AP-SUP-INV-2026-01")
        bill.refresh_from_db()
        self.assertEqual(bill.status, VendorBill.Status.APPROVED)

        pay_entry = post_vendor_bill_payment_journal(bill)
        self.assertEqual(pay_entry.reference, "VB-PAY-SUP-INV-2026-01")
        bill.refresh_from_db()
        self.assertEqual(bill.status, VendorBill.Status.PAID)
