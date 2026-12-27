from django.contrib.auth import authenticate, get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from .models import StaffProfile

User = get_user_model()


class AdminStaffManagementTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser(
            username='superadmin',
            email='admin@logivis.com',
            password='AdminPassword!2026',
        )
        self.client.force_authenticate(user=self.admin)

    def test_create_staff_with_custom_username_and_password(self):
        res = self.client.post(
            '/api/admin-dashboard/staff/',
            {
                'full_name': 'Kasun Perera',
                'username': 'kasun.ops',
                'email': 'kasun@logivis.com',
                'password': 'StrongPass!2026',
                'staff_type': 'operations_manager',
                'phone': '0771234567',
                'active_status': True,
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['username'], 'kasun.ops')
        self.assertEqual(res.data['email'], 'kasun@logivis.com')
        self.assertTrue(res.data['is_staff'])
        self.assertTrue(res.data['is_active'])
        self.assertIsNotNone(authenticate(username='kasun.ops', password='StrongPass!2026'))

    def test_update_username_and_reject_duplicate(self):
        user1 = User.objects.create_user(username='agent_one', password='StrongPass!2026', is_staff=True)
        user2 = User.objects.create_user(username='agent_two', password='StrongPass!2026', is_staff=True)
        p1 = StaffProfile.objects.create(user=user1, full_name='Agent One', staff_type='delivery_agent')
        StaffProfile.objects.create(user=user2, full_name='Agent Two', staff_type='delivery_agent')

        # Valid username rename
        res_ok = self.client.post(
            f'/api/admin-dashboard/staff/{p1.pk}/update-username/',
            {'username': 'agent_one_kandy'},
            format='json',
        )
        self.assertEqual(res_ok.status_code, status.HTTP_200_OK)
        user1.refresh_from_db()
        self.assertEqual(user1.username, 'agent_one_kandy')

        # Duplicate username rejected (case-insensitive)
        res_dup = self.client.post(
            f'/api/admin-dashboard/staff/{p1.pk}/update-username/',
            {'username': 'AGENT_TWO'},
            format='json',
        )
        self.assertEqual(res_dup.status_code, status.HTTP_400_BAD_REQUEST)

    def test_admin_change_staff_password(self):
        user = User.objects.create_user(username='warehouse1', password='OldPassword!2026', is_staff=True)
        profile = StaffProfile.objects.create(user=user, full_name='Nimal Silva', staff_type='warehouse_staff')

        res_mismatch = self.client.post(
            f'/api/admin-dashboard/staff/{profile.pk}/change-password/',
            {'new_password': 'NewPassword!2026', 'confirm_password': 'DifferentPassword!2026'},
            format='json',
        )
        self.assertEqual(res_mismatch.status_code, status.HTTP_400_BAD_REQUEST)

        res_ok = self.client.post(
            f'/api/admin-dashboard/staff/{profile.pk}/change-password/',
            {'new_password': 'NewPassword!2026', 'confirm_password': 'NewPassword!2026'},
            format='json',
        )
        self.assertEqual(res_ok.status_code, status.HTTP_200_OK)
        self.assertIsNone(authenticate(username='warehouse1', password='OldPassword!2026'))
        self.assertIsNotNone(authenticate(username='warehouse1', password='NewPassword!2026'))

    def test_toggle_status_syncs_user_is_active_and_bulk_action(self):
        user = User.objects.create_user(username='support1', password='StrongPass!2026', is_staff=True, is_active=True)
        profile = StaffProfile.objects.create(user=user, full_name='Dilani Jaya', staff_type='customer_support', active_status=True)

        res_off = self.client.post(f'/api/admin-dashboard/staff/{profile.pk}/toggle-status/', format='json')
        self.assertEqual(res_off.status_code, status.HTTP_200_OK)
        user.refresh_from_db()
        profile.refresh_from_db()
        self.assertFalse(user.is_active)
        self.assertFalse(profile.active_status)

        res_bulk = self.client.post(
            '/api/admin-dashboard/staff/bulk-action/',
            {'action': 'change_role', 'ids': [profile.pk], 'staff_type': 'admin_staff'},
            format='json',
        )
        self.assertEqual(res_bulk.status_code, status.HTTP_200_OK)
        profile.refresh_from_db()
        self.assertEqual(profile.staff_type, 'admin_staff')
