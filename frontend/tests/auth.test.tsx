import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { jest } from '@jest/globals';
import '@testing-library/jest-dom';

// Mock next/navigation
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
  }),
  useSearchParams: () => ({
    get: jest.fn(),
  }),
}));

jest.mock('@/context/SiteSettingsContext', () => ({
  useSiteSettings: () => ({
    companyName: 'Logivis Automotive',
  }),
}));

jest.mock('@/components/Auth/DevQuickLogin', () => ({
  __esModule: true,
  default: () => null,
}));

const mockSigninApi = jest.fn(async (_payload?: unknown) => ({
  data: { access: 'mock-access-token', refresh: 'mock-refresh-token' },
}));

jest.mock('@/services/api', () => ({
  signin: (payload?: unknown) => mockSigninApi(payload),
  devQuickLogin: jest.fn(),
}));

// Mock AuthContext
const mockAuthContext = {
  isAuthenticated: false,
  loading: false,
  signin: jest.fn(),
  signout: jest.fn(),
  user: null,
  role: null,
  staffType: null,
  profile: null,
};

jest.mock('@/context/AuthContext', () => ({
  useAuth: () => mockAuthContext,
}));

describe('Authentication Components', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders signin page correctly', async () => {
    const SignInPage = (await import('@/app/(auth)/signin/page')).default;

    render(
      <React.Suspense fallback={<div>Loading...</div>}>
        <SignInPage />
      </React.Suspense>
    );

    expect(screen.getByRole('heading', { name: /^sign in$/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/user ?name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password/i)).toBeInTheDocument();
  });

  test('handles form submission', async () => {
    const SignInPage = (await import('@/app/(auth)/signin/page')).default;

    render(
      <React.Suspense fallback={<div>Loading...</div>}>
        <SignInPage />
      </React.Suspense>
    );

    const usernameInput = screen.getByLabelText(/user ?name/i);
    const passwordInput = screen.getByLabelText(/^password/i);
    const submitButton = screen.getByRole('button', { name: /^sign in$/i });

    fireEvent.change(usernameInput, { target: { value: 'testuser' } });
    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(mockSigninApi).toHaveBeenCalledWith({
        username: 'testuser',
        password: 'password123',
      });
      expect(mockAuthContext.signin).toHaveBeenCalledWith({
        access: 'mock-access-token',
        refresh: 'mock-refresh-token',
      });
    });
  });

  test('shows inline error banner on invalid credentials and clears when typing', async () => {
    mockSigninApi.mockRejectedValueOnce({ response: { status: 401, data: { detail: 'Invalid credentials' } } });
    const SignInPage = (await import('@/app/(auth)/signin/page')).default;

    render(
      <React.Suspense fallback={<div>Loading...</div>}>
        <SignInPage />
      </React.Suspense>
    );

    const usernameInput = screen.getByLabelText(/user ?name/i);
    const passwordInput = screen.getByLabelText(/^password/i);
    const submitButton = screen.getByRole('button', { name: /^sign in$/i });

    fireEvent.change(usernameInput, { target: { value: 'wronguser' } });
    fireEvent.change(passwordInput, { target: { value: 'wrongpass' } });
    fireEvent.click(submitButton);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/incorrect username or password/i);
    expect(usernameInput).toHaveAttribute('aria-invalid', 'true');
    expect(passwordInput).toHaveAttribute('aria-invalid', 'true');

    fireEvent.change(passwordInput, { target: { value: 'newpass' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
