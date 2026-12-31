import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { jest } from '@jest/globals';
import '@testing-library/jest-dom';

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
  }),
  usePathname: () => '/profile/dashboard',
}));

jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 7, first_name: 'Kasun', username: 'kasun', email: 'kasun@logivis.com' },
    role: 'customer',
    loading: false,
  }),
}));

jest.mock('@/context/WishlistContext', () => ({
  useWishlist: () => ({
    wishlist: [{ id: 1 }, { id: 2 }],
  }),
}));

jest.mock('@/context/VehicleContext', () => ({
  useSelectedVehicle: () => ({
    selectedVehicle: { brand: 'Honda', model: 'Vezel', chassisCode: 'RU3' },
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

jest.mock('@/services/apiProducts', () => ({
  fetchUserOrders: jest.fn(async () => ({
    results: [
      {
        id: 201,
        order_number: 'LGV-201',
        fulfillment: 'shipped',
        created_at: '2026-12-22T09:00:00Z',
        order_data: [{ id: 10, name: 'Honda HCF-2 CVT Fluid', price: 8500, quantity: 2 }],
      },
    ],
  })),
  fetchReviewsByUserId: jest.fn(async () => [
    {
      id: 301,
      rating: 5,
      comment: 'Genuine OEM seal and fast delivery to Kandy.',
      created_at: '2026-12-19T12:00:00Z',
      product: { title: 'Honda HCF-2 CVT Fluid', slug: 'honda-hcf-2' },
    },
  ]),
}));

jest.mock('@/services/api', () => ({
  fetchVisitHistory: jest.fn(async () => [
    {
      item_id: 55,
      timestamp: '2026-12-20T10:00:00Z',
      product: {
        title: 'Denso Iridium Spark Plugs',
        slug: 'denso-iridium',
        price: 6400,
        image: '',
        category: 'Ignition & Spark Plugs',
        brand: 'Denso',
        sku: 'SPK-DEN-IR4',
        stock_quantity: 12,
      },
    },
  ]),
  fetchConversations: jest.fn(async () => []),
}));

jest.mock('@/services/forum', () => ({
  fetchUserForumPosts: jest.fn(async () => ({
    results: [
      {
        id: 401,
        title: 'Best 0W-20 oil interval for Honda Vezel RU3?',
        slug: 'vezel-ru3-oil-interval',
        category: { name: 'Maintenance' },
        created_at: '2026-12-15T10:00:00Z',
      },
    ],
  })),
}));

describe('Customer Profile Dashboard (/profile/dashboard)', () => {
  test('renders modern overview with active vehicle, real orders in base currency, visited parts, and activity tabs', async () => {
    const DashboardPage = (await import('@/app/profile/dashboard/page')).default;
    render(<DashboardPage />);

    expect(await screen.findByRole('heading', { name: /welcome back, kasun/i })).toBeInTheDocument();
    expect(screen.getByText(/Honda Vezel RU3/i)).toBeInTheDocument();

    // Real order & LKR total
    expect(screen.getByText('Honda HCF-2 CVT Fluid')).toBeInTheDocument();
    expect(screen.getAllByText('Rs. 17,000').length).toBeGreaterThanOrEqual(1);

    // Visited product in LKR with meaningful catalog metadata (not repeated static text)
    expect(screen.getByText('Denso Iridium Spark Plugs')).toBeInTheDocument();
    expect(screen.getByText('Ignition & Spark Plugs')).toBeInTheDocument();
    expect(screen.getByText('In Stock')).toBeInTheDocument();
    expect(screen.getByText('Rs. 6,400')).toBeInTheDocument();
    expect(screen.queryByText(/Genuine Catalog Part/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\$6400/)).not.toBeInTheDocument();

    // Switch activity tab to Reviews & Forum
    fireEvent.click(screen.getByRole('tab', { name: /reviews/i }));
    expect(screen.getByText(/Genuine OEM seal/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /forum/i }));
    expect(screen.getByText(/Best 0W-20 oil interval/i)).toBeInTheDocument();
  });
});
