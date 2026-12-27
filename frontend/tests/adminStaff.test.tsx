import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AdminStaffManagementPage from '@/app/admin/staff/page';
import type { StaffMember, StaffSummary } from '@/services/apiStaff';

const mockFetchAdminStaff = jest.fn();
const mockCreateAdminStaff = jest.fn();
const mockUpdateAdminStaff = jest.fn();
const mockDeleteAdminStaff = jest.fn();
const mockChangeStaffPassword = jest.fn();
const mockUpdateStaffUsername = jest.fn();
const mockToggleStaffStatus = jest.fn();
const mockBulkStaffAction = jest.fn();

jest.mock('@/services/apiStaff', () => {
  const actual = jest.requireActual('@/services/apiStaff');
  return {
    ...actual,
    fetchAdminStaff: (...args: unknown[]) => mockFetchAdminStaff(...args),
    createAdminStaff: (...args: unknown[]) => mockCreateAdminStaff(...args),
    updateAdminStaff: (...args: unknown[]) => mockUpdateAdminStaff(...args),
    deleteAdminStaff: (...args: unknown[]) => mockDeleteAdminStaff(...args),
    changeStaffPassword: (...args: unknown[]) => mockChangeStaffPassword(...args),
    updateStaffUsername: (...args: unknown[]) => mockUpdateStaffUsername(...args),
    toggleStaffStatus: (...args: unknown[]) => mockToggleStaffStatus(...args),
    bulkStaffAction: (...args: unknown[]) => mockBulkStaffAction(...args),
  };
});

jest.mock('react-toastify', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
    warning: jest.fn(),
  },
}));

const MOCK_STAFF: StaffMember[] = [
  {
    id: 1,
    user: 101,
    user_id: 101,
    username: 'kasun.ops',
    email: 'kasun@logivis.com',
    full_name: 'Kasun Perera',
    staff_type: 'operations_manager',
    phone: '0771234567',
    vehicle_number: '',
    active_status: true,
    is_active: true,
    is_staff: true,
    date_joined: '2026-10-01T08:00:00Z',
    last_login: '2026-12-25T10:00:00Z',
    assigned_requests_count: 4,
  },
  {
    id: 2,
    user: 102,
    user_id: 102,
    username: 'nimal.delivery',
    email: 'nimal@logivis.com',
    full_name: 'Nimal Silva',
    staff_type: 'delivery_agent',
    phone: '0719876543',
    vehicle_number: 'WP CAB-4821',
    active_status: false,
    is_active: false,
    is_staff: true,
    date_joined: '2026-11-12T08:00:00Z',
    last_login: null,
    assigned_requests_count: 1,
  },
];

const MOCK_SUMMARY: StaffSummary = {
  total: 2,
  active: 1,
  inactive: 1,
  by_role: {
    operations_manager: 1,
    delivery_agent: 1,
    warehouse_staff: 0,
    customer_support: 0,
    admin_staff: 0,
  },
};

