import axiosInstance from '@/services/AxiosInstance';

export type StaffRoleType =
  | 'delivery_agent'
  | 'operations_manager'
  | 'warehouse_staff'
  | 'customer_support'
  | 'admin_staff';

export interface StaffMember {
  id: number;
  user: number;
  user_id?: number;
  username: string;
  email: string;
  first_name?: string;
  last_name?: string;
  full_name: string;
  staff_type: StaffRoleType | string;
  staff_type_label?: string;
  phone: string;
  vehicle_number: string;
  active_status: boolean;
  is_active?: boolean;
  is_staff?: boolean;
  is_superuser?: boolean;
  date_joined?: string | null;
  last_login?: string | null;
  assigned_requests_count?: number;
}

export interface StaffSummary {
  total: number;
  active: number;
  inactive: number;
  by_role: Record<string, number>;
}

export interface StaffListResponse {
  results: StaffMember[];
  summary: StaffSummary;
}

export interface CreateStaffPayload {
  full_name: string;
  username?: string;
  email?: string;
  password: string;
  staff_type: StaffRoleType | string;
  phone?: string;
  vehicle_number?: string;
  active_status?: boolean;
}

export interface UpdateStaffPayload {
  full_name?: string;
  username?: string;
  email?: string;
  staff_type?: StaffRoleType | string;
  phone?: string;
  vehicle_number?: string;
  active_status?: boolean;
  new_password?: string;
}

export interface StaffRoleMeta {
  value: StaffRoleType;
  label: string;
  shortLabel: string;
  description: string;
  portalPath: string;
  badgeClass: string;
}

export const STAFF_ROLE_OPTIONS: StaffRoleMeta[] = [
  {
    value: 'operations_manager',
    label: 'Operations Manager',
    shortLabel: 'Operations Mgr',
    description: 'Oversees dispatch fleets, service center assignments, and operational KPIs.',
    portalPath: '/portal/manager',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  {
    value: 'delivery_agent',
    label: 'Delivery Agent',
    shortLabel: 'Delivery Agent',
    description: 'Handles island-wide parts courier runs, B2B pickups, and vehicle delivery.',
    portalPath: '/portal/staff/agent',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  {
    value: 'warehouse_staff',
    label: 'Warehouse Staff',
    shortLabel: 'Warehouse',
    description: 'Manages SKU picking, packing, inventory stock checks, and barcode dispatch.',
    portalPath: '/portal/staff/warehouse',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    value: 'customer_support',
    label: 'Customer Support',
    shortLabel: 'Support',
    description: 'Assists motorists with fitment checks, order updates, and ticket resolution.',
    portalPath: '/portal/staff/support',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
  },
  {
    value: 'admin_staff',
    label: 'Administrative Staff',
    shortLabel: 'Admin Staff',
    description: 'Back-office administration, accounting support, catalog, and workflow ops.',
    portalPath: '/portal/staff/admin',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
  },
];

export function getStaffRoleMeta(role: string): StaffRoleMeta {
  return (
    STAFF_ROLE_OPTIONS.find((opt) => opt.value === role) || {
      value: 'delivery_agent',
      label: role.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      shortLabel: role,
      description: 'Platform staff member.',
      portalPath: '/staff/profile',
      badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    }
  );
}

export function extractStaffApiError(error: any, fallback = 'Action failed. Please try again.'): string {
  const data = error?.response?.data;
  if (!data) return error?.message || fallback;
  if (typeof data === 'string') return data;
  if (typeof data.error === 'string') return data.error;
  if (typeof data.detail === 'string') return data.detail;
  if (typeof data === 'object') {
    const messages: string[] = [];
    for (const [key, val] of Object.entries(data)) {
      const label = key === 'non_field_errors' ? '' : `${key.replace(/_/g, ' ')}: `;
      if (Array.isArray(val)) {
        messages.push(`${label}${val.join(', ')}`);
      } else if (typeof val === 'string') {
        messages.push(`${label}${val}`);
      }
    }
    if (messages.length > 0) return messages.join(' · ');
  }
  return fallback;
}

export function suggestUsernameFromName(fullName: string): string {
  const cleaned = fullName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 32);
  return cleaned;
}

export function generateStrongPassword(length = 14): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%&*?-_';
  const all = upper + lower + digits + symbols;

  const pick = (pool: string) => {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return pool[buf[0] % pool.length];
    }
    return pool[Math.floor(Math.random() * pool.length)];
  };

  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < length) {
    chars.push(pick(all));
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j =
      typeof crypto !== 'undefined' && crypto.getRandomValues
        ? crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1)
        : Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Too Short' | 'Weak' | 'Fair' | 'Strong' | 'Very Strong';
  checks: {
    minLength: boolean;
    hasMixedCase: boolean;
    hasNumber: boolean;
    hasSymbol: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  const checks = {
    minLength: password.length >= 8,
    hasMixedCase: /[a-z]/.test(password) && /[A-Z]/.test(password),
    hasNumber: /\d/.test(password),
    hasSymbol: /[^A-Za-z0-9]/.test(password),
  };

  if (!password || !checks.minLength) {
    return { score: password ? 1 : 0, label: 'Too Short', checks };
  }

  let score = 1;
  if (checks.hasMixedCase) score += 1;
  if (checks.hasNumber) score += 1;
  if (checks.hasSymbol && password.length >= 10) score += 1;

  const clamped = Math.min(4, score) as 1 | 2 | 3 | 4;
  const labels: Record<1 | 2 | 3 | 4, PasswordStrength['label']> = {
    1: 'Weak',
    2: 'Fair',
    3: 'Strong',
    4: 'Very Strong',
  };
  return { score: clamped, label: labels[clamped], checks };
}

