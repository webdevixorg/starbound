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
