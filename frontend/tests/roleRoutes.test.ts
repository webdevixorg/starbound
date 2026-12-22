import {
  getDashboardPathForRole,
  getNotificationsPathForRole,
  getProfilePathForRole,
} from '@/utils/roleRoutes';

describe('Role-separated profile and workspace routes', () => {
  test('maps admin, staff, and customer profiles to separate routes', () => {
    expect(getProfilePathForRole('admin')).toBe('/admin/profile');
    expect(getProfilePathForRole('staff')).toBe('/staff/profile');
    expect(getProfilePathForRole('client')).toBe('/profile/edit-profile');
    expect(getProfilePathForRole(null)).toBe('/profile/edit-profile');
  });

  test('maps dashboards by role and staff_type', () => {
    expect(getDashboardPathForRole('admin')).toBe('/admin');
    expect(getDashboardPathForRole('staff', 'operations_manager')).toBe('/portal/staff/ops');
    expect(getDashboardPathForRole('staff', 'customer_support')).toBe('/portal/staff/support');
    expect(getDashboardPathForRole('staff', 'warehouse_staff')).toBe('/portal/staff/warehouse');
    expect(getDashboardPathForRole('staff', 'admin_staff')).toBe('/portal/staff/admin');
    expect(getDashboardPathForRole('staff', 'delivery_agent')).toBe('/portal/staff/agent');
    expect(getDashboardPathForRole('client')).toBe('/profile/dashboard');
  });

  test('keeps admin and staff notifications out of customer /profile', () => {
    expect(getNotificationsPathForRole('admin')).toBe('/admin/workflows');
    expect(getNotificationsPathForRole('staff', 'customer_support')).toBe('/portal/staff/support');
    expect(getNotificationsPathForRole('client')).toBe('/profile/notifications');
  });
});
