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


class ZohoMailClientTests(TestCase):
    def setUp(self):
        from integrations.zoho_mail import _TOKEN_MEMORY_CACHE
        from django.core.cache import cache

        _TOKEN_MEMORY_CACHE.clear()
        cache.clear()

    def _configure_zoho(self):
        from accounting.models import IntegrationSettings

        obj = IntegrationSettings.get_solo()
        obj.zoho_region = "com"
        obj.zoho_client_id = "1000.TESTCLIENT"
        obj.zoho_client_secret = "test-secret"
        obj.zoho_refresh_token = "1000.test-refresh"
        obj.zoho_account_id = "6944484000000008002"
        obj.zoho_from_address = "info@logivis.com"
        obj.save()

    def test_token_is_cached_and_folders_sorted_inbox_sent_first(self):
        from unittest.mock import MagicMock, patch
        from integrations.zoho_mail import ZohoMailClient

        self._configure_zoho()

        token_resp = MagicMock(ok=True, status_code=200)
        token_resp.json.return_value = {"access_token": "tok-123", "expires_in": 3600}

        folders_resp = MagicMock(ok=True, status_code=200)
        folders_resp.json.return_value = {
            "data": [
                {"folderId": "3", "folderName": "Trash", "folderType": "Trash", "unreadCount": 0, "messageCount": 2},
                {"folderId": "2", "folderName": "Sent", "folderType": "Sent", "unreadCount": 0, "messageCount": 5},
                {"folderId": "1", "folderName": "Inbox", "folderType": "Inbox", "unreadCount": 4, "messageCount": 12},
            ]
        }

        with patch("integrations.zoho_mail.requests.post", return_value=token_resp) as mock_post, patch(
            "integrations.zoho_mail.requests.request", return_value=folders_resp
        ):
            client = ZohoMailClient()
            folders_first = client.list_folders()
            folders_second = client.list_folders()

            self.assertEqual([f["name"] for f in folders_first], ["Inbox", "Sent", "Trash"])
            self.assertTrue(folders_first[0]["is_inbox"])
            self.assertTrue(folders_first[1]["is_sent"])
            self.assertEqual(len(folders_second), 3)
            # Token should be fetched once and reused from cache
            self.assertEqual(mock_post.call_count, 1)

    def test_list_messages_and_send_email_with_cc_bcc(self):
        from unittest.mock import MagicMock, patch
        from integrations.zoho_mail import ZohoMailClient

        self._configure_zoho()

        token_resp = MagicMock(ok=True, status_code=200)
        token_resp.json.return_value = {"access_token": "tok-456", "expires_in": 3600}

        msgs_resp = MagicMock(ok=True, status_code=200)
        msgs_resp.json.return_value = {
            "data": [
                {
                    "messageId": "90001",
                    "folderId": "1",
                    "subject": "Brake Pads &amp; Quote",
                    "fromAddress": "&lt;customer@example.com&gt;",
                    "sender": "Kamal",
                    "toAddress": "&lt;neranjansb@gmail.com&gt;",
                    "ccAddress": "Not Provided",
                    "summary": "Need Toyota Aqua pads &amp; rotors",
                    "receivedTime": "1766230000000",
                    "status": "0",
                    "hasAttachment": "1",
                }
            ]
        }

        send_resp = MagicMock(ok=True, status_code=200)
        send_resp.json.return_value = {"data": {"messageId": "99999"}}

        with patch("integrations.zoho_mail.requests.post", return_value=token_resp), patch(
            "integrations.zoho_mail.requests.request", side_effect=[msgs_resp, send_resp]
        ) as mock_req:
            client = ZohoMailClient()
            msgs = client.list_messages(folder_id="1", limit=25)
            self.assertEqual(mock_req.call_args_list[0].kwargs["params"]["sortorder"], "false")
            self.assertNotIn("sortOrder", mock_req.call_args_list[0].kwargs["params"])
            self.assertEqual(len(msgs), 1)
            self.assertTrue(msgs[0]["is_unread"])
            self.assertTrue(msgs[0]["has_attachment"])
            self.assertEqual(msgs[0]["subject"], "Brake Pads & Quote")
            self.assertEqual(msgs[0]["from_address"], "customer@example.com")
            self.assertEqual(msgs[0]["to_address"], "neranjansb@gmail.com")
            self.assertEqual(msgs[0]["cc_address"], "")

            res = client.send_email(
                to_address="customer@example.com",
                cc_address="sales@logivis.com",
                bcc_address="archive@logivis.com",
                subject="Re: Brake Pads Quote",
                html_content="<p>In stock!</p>",
                allow_dry_run=False,
            )
            self.assertFalse(res["dry_run"])
            self.assertEqual(res["messageId"], "99999")
            sent_body = mock_req.call_args_list[1].kwargs["json"]
            self.assertEqual(sent_body["ccAddress"], "sales@logivis.com")
            self.assertEqual(sent_body["bccAddress"], "archive@logivis.com")


