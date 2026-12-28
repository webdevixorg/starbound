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


class StaffDispatchAgentTests(APITestCase):
    def setUp(self):
        from .models import (
            ServiceCenterProfile,
            ServiceCenterRequest,
            SupplierB2BOrder,
            SupplierInventory,
            SupplierProfile,
        )

        self.agent_user = User.objects.create_user(
            username='rider1', password='StrongPass!2026', is_staff=True
        )
        self.agent_profile = StaffProfile.objects.create(
            user=self.agent_user,
            full_name='Ruwan Kumara',
            staff_type='delivery_agent',
            phone='0771112223',
            vehicle_number='WP CAA-4412',
            active_status=True,
        )

        self.other_agent_user = User.objects.create_user(
            username='rider2', password='StrongPass!2026', is_staff=True
        )
        self.other_agent_profile = StaffProfile.objects.create(
            user=self.other_agent_user,
            full_name='Saman Silva',
            staff_type='delivery_agent',
            phone='0779998887',
            active_status=True,
        )

        sc_user = User.objects.create_user(username='sc1', password='StrongPass!2026')
        self.service_center = ServiceCenterProfile.objects.create(
            user=sc_user,
            center_name='Kandy Auto Care',
            contact_name='Chathura Bandara',
            phone='0812223344',
            address='45 Peradeniya Road',
            city='Kandy',
        )

        sup_user = User.objects.create_user(username='sup1', password='StrongPass!2026')
        self.supplier = SupplierProfile.objects.create(
            user=sup_user,
            shop_name='Lanka Genuine Spares',
            contact_person='Nihal Perera',
            phone='0112445566',
            address='120 Panchikawatta Road, Colombo 10',
        )
        self.inventory = SupplierInventory.objects.create(
            supplier=self.supplier,
            sku='TOY-BRK-001',
            part_name='Toyota Front Brake Pad Set',
            cost_price='8500.00',
            selling_price='11500.00',
            logivis_price='10500.00',
            quantity_on_hand=10,
            quantity_reserved=2,
        )

        self.sourced_req = ServiceCenterRequest.objects.create(
            service_center=self.service_center,
            part_name='Toyota Front Brake Pad Set',
            oem_or_sku='TOY-BRK-001',
            quantity=2,
            urgency='urgent',
            vehicle_ref='WP CAB-1234',
            status='sourced',
        )
        self.b2b_order = SupplierB2BOrder.objects.create(
            request=self.sourced_req,
            supplier=self.supplier,
            inventory_item=self.inventory,
            quantity=2,
            status='reserved',
            delivery_method='agent',
        )

        self.client.force_authenticate(user=self.agent_user)

    def test_queue_enriches_pickup_and_dropoff_and_full_lifecycle(self):
        # 1. Queue lists sourced run with real supplier & service center details
        res_q = self.client.get('/api/staff/dispatch/queue/')
        self.assertEqual(res_q.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_q.data), 1)
        item = res_q.data[0]
        self.assertEqual(item['pickup_details']['name'], 'Lanka Genuine Spares')
        self.assertEqual(item['pickup_details']['phone'], '0112445566')
        self.assertEqual(item['service_center_details']['center_name'], 'Kandy Auto Care')
        self.assertEqual(item['service_center_details']['city'], 'Kandy')

        # 2. Agent can claim a sourced run (previously broken when assign rejected sourced)
        res_claim = self.client.patch(f'/api/staff/dispatch/{self.sourced_req.id}/assign/')
        self.assertEqual(res_claim.status_code, status.HTTP_200_OK)
        self.assertEqual(res_claim.data['run']['status'], 'assigned_to_staff')

        # 3. Another agent cannot mark someone else's run picked up
        self.client.force_authenticate(user=self.other_agent_user)
        res_forbidden = self.client.patch(f'/api/staff/dispatch/{self.sourced_req.id}/pickup/')
        self.assertEqual(res_forbidden.status_code, status.HTTP_403_FORBIDDEN)

        # 4. Owner releases then re-claims
        self.client.force_authenticate(user=self.agent_user)
        res_release = self.client.patch(f'/api/staff/dispatch/{self.sourced_req.id}/unassign/')
        self.assertEqual(res_release.status_code, status.HTTP_200_OK)
        self.assertEqual(res_release.data['run']['status'], 'sourced')

        res_reclaim = self.client.patch(f'/api/staff/dispatch/{self.sourced_req.id}/assign/')
        self.assertEqual(res_reclaim.status_code, status.HTTP_200_OK)

        # 5. Cannot deliver before pickup
        res_early_deliver = self.client.patch(f'/api/staff/dispatch/{self.sourced_req.id}/deliver/')
        self.assertEqual(res_early_deliver.status_code, status.HTTP_400_BAD_REQUEST)

        # 6. Pickup transitions to in_transit and updates B2B order
        res_pickup = self.client.patch(f'/api/staff/dispatch/{self.sourced_req.id}/pickup/')
        self.assertEqual(res_pickup.status_code, status.HTTP_200_OK)
        self.assertEqual(res_pickup.data['run']['status'], 'in_transit')
        self.b2b_order.refresh_from_db()
        self.assertEqual(self.b2b_order.status, 'picked_up')

        # 7. Deliver transitions to delivered
        res_deliver = self.client.patch(f'/api/staff/dispatch/{self.sourced_req.id}/deliver/')
        self.assertEqual(res_deliver.status_code, status.HTTP_200_OK)
        self.assertEqual(res_deliver.data['run']['status'], 'delivered')

        # 8. Agent summary reflects delivered count
        res_summary = self.client.get('/api/staff/dispatch/agent-summary/')
        self.assertEqual(res_summary.status_code, status.HTTP_200_OK)
        self.assertEqual(res_summary.data['stats']['delivered_total'], 1)
        self.assertEqual(res_summary.data['profile']['vehicle_number'], 'WP CAA-4412')

    def test_profile_patch_blocks_staff_type_escalation(self):
        res = self.client.patch(
            '/api/staff/dispatch/profile/',
            {'active_status': False, 'staff_type': 'operations_manager'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.agent_profile.refresh_from_db()
        self.assertFalse(self.agent_profile.active_status)
        self.assertEqual(self.agent_profile.staff_type, 'delivery_agent')

