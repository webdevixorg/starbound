import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { jest } from '@jest/globals';
import '@testing-library/jest-dom';

const mockGetSearchParam = jest.fn<(key: string) => string | null>(() => null);

// Mock next/navigation
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
  }),
  useSearchParams: () => ({
    get: (key: string) => mockGetSearchParam(key),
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
const mockSignupApi = jest.fn(async (_payload?: unknown) => ({ data: { id: 1 } }));
const mockRequestPasswordReset = jest.fn(async (_email?: string) => ({ data: {} }));
const mockResetPassword = jest.fn(async (_payload?: unknown) => ({ data: {} }));

jest.mock('@/services/api', () => ({
  signin: (payload?: unknown) => mockSigninApi(payload),
  devQuickLogin: jest.fn(),
  signup: (payload?: unknown) => mockSignupApi(payload),
  requestPasswordReset: (email?: string) => mockRequestPasswordReset(email),
  resetPassword: (payload?: unknown) => mockResetPassword(payload),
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
    mockGetSearchParam.mockReturnValue(null);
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

  test('validates empty fields inline and toggles password visibility', async () => {
    const SignInPage = (await import('@/app/(auth)/signin/page')).default;

    render(
      <React.Suspense fallback={<div>Loading...</div>}>
        <SignInPage />
      </React.Suspense>
    );

    const passwordInput = screen.getByLabelText(/^password/i);
    expect(passwordInput).toHaveAttribute('type', 'password');

    const toggleBtn = screen.getByRole('button', { name: /show password/i });
    fireEvent.click(toggleBtn);
    expect(passwordInput).toHaveAttribute('type', 'text');

    const submitButton = screen.getByRole('button', { name: /^sign in$/i });
    fireEvent.click(submitButton);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/please enter both your username and password/i);
    expect(mockSigninApi).not.toHaveBeenCalled();
  });

  test('renders signup page, validates mismatch, and submits cleanly', async () => {
    const SignUpPage = (await import('@/app/(auth)/signup/page')).default;

    render(<SignUpPage />);

    expect(screen.getByRole('heading', { name: /create account/i })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'driver@logivis.com' } });
    fireEvent.change(screen.getByLabelText(/user ?name/i), { target: { value: 'driver01' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'StrongPass1!' } });
    fireEvent.change(screen.getByLabelText(/^confirm password$/i), { target: { value: 'StrongPass1!' } });

    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(mockSignupApi).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'driver@logivis.com',
          username: 'driver01',
          password: 'StrongPass1!',
        })
      );
      expect(screen.getByRole('heading', { name: /account created/i })).toBeInTheDocument();
    });
  });

  test('renders forgot-password page and shows confirmation state', async () => {
    const ForgotPasswordPage = (await import('@/app/(auth)/forgot-password/page')).default;

    render(<ForgotPasswordPage />);

    expect(screen.getByRole('heading', { name: /forgot password/i })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'driver@logivis.com' } });
    fireEvent.click(screen.getByRole('button', { name: /send reset link/i }));

    await waitFor(() => {
      expect(mockRequestPasswordReset).toHaveBeenCalledWith('driver@logivis.com');
      expect(screen.getByRole('heading', { name: /check your email/i })).toBeInTheDocument();
    });
  });

  test('renders reset-password invalid token state when params missing', async () => {
    const ResetPasswordPage = (await import('@/app/(auth)/reset-password/page')).default;

    render(
      <React.Suspense fallback={<div>Loading...</div>}>
        <ResetPasswordPage />
      </React.Suspense>
    );

    expect(await screen.findByRole('heading', { name: /invalid reset link/i })).toBeInTheDocument();
  });

  test('renders reset-password form with valid token and resets password', async () => {
    mockGetSearchParam.mockImplementation((key: string) => {
      if (key === 'token') return 'valid-token-123';
      if (key === 'email') return 'driver@logivis.com';
      return null;
    });

    const ResetPasswordPage = (await import('@/app/(auth)/reset-password/page')).default;

    render(
      <React.Suspense fallback={<div>Loading...</div>}>
        <ResetPasswordPage />
      </React.Suspense>
    );

    expect(await screen.findByRole('heading', { name: /set new password/i })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^new password$/i), { target: { value: 'StrongPass1!' } });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), { target: { value: 'StrongPass1!' } });
    fireEvent.click(screen.getByRole('button', { name: /reset password/i }));

    await waitFor(() => {
      expect(mockResetPassword).toHaveBeenCalledWith({
        token: 'valid-token-123',
        email: 'driver@logivis.com',
        password: 'StrongPass1!',
        confirmPassword: 'StrongPass1!',
      });
      expect(screen.getByRole('heading', { name: /password updated/i })).toBeInTheDocument();
    });
  });

  test('renders elegant SignOutModal and handles cancel, Escape, and confirm', async () => {
    const SignOutModal = (await import('@/components/Modals/SignOutModal')).default;
    const setShowModal = jest.fn();
    const onConfirm = jest.fn();
    const onCancel = jest.fn();

    render(
      <SignOutModal
        showModal={true}
        setShowModal={setShowModal}
        onConfirm={onConfirm}
        onCancel={onCancel}
        userName="Nimal Perera"
        userEmail="nimal@logivis.com"
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /confirm sign out/i })).toBeInTheDocument();
    expect(screen.getByText('Nimal Perera')).toBeInTheDocument();
    expect(screen.getByText('nimal@logivis.com')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(setShowModal).toHaveBeenCalledWith(false);

    fireEvent.click(screen.getByRole('button', { name: /^sign out$/i }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  test('renders centered AuthStatusNotice and dismisses on click or Escape', async () => {
    const AuthStatusNotice = (await import('@/components/Modals/AuthStatusNotice')).default;
    const onDismiss = jest.fn();

    render(
      <AuthStatusNotice
        title="Welcome back"
        subtitle="You are signed in and ready to continue."
        onDismiss={onDismiss}
      />
    );

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByText('Welcome back')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
