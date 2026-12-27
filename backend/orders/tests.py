from decimal import Decimal

from django.contrib.auth.models import User
from django.test import TestCase
from rest_framework.test import APIClient

from ai_engine.models import PromotionRule
from app.product.models import Product
from integrations.payments import compute_order_summary
from orders.models import Order


class OrderPromoDiscountTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="buyer_combo",
            email="buyer@logivis.com",
            password="Password123!",
        )
        self.client = APIClient()
        self.client.force_authenticate(user=self.user)
        self.product_a = Product.objects.create(title="OEM Oil Filter", price=Decimal("5000.00"))
        self.product_b = Product.objects.create(title="Cabin Air Filter", price=Decimal("5000.00"))

    def _billing(self):
        return {
            "firstName": "Neranjan",
            "lastName": "Dissanayake",
            "email": "buyer@logivis.com",
            "phone": "0712992752",
            "address1": "No 20, Nagasthenna Road",
            "city": "Kandy",
            "state": "Central",
            "zipCode": "20000",
            "country": "LK",
        }

    def test_order_persists_real_combo10_discount_and_payment_total(self):
        res = self.client.post(
            "/api/product-orders/",
            {
                "billing_data": self._billing(),
                "order_data": [
                    {"id": self.product_a.id, "quantity": 1},
                    {"id": self.product_b.id, "quantity": 1},
                ],
                "selected_payment_method": "payhere",
                "ship_to_different_address": False,
                "coupon_code": "COMBO10",
            },
            format="json",
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["coupon_code"], "COMBO10")
        self.assertEqual(res.data["subtotal"], 10000.0)
        self.assertEqual(res.data["discount_amount"], 1000.0)
        self.assertEqual(res.data["total"], 9000.0)

        order = Order.objects.get(id=res.data["id"])
        summary = compute_order_summary(order)
        self.assertEqual(summary["amount"], Decimal("9000.00"))

    def test_order_rejects_combo10_with_single_item(self):
        res = self.client.post(
            "/api/product-orders/",
            {
                "billing_data": self._billing(),
                "order_data": [{"id": self.product_a.id, "quantity": 1}],
                "selected_payment_method": "cod",
                "ship_to_different_address": False,
                "coupon_code": "COMBO10",
            },
            format="json",
        )
        self.assertEqual(res.status_code, 400)
        self.assertIn("coupon_code", res.data)

    def test_db_promotion_rule_overrides_or_disables_combo10(self):
        PromotionRule.objects.create(
            rule_name="Smart Bundle",
            rule_type="TIERED",
            promo_code="COMBO10",
            min_items=2,
            discount_percentage=Decimal("10.00"),
            is_active=False,
        )
        res = self.client.post(
            "/api/ai/promotions/validate/",
            {
                "promo_code": "COMBO10",
                "cart_items": [
                    {"id": self.product_a.id, "price": 5000, "quantity": 1},
                    {"id": self.product_b.id, "price": 5000, "quantity": 1},
                ],
            },
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertFalse(res.data["valid"])


class OrderManagementSystemTests(TestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser(
            username="oms_admin",
            email="admin@logivis.com",
            password="AdminPassword!2026",
        )
        self.client = APIClient()
        self.client.force_authenticate(user=self.admin)
        self.product = Product.objects.create(title="Brake Pad Set", price=Decimal("12500.00"))
        self.order = Order.objects.create(
            user=self.admin,
            billing_data={
                "firstName": "Kasun",
                "lastName": "Perera",
                "email": "kasun@example.com",
                "phone": "0771234567",
                "address1": "10 Galle Road",
                "city": "Colombo",
                "state": "Western",
                "zipCode": "00300",
                "country": "Sri Lanka",
            },
            order_data=[{"id": self.product.id, "quantity": 2}],
            selected_payment_method="cod",
            fulfillment="pending",
        )

    def test_dispatch_notes_bulk_update_and_analytics(self):
        # Dispatch order with courier & tracking
        res_dispatch = self.client.post(
            f"/api/product-orders/{self.order.id}/dispatch/",
            {
                "courier_provider": "Domex",
                "tracking_number": "DMX-99012",
                "estimated_delivery": "2026-12-29",
                "mark_shipped": True,
            },
            format="json",
        )
        self.assertEqual(res_dispatch.status_code, 200)
        self.assertEqual(res_dispatch.data["fulfillment"], "shipped")
        self.assertEqual(res_dispatch.data["courier_provider"], "Domex")
        self.assertEqual(res_dispatch.data["tracking_number"], "DMX-99012")

        # Add internal note
        res_note = self.client.post(
            f"/api/product-orders/{self.order.id}/add-note/",
            {"text": "Customer requested morning delivery."},
            format="json",
        )
        self.assertEqual(res_note.status_code, 200)
        self.assertEqual(len(res_note.data["internal_notes"]), 1)
        self.assertGreaterEqual(len(res_note.data["timeline"]), 2)

        # Bulk update fulfillment & payment status
        res_bulk = self.client.post(
            "/api/product-orders/bulk-update/",
            {
                "order_ids": [self.order.id],
                "fulfillment": "delivered",
                "payment_status": "paid",
            },
            format="json",
        )
        self.assertEqual(res_bulk.status_code, 200)
        self.assertEqual(res_bulk.data["updated_count"], 1)

        # Analytics endpoint reflects paid revenue
        res_analytics = self.client.get("/api/product-orders/analytics/")
        self.assertEqual(res_analytics.status_code, 200)
        self.assertEqual(res_analytics.data["total_orders"], 1)
        self.assertEqual(res_analytics.data["paid_revenue_lkr"], 25000.0)

