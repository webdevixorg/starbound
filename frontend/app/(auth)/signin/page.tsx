'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Lock,
  User,
  X,
} from 'lucide-react';
import { toast } from 'react-toastify';

import { useRouter, useSearchParams } from 'next/navigation';
import { signin as signinApi, devQuickLogin } from '@/services/api';
import type { DemoUser } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import AuthShell from '@/components/Auth/AuthShell';
import GoogleSignInButton from '@/components/Auth/GoogleSignInButton';
import DevQuickLogin from '@/components/Auth/DevQuickLogin';
import FaceBookIcon from '@/components/UI/Icons/FaceBook';
import InlineLoaderIcon from '@/components/UI/Icons/InlineLoader';

const SignInContent: React.FC = () => {
  const { companyName } = useSiteSettings();
  const brandName = companyName || 'Logivis Automotive';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const navigate = useRouter();
  const searchParams = useSearchParams();
  const { signin, isAuthenticated, loading, role, staffType } = useAuth();

  // Get return URL from query parameters
  const returnUrl = searchParams.get('returnUrl');

  // Redirect to admin or profile dashboard if signed in
  useEffect(() => {
    if (!loading && isAuthenticated && role !== null) {
      if (role === 'admin') {
        navigate.push('/admin');
      } else if (role === 'supplier') {
        navigate.push('/portal/supplier');
      } else if (role === 'service_center') {
        navigate.push('/portal/service-center');
      } else if (role === 'staff') {
        if (staffType === 'operations_manager') navigate.push('/portal/staff/ops');
        else if (staffType === 'customer_support') navigate.push('/portal/staff/support');
        else if (staffType === 'warehouse_staff') navigate.push('/portal/staff/warehouse');
        else if (staffType === 'admin_staff') navigate.push('/portal/staff/admin');
        else navigate.push('/portal/staff'); // delivery agent
      } else {
        const destination = returnUrl
          ? decodeURIComponent(returnUrl)
          : '/profile/dashboard';
        navigate.push(destination);
      }
    }
  }, [isAuthenticated, loading, role, staffType, navigate, returnUrl]);

  // Load saved credentials
  useEffect(() => {
    const savedUsername = localStorage.getItem('rememberedUsername');
    const savedRememberMe = localStorage.getItem('rememberMe') === 'true';
    if (savedUsername && savedRememberMe) {
      setUsername(savedUsername);
      setRememberMe(true);
    }
  }, []);

  const performSignin = async (user: string, pass: string | null) => {
    setIsLoading(true);
    setFormError(null);

    try {
      const response =
        pass === null
          ? await devQuickLogin(user)
          : await signinApi({ username: user, password: pass });

      if (response.data?.access && response.data?.refresh) {
        if (rememberMe) {
          localStorage.setItem('rememberedUsername', user);
          localStorage.setItem('rememberMe', 'true');
        } else {
          localStorage.removeItem('rememberedUsername');
          localStorage.removeItem('rememberMe');
        }

        signin({
          access: response.data.access,
          refresh: response.data.refresh,
        });
      } else {
        setFormError('Unable to complete sign in. Please try again.');
      }
    } catch (error: unknown) {
      const err = error as { response?: { status?: number; data?: { detail?: string } } };
      const status = err.response?.status;
      if (status === 401 || status === 400) {
        setFormError('Incorrect username or password. Please check your credentials and try again.');
      } else if (status === 429) {
        setFormError('Too many sign-in attempts. Please wait a moment and try again.');
      } else if (status && status >= 500) {
        setFormError('Something went wrong on our end. Please try again later.');
      } else {
        setFormError('Unable to reach the server. Please check your connection and try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setFormError('Please enter both your username and password to continue.');
      return;
    }
    performSignin(trimmedUser, password);
  };

  const handlePasswordKeyEvent = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  };

  // Dev quick access: one-click login via the DEBUG-only token endpoint.
  const handleQuickSelect = (user: DemoUser) => {
    setUsername(user.username);
    setPassword('');
    setFormError(null);
    performSignin(user.username, null);
  };

  return (
    <AuthShell
      brandName={brandName}
      heroTitle="Precision parts. Effortless access."
      heroDescription="Sign in to track island-wide deliveries, manage your saved vehicles, and order genuine OEM-verified parts in seconds."
      topRightPrompt="New here?"
      topRightLinkLabel="Create account"
      topRightLinkHref="/signup"
      topRightLinkId="signin-top-signup-link"
    >
      <div className="auth-card-surface rounded-2xl p-6 sm:p-9">
        <div className="mb-7">
          <h1 className="font-heading text-[28px] sm:text-[30px] font-bold tracking-[-0.025em] leading-tight text-[#0B1320]">
            Sign in
          </h1>
          <p className="mt-1.5 text-sm text-[#475569] leading-relaxed">
            Enter your credentials to access your {brandName} account.
          </p>
        </div>

        <form className="space-y-5" onSubmit={handleSubmit} noValidate>
          {/* Inline Error Banner (modern accessible auth UX, no popup alert) */}
          {formError && (
            <div
              id="signin-error"
              role="alert"
              aria-live="assertive"
              className="auth-alert-in flex items-start gap-2.5 rounded-xl border border-red-200/90 bg-red-50/90 px-3.5 py-3 text-sm text-red-800"
            >
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-red-600" aria-hidden="true" />
              <span className="flex-1 leading-snug">{formError}</span>
              <button
                type="button"
                onClick={() => setFormError(null)}
                aria-label="Dismiss error"
                className="shrink-0 rounded-md p-0.5 text-red-500 hover:bg-red-100 hover:text-red-700 transition-colors"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Username Field */}
          <div>
            <label
              htmlFor="signin-username"
              className="block text-[13px] font-medium text-[#0B1320] mb-1.5"
            >
              User name
            </label>
            <div className="relative">
              <User
                className={`pointer-events-none h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${
                  formError ? 'text-red-400' : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              <input
                id="signin-username"
                name="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (formError) setFormError(null);
                }}
                required
                disabled={isLoading}
                aria-invalid={Boolean(formError)}
                aria-describedby={formError ? 'signin-error' : undefined}
                className={`w-full h-12 rounded-xl border pl-10 pr-4 text-sm text-[#0B1320] placeholder:text-slate-400 transition-all duration-150 focus:outline-none disabled:opacity-60 disabled:bg-slate-50 ${
                  formError
                    ? 'border-red-300 bg-red-50/30 focus:border-red-500 focus:ring-4 focus:ring-red-500/10'
                    : 'border-slate-200/90 bg-slate-50/50 hover:border-slate-300 focus:bg-white focus:border-[#0B192C] focus:ring-4 focus:ring-[#0B192C]/[0.07]'
                }`}
                placeholder="Enter your username"
              />
            </div>
          </div>

          {/* Password Field */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="signin-password"
                className="block text-[13px] font-medium text-[#0B1320]"
              >
                Password
                {rememberMe && (
                  <span className="ml-2 inline-flex items-center rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                    30-day session
                  </span>
                )}
              </label>
              <Link
                href="/forgot-password"
                id="signin-forgot-password"
                className="text-xs font-semibold text-[#C2002F] hover:text-[#990025] transition-colors"
              >
                Forgot password?
              </Link>
            </div>

            <div className="relative">
              <Lock
                className={`pointer-events-none h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${
                  formError ? 'text-red-400' : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              <input
                id="signin-password"
                name="password"
                type={passwordVisible ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (formError) setFormError(null);
                }}
                onKeyUp={handlePasswordKeyEvent}
                onKeyDown={handlePasswordKeyEvent}
                required
                disabled={isLoading}
                aria-invalid={Boolean(formError)}
                aria-describedby={formError ? 'signin-error' : undefined}
                className={`w-full h-12 rounded-xl border pl-10 pr-11 text-sm text-[#0B1320] placeholder:text-slate-400 transition-all duration-150 focus:outline-none disabled:opacity-60 disabled:bg-slate-50 ${
                  formError
                    ? 'border-red-300 bg-red-50/30 focus:border-red-500 focus:ring-4 focus:ring-red-500/10'
                    : 'border-slate-200/90 bg-slate-50/50 hover:border-slate-300 focus:bg-white focus:border-[#0B192C] focus:ring-4 focus:ring-[#0B192C]/[0.07]'
                }`}
                placeholder="Enter your password"
              />
              <button
                type="button"
                id="signin-toggle-password"
                aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                onClick={() => setPasswordVisible((prev) => !prev)}
                disabled={isLoading}
                className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors disabled:opacity-50"
              >
                {passwordVisible ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>

            {capsLockOn && (
              <p className="mt-1.5 text-xs font-medium text-amber-700 flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Caps Lock is on</span>
              </p>
            )}
          </div>

          {/* Remember Me */}
          <div className="flex items-center justify-between pt-0.5">
            <label
              htmlFor="signin-remember"
              className="inline-flex items-center gap-2.5 cursor-pointer select-none group"
            >
              <span className="relative flex h-[18px] w-[18px] items-center justify-center">
                <input
                  id="signin-remember"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  disabled={isLoading}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className="h-[18px] w-[18px] rounded-[5px] border border-slate-300 bg-white transition-all peer-hover:border-slate-400 peer-checked:border-[#0B192C] peer-checked:bg-[#0B192C] peer-focus-visible:ring-2 peer-focus-visible:ring-[#ff003eeb] peer-focus-visible:ring-offset-2 peer-disabled:opacity-50"
                />
                <Check
                  aria-hidden="true"
                  className="pointer-events-none absolute h-3 w-3 text-white opacity-0 transition-opacity peer-checked:opacity-100"
                  strokeWidth={3}
                />
              </span>
              <span className="text-[13px] text-slate-600 group-hover:text-[#0B1320] transition-colors">
                Remember me for 30 days
              </span>
            </label>
          </div>

          {/* Primary Submit Button */}
          <div className="pt-1">
            <button
              id="signin-submit"
              type="submit"
              disabled={isLoading}
              className="group w-full h-12 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] active:scale-[0.99] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgba(255,0,62,0.55)] hover:shadow-[0_12px_28px_-10px_rgba(194,0,47,0.65)] flex items-center justify-center gap-2 transition-all duration-150 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <InlineLoaderIcon className="h-4 w-4" />
                  <span>Signing in…</span>
                </>
              ) : (
                <>
                  <span>Sign in</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </>
              )}
            </button>
          </div>
        </form>

        {/* Divider */}
        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200/80" />
          <span className="text-xs font-medium text-slate-400">Or continue with</span>
          <div className="h-px flex-1 bg-slate-200/80" />
        </div>

        {/* Social Sign-In */}
        <div className="flex items-center gap-2.5">
          <GoogleSignInButton disabled={isLoading} label="Google" />

          <button
            type="button"
            id="signin-apple"
            aria-label="Sign in with Apple"
            onClick={() => toast.info('Apple login coming soon!')}
            disabled={isLoading}
            className="flex items-center justify-center h-11 w-12 shrink-0 rounded-xl border border-slate-200/90 bg-white text-[#0B1320] shadow-[0_1px_2px_rgba(11,25,44,0.04)] hover:bg-slate-50 hover:border-slate-300 active:scale-[0.98] transition-all duration-150 disabled:opacity-50"
          >
            <svg
              className="w-[17px] h-[17px]"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
            </svg>
          </button>

          <button
            type="button"
            id="signin-facebook"
            aria-label="Sign in with Facebook"
            onClick={() => toast.info('Facebook login coming soon!')}
            disabled={isLoading}
            className="flex items-center justify-center h-11 w-12 shrink-0 rounded-xl border border-slate-200/90 bg-white text-[#1877F2] shadow-[0_1px_2px_rgba(11,25,44,0.04)] hover:bg-slate-50 hover:border-slate-300 active:scale-[0.98] transition-all duration-150 disabled:opacity-50"
          >
            <FaceBookIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Secondary Sign Up CTA */}
        <p className="mt-7 text-center text-[13px] text-slate-500">
          Don&apos;t have an account?{' '}
          <Link
            href="/signup"
            id="signin-bottom-signup-link"
            className="font-semibold text-[#0B1320] hover:text-[#C2002F] underline underline-offset-4 decoration-slate-300 hover:decoration-[#C2002F] transition-colors"
          >
            Sign up here
          </Link>
        </p>
      </div>

      {/* DEBUG-only Developer Quick Access Drawer */}
      <DevQuickLogin onSelect={handleQuickSelect} disabled={isLoading} />
    </AuthShell>
  );
};

// Loading component for Suspense fallback
const SignInLoading = () => (
  <div className="min-h-screen w-full bg-[#F4F7FB] flex items-center justify-center">
    <div className="flex flex-col items-center gap-3">
      <div className="w-8 h-8 border-2 border-slate-200 border-t-[#ff003eeb] rounded-full animate-spin" />
      <span className="text-xs font-medium text-slate-500">Loading sign in…</span>
    </div>
  </div>
);

// Main SignIn component with Suspense wrapper
const SignIn: React.FC = () => {
  return (
    <Suspense fallback={<SignInLoading />}>
      <SignInContent />
    </Suspense>
  );
};

export default SignIn;