describe('Admin Staff Management (/admin/staff)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFetchAdminStaff.mockResolvedValue({
      results: MOCK_STAFF,
      summary: MOCK_SUMMARY,
    });
  });

  test('renders KPI summary, staff usernames, roles, and filters by search', async () => {
    render(<AdminStaffManagementPage />);

    expect(await screen.findByText('Kasun Perera')).toBeInTheDocument();
    expect(screen.getByText('@kasun.ops')).toBeInTheDocument();
    expect(screen.getByText('Nimal Silva')).toBeInTheDocument();
    expect(screen.getByText('@nimal.delivery')).toBeInTheDocument();
    expect(screen.getByText('WP CAB-4821')).toBeInTheDocument();

    const searchInput = screen.getByLabelText(/search staff members/i);
    fireEvent.change(searchInput, { target: { value: 'nimal.delivery' } });

    expect(screen.queryByText('Kasun Perera')).not.toBeInTheDocument();
    expect(screen.getByText('Nimal Silva')).toBeInTheDocument();
  });

  test('creates a new staff member with custom username and password', async () => {
    mockCreateAdminStaff.mockResolvedValue({
      id: 3,
      user: 103,
      user_id: 103,
      username: 'dilani.support',
      email: 'dilani@logivis.com',
      full_name: 'Dilani Jaya',
      staff_type: 'customer_support',
      phone: '0775554444',
      vehicle_number: '',
      active_status: true,
      is_active: true,
      is_staff: true,
      assigned_requests_count: 0,
    });

    render(<AdminStaffManagementPage />);
    await screen.findByText('Kasun Perera');

    fireEvent.click(screen.getByRole('button', { name: /add staff member/i }));

    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: 'Dilani Jaya' },
    });
    fireEvent.change(screen.getByLabelText(/^username/i), {
      target: { value: 'dilani.support' },
    });
    fireEvent.change(screen.getByLabelText(/work email/i), {
      target: { value: 'dilani@logivis.com' },
    });
    fireEvent.change(screen.getByLabelText(/initial password/i), {
      target: { value: 'Logivis!2026' },
    });
    fireEvent.change(screen.getByLabelText(/staff role/i), {
      target: { value: 'customer_support' },
    });

    fireEvent.click(screen.getByRole('button', { name: /create staff account/i }));

    await waitFor(() => {
      expect(mockCreateAdminStaff).toHaveBeenCalledWith(
        expect.objectContaining({
          full_name: 'Dilani Jaya',
          username: 'dilani.support',
          email: 'dilani@logivis.com',
          password: 'Logivis!2026',
          staff_type: 'customer_support',
        })
      );
    });

    expect(await screen.findByText(/staff account created for dilani jaya/i)).toBeInTheDocument();
  });

  test('edits staff member username via Edit modal', async () => {
    mockUpdateAdminStaff.mockResolvedValue({
      ...MOCK_STAFF[0],
      username: 'kasun.lead',
    });

    render(<AdminStaffManagementPage />);
    await screen.findByText('Kasun Perera');

    fireEvent.click(screen.getByRole('button', { name: /edit kasun perera/i }));

    const usernameInput = screen.getByLabelText(/^username/i);
    fireEvent.change(usernameInput, { target: { value: 'kasun.lead' } });

    expect(screen.getByText(/renaming login from/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(mockUpdateAdminStaff).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          username: 'kasun.lead',
          full_name: 'Kasun Perera',
        })
      );
    });
  });

  test('changes staff password via dedicated Change Password modal', async () => {
    mockChangeStaffPassword.mockResolvedValue({
      status: 'password_updated',
      message: 'Password updated for @kasun.ops.',
      staff: MOCK_STAFF[0],
    });

    render(<AdminStaffManagementPage />);
    await screen.findByText('Kasun Perera');

    fireEvent.click(screen.getByRole('button', { name: /change password for kasun perera/i }));

    const newPw = screen.getByLabelText(/^new password/i);
    const confirmPw = screen.getByLabelText(/^confirm new password/i);

    fireEvent.change(newPw, { target: { value: 'NewStrong!2026' } });
    fireEvent.change(confirmPw, { target: { value: 'Mismatch!2026' } });
    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();

    fireEvent.change(confirmPw, { target: { value: 'NewStrong!2026' } });
    expect(screen.getByText(/passwords match/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /update password/i }));

    await waitFor(() => {
      expect(mockChangeStaffPassword).toHaveBeenCalledWith(1, 'NewStrong!2026', 'NewStrong!2026');
    });
  });

  test('deletes staff member through styled confirmation modal', async () => {
    mockDeleteAdminStaff.mockResolvedValue(undefined);

    render(<AdminStaffManagementPage />);
    await screen.findByText('Nimal Silva');

    fireEvent.click(screen.getByRole('button', { name: /delete nimal silva/i }));
    expect(screen.getByText(/delete staff account\?/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^delete account$/i }));

    await waitFor(() => {
      expect(mockDeleteAdminStaff).toHaveBeenCalledWith(2);
    });
  });
});
