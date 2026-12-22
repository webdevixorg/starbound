/**
 * Canonical role-separated profile & workspace routes.
 * Keeps Admin (/admin/profile) and Staff (/staff/profile) strictly separated
 * from customer user profiles (/profile/*).
 */

export function getProfilePathForRole(role: string | null | undefined): string {
  if (role === 'admin') return '/admin/profile';
  if (role === 'staff') return '/staff/profile';
  if (role === 'supplier') return '/portal/supplier/settings';
  if (role === 'service_center') return '/portal/service-center/settings';
  return '/profile/edit-profile';
}

export function getDashboardPathForRole(
  role: string | null | undefined,
  staffType?: string | null,
): string {
  if (role === 'admin') return '/admin';
  if (role === 'staff') {
    if (staffType === 'operations_manager') return '/portal/staff/ops';
    if (staffType === 'customer_support') return '/portal/staff/support';
    if (staffType === 'warehouse_staff') return '/portal/staff/warehouse';
    if (staffType === 'admin_staff') return '/portal/staff/admin';
    return '/portal/staff/agent';
  }
  if (role === 'supplier') return '/portal/supplier';
  if (role === 'service_center') return '/portal/service-center';
  return '/profile/dashboard';
}

export function getNotificationsPathForRole(
  role: string | null | undefined,
  staffType?: string | null,
): string {
  if (role === 'admin') return '/admin/workflows';
  if (role === 'staff') return getDashboardPathForRole(role, staffType);
  return '/profile/notifications';
}
