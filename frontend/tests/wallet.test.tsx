import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { jest } from '@jest/globals';
import '@testing-library/jest-dom';

const mockFetchUserOrders = jest.fn<(userId: number) => Promise<unknown>>();

jest.mock('@/services/apiProducts', () => ({
  fetchUserOrders: (userId: number) => mockFetchUserOrders(userId),
}));

jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 42, username: 'nimal', email: 'nimal@logivis.com' },
    loading: false,
  }),
}));

jest.mock('@/context/SiteSettingsContext', () => ({
  useSiteSettings: () => ({
    companyName: 'Logivis Automotive',
    baseCurrency: 'LKR',
    selectedCurrency: 'LKR',
    convertPrice: (amount: number | string | null | undefined) => {
      const n = Number(amount) || 0;
      return {
        amount: n,
        formatted: `Rs. ${new Intl.NumberFormat('en-US', {
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        }).format(n)}`,
      };
    },
  }),
}));

describe('Customer Transactions Page (/profile/wallet)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders real order transactions in selected base currency without hardcoded cards or credits', async () => {
    mockFetchUserOrders.mockResolvedValueOnce({
      results: [
        {
          id: 101,
          order_number: 'LGV-101',
          selected_payment_method: 'payhere',
          fulfillment: 'delivered',
          created_at: '2026-12-20T10:00:00Z',
          order_data: [
            { id: 1, name: 'Toyota Genuine Oil Filter', price: 4500, quantity: 2 },
          ],
        },
        {
          id: 102,
          order_number: 'LGV-102',
          selected_payment_method: 'cod',
          fulfillment: 'cancelled',
          created_at: '2026-12-18T08:00:00Z',
          order_data: [
            { id: 2, name: 'MK Kashiyama Brake Pads', price: 12000, quantity: 1 },
          ],
        },
      ],
    });

    const TransactionsPage = (await import('@/app/profile/wallet/page')).default;
    render(<TransactionsPage />);

    await waitFor(() => {
      expect(mockFetchUserOrders).toHaveBeenCalledWith(42);
      expect(screen.getByText('Toyota Genuine Oil Filter')).toBeInTheDocument();
      expect(screen.getByText('MK Kashiyama Brake Pads')).toBeInTheDocument();
    });

    // Base currency formatting (LKR / Rs.)
    expect(screen.getAllByText('Rs. 9,000').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Rs. 12,000')).toBeInTheDocument();
    expect(screen.getByText('PayHere')).toBeInTheDocument();
    expect(screen.getByText('Cash on Delivery')).toBeInTheDocument();

    // Ensure all hardcoded dummy wallet elements are gone
    expect(screen.queryByText(/Add Payment Method/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/4242/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Promotional Credits/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/ORD-9912/)).not.toBeInTheDocument();

    // Filter to Cancelled only
    fireEvent.click(screen.getByRole('tab', { name: /cancelled/i }));
    expect(screen.queryByText('Toyota Genuine Oil Filter')).not.toBeInTheDocument();
    expect(screen.getByText('MK Kashiyama Brake Pads')).toBeInTheDocument();
  });

  test('renders clean empty state when user has no orders', async () => {
    mockFetchUserOrders.mockResolvedValueOnce([]);

    const TransactionsPage = (await import('@/app/profile/wallet/page')).default;
    render(<TransactionsPage />);

    expect(await screen.findByText(/no transactions yet/i)).toBeInTheDocument();
  });
});
