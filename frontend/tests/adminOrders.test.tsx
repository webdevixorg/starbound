import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AdminOrdersManagementPage from '@/app/admin/orders/page';
import type { AdminOrder, OrderAnalyticsSummary } from '@/services/apiAdminOrders';

const mockFetchAdminOrders = jest.fn();
const mockFetchOrderAnalytics = jest.fn();
const mockUpdateAdminOrder = jest.fn();
const mockDispatchAdminOrder = jest.fn();
const mockAddAdminOrderNote = jest.fn();
const mockBulkUpdateAdminOrders = jest.fn();
const mockFetchAdminStaff = jest.fn();
const mockOpenInvoice = jest.fn((..._args: unknown[]) => true);
const mockOpenPackingSlip = jest.fn((..._args: unknown[]) => true);

jest.mock('@/services/apiAdminOrders', () => {
  const actual = jest.requireActual('@/services/apiAdminOrders');
  return {
    ...actual,
    fetchAdminOrders: (...args: unknown[]) => mockFetchAdminOrders(...args),
    fetchOrderAnalytics: (...args: unknown[]) => mockFetchOrderAnalytics(...args),
    updateAdminOrder: (...args: unknown[]) => mockUpdateAdminOrder(...args),
    dispatchAdminOrder: (...args: unknown[]) => mockDispatchAdminOrder(...args),
    addAdminOrderNote: (...args: unknown[]) => mockAddAdminOrderNote(...args),
    bulkUpdateAdminOrders: (...args: unknown[]) => mockBulkUpdateAdminOrders(...args),
  };
});

jest.mock('@/services/apiStaff', () => {
  const actual = jest.requireActual('@/services/apiStaff');
  return {
    ...actual,
    fetchAdminStaff: (...args: unknown[]) => mockFetchAdminStaff(...args),
  };
});

jest.mock('@/utils/printInvoice', () => {
  const actual = jest.requireActual('@/utils/printInvoice');
  return {
    ...actual,
    openBrandedInvoicePrintWindow: (...args: unknown[]) => mockOpenInvoice(...args),
    openBrandedPackingSlipPrintWindow: (...args: unknown[]) => mockOpenPackingSlip(...args),
  };
});

jest.mock('@/services/apiAccounting', () => ({
  generateTaxInvoice: jest.fn(),
  downloadTaxInvoicePdf: jest.fn(),
}));

jest.mock('react-toastify', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
    warning: jest.fn(),
  },
}));

const MOCK_ORDERS: AdminOrder[] = [
  {
    id: 42,
    order_number: 'LGV-00042',
    created_at: '2026-12-26T10:00:00Z',
    fulfillment: 'pending',
    payment_status: 'cod_pending',
    selected_payment_method: 'cod',
    coupon_code: 'COMBO10',
    subtotal: 20000,
    discount_amount: 2000,
    discount_label: '10% Smart Bundle',
    total: 18000,
    courier_provider: '',
    tracking_number: '',
    ship_to_different_address: false,
    billing_data: {
      firstName: 'Neranjan',
      lastName: 'Dissanayake',
      email: 'neranjansb@gmail.com',
      phone: '0712992752',
      address1: 'No 20, Nagasthenna Road',
      city: 'Kandy',
      state: 'Central',
      postalCode: '20000',
      country: 'Sri Lanka',
    },
    order_data: [
      { id: 1, name: 'Toyota OEM Oil Filter', price: 5000, quantity: 2 },
      { id: 2, name: 'Liqui Moly 0W-20 4L', price: 10000, quantity: 1 },
    ],
    internal_notes: [],
    timeline: [
      {
        event: 'order_created',
        status: 'pending',
        actor: 'neranjan',
        note: 'Order placed via cod',
        timestamp: '2026-12-26T10:00:00Z',
      },
    ],
  },
  {
    id: 43,
    order_number: 'LGV-00043',
    created_at: '2026-12-25T14:00:00Z',
    fulfillment: 'delivered',
    payment_status: 'paid',
    selected_payment_method: 'payhere',
    coupon_code: null,
    subtotal: 12000,
    discount_amount: 0,
    total: 12000,
    courier_provider: 'Domex Courier',
    tracking_number: 'DMX-88210',
    ship_to_different_address: false,
    billing_data: {
      firstName: 'Kasun',
      lastName: 'Perera',
      email: 'kasun@example.com',
      phone: '0771234567',
      address1: '55 Galle Road',
      city: 'Colombo',
      state: 'Western',
      postalCode: '00300',
      country: 'Sri Lanka',
    },
    order_data: [{ id: 3, name: 'Brembo Ceramic Brake Pads', price: 12000, quantity: 1 }],
    internal_notes: [],
    timeline: [],
  },
];

const MOCK_ANALYTICS: OrderAnalyticsSummary = {
  total_orders: 2,
  active_orders: 1,
  gross_revenue_lkr: 30000,
  paid_revenue_lkr: 12000,
  cod_pending_lkr: 18000,
  discount_total_lkr: 2000,
  average_order_value_lkr: 15000,
  today_orders: 1,
  today_revenue_lkr: 18000,
  week_orders: 2,
  week_revenue_lkr: 30000,
  by_fulfillment: {
    pending: 1,
    confirmed: 0,
    processing: 0,
    shipped: 0,
    delivered: 1,
    cancelled: 0,
  },
  by_payment: {
    paid: 1,
    cod_pending: 1,
    pending: 0,
    failed: 0,
    refunded: 0,
    cancelled: 0,
  },
};