export function buildStaffCsv(staffList: StaffMember[]): string {
  const headers = [
    'ID',
    'Full Name',
    'Username',
    'Email',
    'Role',
    'Phone',
    'Vehicle Number',
    'Status',
    'Assigned Requests',
    'Joined',
    'Last Login',
  ];

  const escapeCsv = (val: unknown) => {
    const str = val == null ? '' : String(val);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = staffList.map((s) => [
    s.id,
    s.full_name,
    s.username,
    s.email || '',
    getStaffRoleMeta(s.staff_type).label,
    s.phone || '',
    s.vehicle_number || '',
    s.active_status && s.is_active !== false ? 'Active' : 'Suspended',
    s.assigned_requests_count ?? 0,
    s.date_joined || '',
    s.last_login || '',
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');
}

function computeSummary(list: StaffMember[]): StaffSummary {
  const by_role: Record<string, number> = {};
  for (const opt of STAFF_ROLE_OPTIONS) {
    by_role[opt.value] = 0;
  }
  let active = 0;
  for (const member of list) {
    const isActive = Boolean(member.active_status && member.is_active !== false);
    if (isActive) active += 1;
    by_role[member.staff_type] = (by_role[member.staff_type] || 0) + 1;
  }
  return {
    total: list.length,
    active,
    inactive: Math.max(0, list.length - active),
    by_role,
  };
}

export async function fetchAdminStaff(params?: {
  search?: string;
  staff_type?: string;
  status?: string;
  ordering?: string;
}): Promise<StaffListResponse> {
  const response = await axiosInstance.get('/admin-dashboard/staff/', { params });
  const data = response.data;
  if (Array.isArray(data)) {
    return { results: data, summary: computeSummary(data) };
  }
  const results = Array.isArray(data?.results) ? data.results : [];
  return {
    results,
    summary: data?.summary || computeSummary(results),
  };
}

export async function createAdminStaff(payload: CreateStaffPayload): Promise<StaffMember> {
  const response = await axiosInstance.post('/admin-dashboard/staff/', payload);
  return response.data;
}

export async function updateAdminStaff(
  id: number,
  payload: UpdateStaffPayload
): Promise<StaffMember> {
  const response = await axiosInstance.patch(`/admin-dashboard/staff/${id}/`, payload);
  return response.data;
}

export async function deleteAdminStaff(id: number): Promise<void> {
  await axiosInstance.delete(`/admin-dashboard/staff/${id}/`);
}

export async function changeStaffPassword(
  id: number,
  new_password: string,
  confirm_password: string
): Promise<{ status: string; message: string; staff: StaffMember }> {
  const response = await axiosInstance.post(`/admin-dashboard/staff/${id}/change-password/`, {
    new_password,
    confirm_password,
  });
  return response.data;
}

export async function updateStaffUsername(
  id: number,
  username: string
): Promise<{ status: string; old_username: string; username: string; message: string; staff: StaffMember }> {
  const response = await axiosInstance.post(`/admin-dashboard/staff/${id}/update-username/`, {
    username,
  });
  return response.data;
}

export async function toggleStaffStatus(
  id: number
): Promise<{ status: string; staff: StaffMember }> {
  const response = await axiosInstance.post(`/admin-dashboard/staff/${id}/toggle-status/`);
  return response.data;
}

export async function bulkStaffAction(payload: {
  action: 'activate' | 'deactivate' | 'change_role';
  ids: number[];
  staff_type?: StaffRoleType;
}): Promise<{ updated_count: number; skipped_self: boolean; summary: StaffSummary }> {
  const response = await axiosInstance.post('/admin-dashboard/staff/bulk-action/', payload);
  return response.data;
}
