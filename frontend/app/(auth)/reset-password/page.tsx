'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  ShieldAlert,
  X,
} from 'lucide-react';

import { resetPassword } from '@/services/api';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import AuthShell from '@/components/Auth/AuthShell';
import InlineLoaderIcon from '@/components/UI/Icons/InlineLoader';

interface PasswordRule {
  id: string;
  label: string;
  errorText: string;
  test: (pw: string) => boolean;
}

const PASSWORD_RULES: PasswordRule[] = [
  {
    id: 'length',
    label: 'At least 8 characters',
    errorText: 'Password must be at least 8 characters long.',
    test: (pw) => pw.length >= 8,
  },
  {
    id: 'upper',
    label: 'One uppercase letter (A–Z)',
    errorText: 'Password must contain at least one uppercase letter.',
    test: (pw) => /[A-Z]/.test(pw),
  },
  {
    id: 'lower',
    label: 'One lowercase letter (a–z)',
    errorText: 'Password must contain at least one lowercase letter.',
    test: (pw) => /[a-z]/.test(pw),
  },
  {
    id: 'number',
    label: 'One number (0–9)',
    errorText: 'Password must contain at least one number.',
    test: (pw) => /\d/.test(pw),
  },
  {
    id: 'special',
    label: 'One special character (@$!%*?&)',
    errorText: 'Password must contain at least one special character (@$!%*?&).',
    test: (pw) => /[@$!%*?&]/.test(pw),
  },
];