class IntegrationsSuiteTests(TestCase):
    def test_payhere_checkout_hash_and_ipn_verification(self):
        from accounting.models import IntegrationSettings
        from integrations.payments import PayHereClient, _md5_upper

        cfg = IntegrationSettings.get_solo()
        cfg.payhere_merchant_id = "1220001"
        cfg.payhere_merchant_secret = "SUPER_SECRET_KEY"
        cfg.payhere_sandbox = True
        cfg.save()

        client = PayHereClient()
        self.assertTrue(client.is_configured)
        expected_sig = _md5_upper(
            f"12200014215000.00LKR2{_md5_upper('SUPER_SECRET_KEY')}"
        )
        ok, reason = client.verify_notify_signature(
            {
                "merchant_id": "1220001",
                "order_id": "42",
                "payhere_amount": "15000.00",
                "payhere_currency": "LKR",
                "status_code": "2",
                "md5sig": expected_sig,
            }
        )
        self.assertTrue(ok, reason)

        bad_ok, _ = client.verify_notify_signature(
            {
                "merchant_id": "1220001",
                "order_id": "42",
                "payhere_amount": "15000.00",
                "payhere_currency": "LKR",
                "status_code": "2",
                "md5sig": "BADSIG",
            }
        )
        self.assertFalse(bad_ok)

    def test_sri_lanka_phone_normalization_and_otp_lifecycle(self):
        from integrations.messaging import issue_phone_otp, normalize_sri_lanka_phone, verify_phone_otp
        from django.core.cache import cache

        self.assertEqual(normalize_sri_lanka_phone("077 370 0121"), "94773700121")
        self.assertEqual(normalize_sri_lanka_phone("+94773700121"), "94773700121")
        self.assertEqual(normalize_sri_lanka_phone("773700121"), "94773700121")

        res = issue_phone_otp("0773700121", purpose="cod_test")
        self.assertTrue(res["sent"])
        code = cache.get("logivis_otp:cod_test:94773700121")
        self.assertIsNotNone(code)
        self.assertTrue(verify_phone_otp("077 370 0121", code, purpose="cod_test"))
        # Single-use OTP should not verify twice
        self.assertFalse(verify_phone_otp("0773700121", code, purpose="cod_test"))

    def test_public_config_never_exposes_secrets(self):
        from accounting.models import IntegrationSettings
        from accounting.services.credentials_service import get_public_integration_config

        cfg = IntegrationSettings.get_solo()
        cfg.payhere_merchant_id = "1220001"
        cfg.payhere_merchant_secret = "DO_NOT_LEAK"
        cfg.google_oauth_client_id = "google-client-123.apps.googleusercontent.com"
        cfg.google_oauth_client_secret = "SECRET_GOOGLE"
        cfg.ga4_measurement_id = "G-LOGIVIS123"
        cfg.meta_pixel_id = "9988776655"
        cfg.meta_capi_access_token = "SECRET_CAPI"
        cfg.save()

        public_cfg = get_public_integration_config()
        serialized = str(public_cfg)
        self.assertNotIn("DO_NOT_LEAK", serialized)
        self.assertNotIn("SECRET_GOOGLE", serialized)
        self.assertNotIn("SECRET_CAPI", serialized)
        self.assertTrue(public_cfg["payments"]["payhere"]["enabled"])
        self.assertEqual(public_cfg["google_oauth"]["client_id"], "google-client-123.apps.googleusercontent.com")
        self.assertEqual(public_cfg["analytics"]["ga4_measurement_id"], "G-LOGIVIS123")


