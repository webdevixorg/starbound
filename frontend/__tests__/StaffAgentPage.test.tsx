import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import StaffAgentDashboardPage from '@/app/portal/staff/agent/page';
import type { DeliveryRun, AgentSummaryResponse } from '@/services/apiAgentDispatch';

const mockFetchDispatchQueue = jest.fn();
const mockFetchAgentSummary = jest.fn();
const mockClaimDeliveryRun = jest.fn();
const mockReleaseDeliveryRun = jest.fn();
const mockMarkRunPickedUp = jest.fn();
const mockMarkRunDelivered = jest.fn();
const mockUpdateAgentProfile = jest.fn();

jest.mock('@/services/apiAgentDispatch', () => {
  const actual = jest.requireActual('@/services/apiAgentDispatch');
  return {
    ...actual,
    fetchDispatchQueue: (...args: unknown[]) => mockFetchDispatchQueue(...args),
    fetchAgentSummary: (...args: unknown[]) => mockFetchAgentSummary(...args),
    claimDeliveryRun: (...args: unknown[]) => mockClaimDeliveryRun(...args),
    releaseDeliveryRun: (...args: unknown[]) => mockReleaseDeliveryRun(...args),
    markRunPickedUp: (...args: unknown[]) => mockMarkRunPickedUp(...args),
    markRunDelivered: (...args: unknown[]) => mockMarkRunDelivered(...args),
    updateAgentProfile: (...args: unknown[]) => mockUpdateAgentProfile(...args),
  };
});

jest.mock('react-toastify', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
  },
}));

const activePickupRun: DeliveryRun = {
  id: '11111111-aaaa-bbbb-cccc-000000000001',
  service_center: 10,
  service_center_name: 'Kandy Auto Care',
  service_center_details: {
    id: 10,
    center_name: 'Kandy Auto Care',
    contact_name: 'Chathura Bandara',
    phone: '0812223344',
    address: '45 Peradeniya Road',
    city: 'Kandy',
  },
  pickup_details: {
    source_type: 'supplier',
    b2b_order_id: 'b2b-1',
    b2b_status: 'reserved',
    delivery_method: 'agent',
    name: 'Lanka Genuine Spares',
    contact_name: 'Nihal Perera',
    phone: '0112445566',
    address: '120 Panchikawatta Road, Colombo 10',
    sku: 'TOY-BRK-001',
    part_name: 'Toyota Front Brake Pad Set',
  },
  assigned_staff: 5,
  assigned_staff_details: {
    id: 5,
    full_name: 'Ruwan Kumara',
    staff_type: 'delivery_agent',
    phone: '0771112223',
    vehicle_number: 'WP CAA-4412',
    active_status: true,
  },
  job_card: null,
  job_card_summary: null,
  part_name: 'Toyota Front Brake Pad Set',
  oem_or_sku: 'TOY-BRK-001',
  quantity: 2,
  urgency: 'urgent',
  vehicle_ref: 'WP CAB-1234',
  status: 'assigned_to_staff',
  third_party_delivery: false,
  third_party_service_name: '',
  third_party_tracking_id: '',
  cancelled_by: '',
  cancellation_reason: '',
  created_at: new Date().toISOString(),
};

const availableSourcedRun: DeliveryRun = {
  ...activePickupRun,
  id: '22222222-aaaa-bbbb-cccc-000000000002',
  part_name: 'Denso Iridium Spark Plugs',
  oem_or_sku: 'DEN-SPK-404',
  quantity: 4,
  urgency: 'standard',
  status: 'sourced',
  assigned_staff: null,
  assigned_staff_details: null,
};

const summaryResponse: AgentSummaryResponse = {
  profile: {
    id: 5,
    user_id: 9,
    username: 'rider1',
    email: 'rider1@logivis.com',
    full_name: 'Ruwan Kumara',
    staff_type: 'delivery_agent',
    staff_type_label: 'Delivery Agent',
    phone: '0771112223',
    vehicle_number: 'WP CAA-4412',
    active_status: true,
    assigned_requests_count: 1,
  },
  stats: {
    assigned_pending_pickup: 1,
    in_transit: 0,
    available_to_claim: 1,
    delivered_today: 0,
    delivered_total: 3,
    urgent_active: 1,
  },
  server_time: new Date().toISOString(),
};

describe('StaffAgentDashboardPage (/portal/staff/agent)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFetchDispatchQueue.mockResolvedValue([activePickupRun, availableSourcedRun]);
    mockFetchAgentSummary.mockResolvedValue(summaryResponse);
    mockClaimDeliveryRun.mockResolvedValue({ status: 'Assigned' });
    mockMarkRunPickedUp.mockResolvedValue({ status: 'Picked up' });
    mockMarkRunDelivered.mockResolvedValue({ status: 'Delivered' });
    mockReleaseDeliveryRun.mockResolvedValue({ status: 'Unassigned' });
    mockUpdateAgentProfile.mockResolvedValue({
      ...summaryResponse.profile,
      active_status: false,
    });
  });

  it('renders live supplier pickup, service center drop-off, real map embed, and no hardcoded mock text', async () => {
    render(<StaffAgentDashboardPage />);

    await waitFor(() => {
      expect(screen.getAllByText('Toyota Front Brake Pad Set').length).toBeGreaterThan(0);
    });

    // Real supplier & service center details
    expect(screen.getAllByText('Lanka Genuine Spares').length).toBeGreaterThan(0);
    expect(screen.getAllByText('120 Panchikawatta Road, Colombo 10').length).toBeGreaterThan(0);
    expect(screen.getByText('Kandy Auto Care')).toBeInTheDocument();
    expect(screen.getByText('45 Peradeniya Road, Kandy')).toBeInTheDocument();
    expect(screen.getByText('WP CAA-4412')).toBeInTheDocument();

    // Real Google Maps embed & navigation link (no fake "Est. Arrival: 14 mins" or "Supplier Location")
    const mapFrame = screen.getByTitle('Map for Lanka Genuine Spares');
    expect(mapFrame).toHaveAttribute('src', expect.stringContaining('https://maps.google.com/maps?'));
    const navLink = screen.getByRole('link', { name: /Navigate in Google Maps/i });
    expect(navLink).toHaveAttribute('href', expect.stringContaining('https://www.google.com/maps/dir/?'));

    expect(screen.queryByText(/Est\. Arrival: 14 mins/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Supplier Location$/i)).not.toBeInTheDocument();
  });

  it('allows claiming an available run and confirming pickup on an active run', async () => {
    render(<StaffAgentDashboardPage />);

    await waitFor(() => {
      expect(screen.getAllByText('Toyota Front Brake Pad Set').length).toBeGreaterThan(0);
    });

    // Mark active run picked up
    fireEvent.click(screen.getByRole('button', { name: /Mark Picked Up/i }));
    await waitFor(() => {
      expect(mockMarkRunPickedUp).toHaveBeenCalledWith(activePickupRun.id);
    });

    // Switch to Available to Claim tab and claim sourced run
    fireEvent.click(screen.getByRole('button', { name: /Available to Claim/i }));
    await waitFor(() => {
      expect(screen.getByText('Denso Iridium Spark Plugs')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Claim Delivery Run/i }));
    await waitFor(() => {
      expect(mockClaimDeliveryRun).toHaveBeenCalledWith(availableSourcedRun.id);
    });
  });

  it('toggles real agent duty status via backend profile endpoint', async () => {
    render(<StaffAgentDashboardPage />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /On Duty/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /On Duty/i }));
    await waitFor(() => {
      expect(mockUpdateAgentProfile).toHaveBeenCalledWith({ active_status: false });
    });
  });
});