const ResetPasswordForm: React.FC = () => {
  const { companyName } = useSiteSettings();
  const brandName = companyName || 'Logivis Automotive';
  const searchParams = useSearchParams();
  const navigate = useRouter();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isValidToken, setIsValidToken] = useState(true);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const token = searchParams?.get('token');
  const email = searchParams?.get('email');

  useEffect(() => {
    if (!token || !email) {
      setIsValidToken(false);
      setError('Invalid reset link. Please request a new password reset.');
    } else {
      setIsValidToken(true);
    }
  }, [token, email]);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  const handlePasswordKeyEvent = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    const failedRule = PASSWORD_RULES.find((rule) => !rule.test(password));
    if (failedRule) {
      setError(failedRule.errorText);
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      await resetPassword({
        token: token!,
        email: email!,
        password,
        confirmPassword,
      });

      setIsSuccess(true);

      redirectTimerRef.current = setTimeout(() => {
        navigate.push('/signin');
      }, 3000);
    } catch (err: unknown) {
      const apiErr = err as { response?: { status?: number } };
      if (apiErr.response?.status === 400) {
        setError('Invalid or expired reset token. Please request a new password reset.');
      } else if (apiErr.response?.status && apiErr.response.status >= 500) {
        setError('Server error. Please try again later.');
      } else {
        setError('Failed to reset password. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const passwordsMismatch = confirmPassword.length > 0 && password !== confirmPassword;

  return (
    <AuthShell
      brandName={brandName}
      heroTitle="Protect your garage & orders."
      heroDescription="Choose a strong, unique password to keep your saved vehicles, invoices, and delivery addresses secure."
      metrics={[
        { title: 'Strong Hash', subtitle: 'Salted credentials' },
        { title: 'Single Use', subtitle: 'Token invalidated' },
        { title: 'Instant Sync', subtitle: 'Ready across devices' },
      ]}
      topRightPrompt="Remember your password?"
      topRightLinkLabel="Sign in"
      topRightLinkHref="/signin"
      topRightLinkId="reset-top-signin-link"
    >
      <div className="auth-card-surface rounded-2xl p-6 sm:p-9">
        {!isValidToken ? (
          <div className="text-center py-2 auth-alert-in">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 border border-red-200/80 text-red-600 mb-5">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="font-heading text-2xl font-bold tracking-[-0.025em] text-[#0B1320]">
              Invalid reset link
            </h1>
            <p className="mt-2 text-sm text-[#475569] leading-relaxed">
              This password reset link is invalid or has expired. Request a fresh link to continue.
            </p>
            <div className="mt-7 space-y-3">
              <Link
                href="/forgot-password"
                id="reset-request-new-link"
                className="group w-full h-12 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgba(255,0,62,0.55)] flex items-center justify-center gap-2 transition-all duration-150"
              >
                <span>Request new reset link</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
              <Link
                href="/signin"
                id="reset-invalid-back-signin"
                className="w-full h-11 rounded-xl border border-slate-200/90 bg-white text-sm font-medium text-[#0B1320] hover:bg-slate-50 hover:border-slate-300 flex items-center justify-center transition-colors"
              >
                Back to Sign in
              </Link>
            </div>
          </div>
        ) : isSuccess ? (
          <div className="text-center py-2 auth-alert-in">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 border border-emerald-200/80 text-[#5CAA2E] mb-5">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="font-heading text-2xl font-bold tracking-[-0.025em] text-[#0B1320]">
              Password updated
            </h1>
            <p className="mt-2 text-sm text-[#475569] leading-relaxed">
              Your password has been reset successfully. Redirecting you to sign in shortly.
            </p>
            <div className="mt-7">
              <Link
                href="/signin"
                id="reset-success-signin-link"
                className="group w-full h-12 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgba(255,0,62,0.55)] flex items-center justify-center gap-2 transition-all duration-150"
              >
                <span>Go to Sign in</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-6">
              <h1 className="font-heading text-[28px] sm:text-[30px] font-bold tracking-[-0.025em] leading-tight text-[#0B1320]">
                Set new password
              </h1>
              <p className="mt-1.5 text-sm text-[#475569] leading-relaxed">
                Create a new password for <span className="font-medium text-[#0B1320]">{email}</span>.
              </p>
            </div>

            {error && (
              <div
                id="reset-error"
                role="alert"
                aria-live="assertive"
                className="auth-alert-in mb-5 flex items-start gap-2.5 rounded-xl border border-red-200/90 bg-red-50/90 px-3.5 py-3 text-sm text-red-800"
              >
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-red-600" aria-hidden="true" />
                <span className="flex-1 leading-snug">{error}</span>
                <button
                  type="button"
                  onClick={() => setError('')}
                  aria-label="Dismiss error"
                  className="shrink-0 rounded-md p-0.5 text-red-500 hover:bg-red-100 hover:text-red-700 transition-colors"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* New Password */}
              <div>
                <label
                  htmlFor="password"
                  className="block text-[13px] font-medium text-[#0B1320] mb-1.5"
                >
                  New password
                </label>
                <div className="relative">
                  <Lock
                    className={`pointer-events-none h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${
                      error ? 'text-red-400' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError('');
                    }}
                    onKeyUp={handlePasswordKeyEvent}
                    onKeyDown={handlePasswordKeyEvent}
                    disabled={isLoading}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'reset-error' : undefined}
                    className="w-full h-11 rounded-xl border border-slate-200/90 bg-slate-50/50 hover:border-slate-300 focus:bg-white focus:border-[#0B192C] focus:ring-4 focus:ring-[#0B192C]/[0.07] pl-10 pr-11 text-sm text-[#0B1320] placeholder:text-slate-400 transition-all duration-150 focus:outline-none disabled:opacity-60"
                    placeholder="Enter new password"
                  />
                  <button
                    type="button"
                    id="reset-toggle-password"
                    onClick={() => setShowPassword((prev) => !prev)}
                    disabled={isLoading}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors disabled:opacity-50"
                  >
                    {showPassword ? (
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

              {/* Confirm Password */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="confirmPassword"
                    className="block text-[13px] font-medium text-[#0B1320]"
                  >
                    Confirm new password
                  </label>
                  {passwordsMatch && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5CAA2E]">
                      <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                      Matches
                    </span>
                  )}
                  {passwordsMismatch && (
                    <span className="text-[11px] font-semibold text-red-600">
                      Does not match
                    </span>
                  )}
                </div>
                <div className="relative">
                  <Lock
                    className={`pointer-events-none h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${
                      passwordsMismatch ? 'text-red-400' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (error) setError('');
                    }}
                    disabled={isLoading}
                    aria-invalid={Boolean(error || passwordsMismatch)}
                    className={`w-full h-11 rounded-xl border pl-10 pr-11 text-sm text-[#0B1320] placeholder:text-slate-400 transition-all duration-150 focus:outline-none disabled:opacity-60 ${
                      passwordsMismatch
                        ? 'border-red-300 bg-red-50/30 focus:border-red-500 focus:ring-4 focus:ring-red-500/10'
                        : 'border-slate-200/90 bg-slate-50/50 hover:border-slate-300 focus:bg-white focus:border-[#0B192C] focus:ring-4 focus:ring-[#0B192C]/[0.07]'
                    }`}
                    placeholder="Re-enter new password"
                  />
                  <button
                    type="button"
                    id="reset-toggle-confirm-password"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    disabled={isLoading}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors disabled:opacity-50"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {/* Live Password Requirements Checklist */}
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Password requirements
                </p>
                <ul className="space-y-1.5">
                  {PASSWORD_RULES.map((rule) => {
                    const passed = rule.test(password);
                    return (
                      <li
                        key={rule.id}
                        className={`flex items-center gap-2 text-xs transition-colors ${
                          passed ? 'text-[#0B1320] font-medium' : 'text-slate-500'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition-colors ${
                            passed
                              ? 'bg-[#5CAA2E]/15 text-[#5CAA2E]'
                              : 'bg-slate-200/80 text-slate-400'
                          }`}
                        >
                          <Check className="h-2.5 w-2.5" strokeWidth={3} />
                        </span>
                        <span>{rule.label}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="pt-1">
                <button
                  id="reset-submit"
                  type="submit"
                  disabled={isLoading}
                  className="group w-full h-12 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] active:scale-[0.99] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgba(255,0,62,0.55)] hover:shadow-[0_12px_28px_-10px_rgba(194,0,47,0.65)] flex items-center justify-center gap-2 transition-all duration-150 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <>
                      <InlineLoaderIcon className="h-4 w-4" />
                      <span>Updating password…</span>
                    </>
                  ) : (
                    <>
                      <span>Reset password</span>
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </>
                  )}
                </button>
              </div>
            </form>

            <div className="mt-6 text-center">
              <Link
                href="/signin"
                id="reset-back-signin"
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-600 hover:text-[#0B1320] transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back to Sign in</span>
              </Link>
            </div>
          </>
        )}
      </div>
    </AuthShell>
  );
};

const ResetPasswordLoading = () => (
  <div className="min-h-screen w-full bg-[#F4F7FB] flex items-center justify-center">
    <div className="flex flex-col items-center gap-3">
      <div className="w-8 h-8 border-2 border-slate-200 border-t-[#ff003eeb] rounded-full animate-spin" />
      <span className="text-xs font-medium text-slate-500">Verifying reset link…</span>
    </div>
  </div>
);

const ResetPassword: React.FC = () => {
  return (
    <Suspense fallback={<ResetPasswordLoading />}>
      <ResetPasswordForm />
    </Suspense>
  );
};

export default ResetPassword;