describe('Admin Order Management System (/admin/orders)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFetchAdminOrders.mockResolvedValue(MOCK_ORDERS);
    mockFetchOrderAnalytics.mockResolvedValue(MOCK_ANALYTICS);
    mockFetchAdminStaff.mockResolvedValue({ results: [], summary: { total: 0, active: 0, inactive: 0, by_role: {} } });
  });

  test('renders live LKR KPIs, orders table, promo codes, tracking numbers, and filters by search', async () => {
    render(<AdminOrdersManagementPage />);

    expect(await screen.findByText('LGV-00042')).toBeInTheDocument();
    expect(screen.getByText('LGV-00043')).toBeInTheDocument();
    expect(screen.getByText('COMBO10')).toBeInTheDocument();
    expect(screen.getByText('DMX-88210')).toBeInTheDocument();
    expect(screen.getByText('Rs. 30,000')).toBeInTheDocument();

    const search = screen.getByLabelText(/search orders/i);
    fireEvent.change(search, { target: { value: 'DMX-88210' } });

    expect(screen.queryByText('LGV-00042')).not.toBeInTheDocument();
    expect(screen.getByText('LGV-00043')).toBeInTheDocument();
  });

  test('updates fulfillment status inline and supports bulk updates', async () => {
    mockUpdateAdminOrder.mockResolvedValue({
      ...MOCK_ORDERS[0],
      fulfillment: 'processing',
    });
    mockBulkUpdateAdminOrders.mockResolvedValue({
      updated_count: 1,
      updated_ids: [42],
    });

    render(<AdminOrdersManagementPage />);
    await screen.findByText('LGV-00042');

    const statusSelect = screen.getByLabelText(/fulfillment status for lgv-00042/i);
    fireEvent.change(statusSelect, { target: { value: 'processing' } });

    await waitFor(() => {
      expect(mockUpdateAdminOrder).toHaveBeenCalledWith(42, { fulfillment: 'processing' });
    });

    // Select row and run bulk payment update
    fireEvent.click(screen.getByLabelText(/select order lgv-00042/i));
    fireEvent.click(screen.getByRole('button', { name: /apply payment/i }));

    await waitFor(() => {
      expect(mockBulkUpdateAdminOrders).toHaveBeenCalledWith({
        order_ids: [42],
        payment_status: 'paid',
      });
    });
  });

  test('dispatches order with courier & tracking via Dispatch Modal', async () => {
    mockDispatchAdminOrder.mockResolvedValue({
      ...MOCK_ORDERS[0],
      fulfillment: 'shipped',
      courier_provider: 'PromptX Express',
      tracking_number: 'PX-55100',
    });

    render(<AdminOrdersManagementPage />);
    await screen.findByText('LGV-00042');

    fireEvent.click(screen.getByRole('button', { name: /dispatch order lgv-00042/i }));

    fireEvent.change(screen.getByLabelText(/courier provider/i), {
      target: { value: 'PromptX Express' },
    });
    fireEvent.change(screen.getByLabelText(/waybill \/ tracking number/i), {
      target: { value: 'PX-55100' },
    });

    fireEvent.click(screen.getByRole('button', { name: /save dispatch/i }));

    await waitFor(() => {
      expect(mockDispatchAdminOrder).toHaveBeenCalledWith(
        42,
        expect.objectContaining({
          courier_provider: 'PromptX Express',
          tracking_number: 'PX-55100',
          mark_shipped: true,
        })
      );
    });
  });

  test('opens Order Detail Drawer, adds internal note, and prints invoice & packing slip', async () => {
    mockAddAdminOrderNote.mockResolvedValue({
      ...MOCK_ORDERS[0],
      internal_notes: [
        {
          id: 'n1',
          author: 'Admin',
          text: 'Packed with bubble wrap',
          created_at: '2026-12-26T11:00:00Z',
        },
      ],
    });

    render(<AdminOrdersManagementPage />);
    await screen.findByText('LGV-00042');

    // Quick row print triggers
    fireEvent.click(screen.getByRole('button', { name: /print invoice for lgv-00042/i }));
    expect(mockOpenInvoice).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /print packing slip for lgv-00042/i }));
    expect(mockOpenPackingSlip).toHaveBeenCalledTimes(1);

    // Open detail drawer and add internal note
    fireEvent.click(screen.getByRole('button', { name: /inspect order lgv-00042/i }));
    fireEvent.click(screen.getByRole('button', { name: /notes & timeline/i }));

    fireEvent.change(screen.getByLabelText(/add internal staff note/i), {
      target: { value: 'Packed with bubble wrap' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^add note$/i }));

    await waitFor(() => {
      expect(mockAddAdminOrderNote).toHaveBeenCalledWith(42, 'Packed with bubble wrap');
    });
  });
});
