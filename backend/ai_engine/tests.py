import json
from decimal import Decimal
from unittest.mock import MagicMock, patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.db import connection
from django.test import TestCase
from rest_framework.test import APIClient

from ai_engine.fields import ENCRYPTION_PREFIX, mask_api_key
from ai_engine.models import AIAuditLog, AIConfiguration, PromotionRule
from ai_engine.services.gemini_service import GeminiService, resolve_gemini_model
from ai_engine.services.key_manager import CACHE_KEY_ACTIVE, KeyManager

User = get_user_model()


class AIEngineSecurityAndFlowTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.superuser = User.objects.create_superuser(
            username="superadmin_ai",
            email="superadmin_ai@logivis.com",
            password="StrongPassword123!",
        )
        self.normal_user = User.objects.create_user(
            username="customer_ai",
            email="customer_ai@logivis.com",
            password="StrongPassword123!",
        )

    def tearDown(self):
        cache.clear()

    def test_encrypted_api_key_stored_as_fernet_ciphertext_and_masked_on_api(self):
        raw_secret = "AIzaSyTestSecretKeyValue12349xQp"
        cfg = AIConfiguration.objects.create(
            key_name="Primary Production Key",
            encrypted_api_key=raw_secret,
            model_name="gemini-4-hydrogen",
            is_active=True,
        )

        # Verify raw DB column stores ciphertext, never plaintext
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT encrypted_api_key FROM ai_engine_aiconfiguration WHERE id = %s",
                [str(cfg.id).replace("-", "") if connection.vendor == "sqlite" else str(cfg.id)],
            )
            raw_db_val = cursor.fetchone()[0]

        self.assertTrue(raw_db_val.startswith(ENCRYPTION_PREFIX))
        self.assertNotIn(raw_secret, raw_db_val)

        # Transparent decryption via ORM
        reloaded = AIConfiguration.objects.get(pk=cfg.pk)
        self.assertEqual(reloaded.encrypted_api_key, raw_secret)
        self.assertEqual(reloaded.key_hint, mask_api_key(raw_secret))

        # API response strictly masks key
        self.client.force_authenticate(user=self.superuser)
        res = self.client.get("/api/admin/ai-config/")
        self.assertEqual(res.status_code, 200)
        item = res.data["results"][0]
        self.assertEqual(item["encrypted_api_key"], "AIzaSy...9xQp")
        self.assertNotIn(raw_secret, json.dumps(res.data))

    def test_superadmin_access_control_enforced(self):
        # Anonymous rejected
        anon_res = self.client.get("/api/admin/ai-config/")
        self.assertIn(anon_res.status_code, (401, 403))

        # Normal user rejected
        self.client.force_authenticate(user=self.normal_user)
        user_res = self.client.get("/api/admin/ai-config/")
        self.assertEqual(user_res.status_code, 403)

    def test_key_rotation_and_kill_switch_flush_cache_instantly(self):
        self.client.force_authenticate(user=self.superuser)
        create_res = self.client.post(
            "/api/admin/ai-config/",
            {
                "key_name": "Key Alpha",
                "encrypted_api_key": "AIzaSyFirstKeyValue00001111AAAA",
                "model_name": "gemini-4-hydrogen",
                "is_active": True,
                "daily_token_limit": 500000,
            },
            format="json",
        )
        self.assertEqual(create_res.status_code, 201)
        cfg_id = create_res.data["id"]

        # Prime cache
        key1, model1, _ = KeyManager.get_active_credentials()
        self.assertEqual(key1, "AIzaSyFirstKeyValue00001111AAAA")
        self.assertEqual(model1, "gemini-4-hydrogen")
        self.assertIsNotNone(cache.get(CACHE_KEY_ACTIVE))

        # Rotate key via PATCH -> cache immediately invalidated
        patch_res = self.client.patch(
            f"/api/admin/ai-config/{cfg_id}/",
            {"encrypted_api_key": "AIzaSyRotatedKeyValue9999BBBB"},
            format="json",
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.data["key_hint"], "AIzaSy...BBBB")
        self.assertIsNone(cache.get(CACHE_KEY_ACTIVE))

        key2, _, _ = KeyManager.get_active_credentials()
        self.assertEqual(key2, "AIzaSyRotatedKeyValue9999BBBB")

        # Kill-switch deactivation -> no active credentials
        kill_res = self.client.patch(
            f"/api/admin/ai-config/{cfg_id}/",
            {"is_active": False},
            format="json",
        )
        self.assertEqual(kill_res.status_code, 200)
        with self.assertRaises(RuntimeError):
            KeyManager.get_active_credentials()

        actions = list(AIAuditLog.objects.filter(config_id=cfg_id).values_list("action", flat=True))
        self.assertIn("CREATED", actions)
        self.assertIn("ROTATED", actions)
        self.assertIn("DEACTIVATED", actions)

    def test_deprecated_model_auto_upgraded(self):
        self.assertEqual(resolve_gemini_model("gemini-2.5-flash"), "gemini-4-hydrogen")
        self.assertEqual(resolve_gemini_model("gemini-4-neon"), "gemini-4-neon")

    @patch("ai_engine.services.gemini_service.genai.Client")
    def test_automatic_failover_and_test_endpoint(self, mock_client_cls):
        primary = AIConfiguration.objects.create(
            key_name="Primary Failing Key",
            encrypted_api_key="AIzaSyPrimaryFailingKey1111",
            model_name="gemini-4-hydrogen",
            is_active=True,
        )
        secondary = AIConfiguration.objects.create(
            key_name="Secondary Healthy Key",
            encrypted_api_key="AIzaSySecondaryHealthy2222",
            model_name="gemini-4-hydrogen",
            is_active=True,
        )
        # Ensure primary is newer so it's picked first
        AIConfiguration.objects.filter(pk=primary.pk).update(usage_count=0)
        primary.save()

        mock_structured = json.dumps(
            {
                "reply_text": "Verified for Toyota Aqua NHP10! Available for 1–2 day island-wide courier.",
                "bundle_offer": {"is_available": False},
                "social_share_card": {"should_display": False},
            }
        )

        def client_factory(api_key, **kwargs):
            inst = MagicMock()
            if api_key == "AIzaSyPrimaryFailingKey1111":
                inst.interactions.create.side_effect = RuntimeError("429 Quota exceeded")
            else:
                resp = MagicMock()
                resp.output_text = mock_structured
                resp.usage = MagicMock(total_tokens=142)
                inst.interactions.create.return_value = resp
            return inst

        mock_client_cls.side_effect = client_factory

        res = self.client.post(
            "/api/ai/chat/",
            {"message": "Does this fit Toyota Aqua NHP10?", "trigger_type": "chat"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertFalse(res.data["fallback_mode"])
        self.assertIn("NHP10", res.data["reply_text"])
        secondary.refresh_from_db()
        self.assertEqual(secondary.usage_count, 142)

        # Verify diagnostic test endpoint on secondary key
        self.client.force_authenticate(user=self.superuser)
        test_res = self.client.post(f"/api/admin/ai-config/{secondary.id}/test/")
        self.assertEqual(test_res.status_code, 200)
        self.assertTrue(test_res.data["ok"])
        self.assertEqual(test_res.data["status"], "PASSED")
        self.assertTrue(AIAuditLog.objects.filter(config=secondary, action="TESTED").exists())

    def test_promo_validation_tiered_and_codes(self):
        PromotionRule.objects.create(
            rule_name="Car Club Share 5%",
            rule_type="SOCIAL_SHARE",
            promo_code="CREW5",
            discount_percentage=Decimal("5.00"),
            is_active=True,
        )

        # 2 items + COMBO10 -> 10%
        res_combo = self.client.post(
            "/api/ai/promotions/validate/",
            {
                "promo_code": "COMBO10",
                "cart_items": [
                    {"id": 1, "price": 5000, "quantity": 1},
                    {"id": 2, "price": 5000, "quantity": 1},
                ],
            },
            format="json",
        )
        self.assertEqual(res_combo.status_code, 200)
        self.assertTrue(res_combo.data["valid"])
        self.assertEqual(res_combo.data["discount_lkr"], 1000.0)

        # 3 items + CREW5 -> stacks 12% + 5% capped at 15% + subsidized express delivery
        res_tier3 = self.client.post(
            "/api/ai/promotions/validate/",
            {
                "promo_code": "CREW5",
                "cart_items": [
                    {"id": 1, "price": 4000, "quantity": 1},
                    {"id": 2, "price": 4000, "quantity": 1},
                    {"id": 3, "price": 2000, "quantity": 1},
                ],
            },
            format="json",
        )
        self.assertEqual(res_tier3.status_code, 200)
        self.assertTrue(res_tier3.data["valid"])
        self.assertEqual(res_tier3.data["discount_lkr"], 1500.0)
        self.assertTrue(res_tier3.data["express_delivery_subsidized"])

    def test_promotions_endpoint_returns_personalized_pitch(self):
        PromotionRule.objects.create(
            rule_name="Priority Dispatch Voucher",
            rule_type="EXIT_INTENT",
            promo_code="EXPRESS5",
            threshold_amount_lkr=Decimal("5000.00"),
            discount_percentage=Decimal("5.00"),
            is_active=True,
        )
        res = self.client.post(
            "/api/ai/promotions/",
            {
                "trigger_type": "init",
                "cart_items": [],
                "selected_vehicle": {
                    "brand": "Suzuki",
                    "model": "Wagon R",
                    "chassisCode": "MH55S",
                },
            },
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        pitch = res.data["personalized_pitch"]
        self.assertIn("Suzuki Wagon R", pitch["headline"])
        self.assertEqual(pitch["exit_voucher"]["promo_code"], "EXPRESS5")

    def test_social_marketing_requires_admin_or_staff_and_generates_kit(self):
        # Anonymous & normal customer rejected
        anon_res = self.client.post("/api/admin/social-marketing/generate/", {}, format="json")
        self.assertIn(anon_res.status_code, (401, 403))

        self.client.force_authenticate(user=self.normal_user)
        user_res = self.client.post("/api/admin/social-marketing/generate/", {}, format="json")
        self.assertEqual(user_res.status_code, 403)

        # Superadmin / staff allowed — falls back cleanly to Logivis catalog template when no active key
        self.client.force_authenticate(user=self.superuser)
        gen_res = self.client.post(
            "/api/admin/social-marketing/generate/",
            {
                "campaign_goal": "FLASH_SALE",
                "tone": "HIGH_ENERGY",
                "target_vehicle": "Toyota Aqua NHP10",
                "promo_code": "CREW5",
                "custom_brief": "Monsoon wiper blade & cabin filter service offer",
                "language": "en",
            },
            format="json",
        )
        self.assertEqual(gen_res.status_code, 200)
        self.assertIn("facebook", gen_res.data["generated_copy"])
        self.assertIn("instagram", gen_res.data["generated_copy"])
        self.assertIn("tiktok", gen_res.data["generated_copy"])
        self.assertIn("whatsapp", gen_res.data["generated_copy"])
        self.assertIn("promo=CREW5", gen_res.data["utm_url"])

        # Save, duplicate, and mark published
        create_res = self.client.post(
            "/api/admin/social-campaigns/",
            {
                "title": gen_res.data["campaign_title"],
                "campaign_goal": "FLASH_SALE",
                "tone": "HIGH_ENERGY",
                "target_vehicle": "Toyota Aqua NHP10",
                "promo_code": "CREW5",
                "utm_url": gen_res.data["utm_url"],
                "platforms": ["facebook", "instagram", "tiktok", "whatsapp"],
                "generated_copy": gen_res.data["generated_copy"],
                "status": "DRAFT",
            },
            format="json",
        )
        self.assertEqual(create_res.status_code, 201)
        campaign_id = create_res.data["id"]

        dup_res = self.client.post(f"/api/admin/social-campaigns/{campaign_id}/duplicate/", format="json")
        self.assertEqual(dup_res.status_code, 201)
        self.assertIn("(Copy)", dup_res.data["title"])

        pub_res = self.client.post(f"/api/admin/social-campaigns/{campaign_id}/mark-published/", format="json")
        self.assertEqual(pub_res.status_code, 200)
        self.assertEqual(pub_res.data["status"], "PUBLISHED")
        self.assertIsNotNone(pub_res.data["published_at"])

    @patch("ai_engine.services.social_video_service.SocialVideoService.launch_background_job")
    def test_social_video_presets_prompt_preview_and_job_creation(self, mock_launch):
        # Customer rejected
        self.client.force_authenticate(user=self.normal_user)
        denied = self.client.get("/api/admin/social-videos/presets/")
        self.assertEqual(denied.status_code, 403)

        # Admin gets all 5 detailing categories and 22 sub-services
        self.client.force_authenticate(user=self.superuser)
        presets_res = self.client.get("/api/admin/social-videos/presets/")
        self.assertEqual(presets_res.status_code, 200)
        self.assertEqual(len(presets_res.data["categories"]), 5)
        total_services = sum(len(c["services"]) for c in presets_res.data["categories"])
        self.assertEqual(total_services, 22)

        # Preview prompt enforces 9:16 vertical, hands-only, RHD for interior, and 20-25s bounds
        preview_res = self.client.post(
            "/api/admin/social-videos/preview-prompt/",
            {
                "category_key": "interior_detailing",
                "service_key": "leather_cleaning_conditioning",
                "target_vehicle": "Honda Vezel RU3",
                "duration_seconds": 24,
                "resolution": "1080p",
                "include_text_overlay": False,
            },
            format="json",
        )
        self.assertEqual(preview_res.status_code, 200)
        self.assertIn("9:16", preview_res.data["segment_1_prompt"])
        self.assertIn("HANDS-ONLY", preview_res.data["segment_1_prompt"])
        self.assertIn("Right-hand-drive", preview_res.data["segment_1_prompt"])
        self.assertIn("Extend this vertical 9:16", preview_res.data["segment_2_prompt"])

        # Create async video job -> 202 Accepted & background thread launched
        create_res = self.client.post(
            "/api/admin/social-videos/",
            {
                "category_key": "exterior_detailing",
                "service_key": "snow_foam_hand_wash",
                "target_vehicle": "Toyota Aqua NHP10",
                "duration_seconds": 22,
                "resolution": "720p",
            },
            format="json",
        )
        self.assertEqual(create_res.status_code, 202)
        self.assertEqual(create_res.data["status"], "QUEUED")
        self.assertEqual(create_res.data["aspect_ratio"], "9:16")
        mock_launch.assert_called_once_with(create_res.data["id"])
