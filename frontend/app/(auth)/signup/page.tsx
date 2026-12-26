'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
  X,
} from 'lucide-react';
import { toast } from 'react-toastify';

import { signup } from '@/services/api';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import AuthShell from '@/components/Auth/AuthShell';
import GoogleSignInButton from '@/components/Auth/GoogleSignInButton';
import InlineLoaderIcon from '@/components/UI/Icons/InlineLoader';

const signupSchema = z
  .object({
    email: z.string().email('Please enter a valid email address'),
    username: z.string().min(3, 'Username must be at least 3 characters'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type SignUpFormData = z.infer<typeof signupSchema>;

function evaluateStrength(password: string): { score: number; label: string; color: string } {
  if (!password) return { score: 0, label: '', color: '' };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-red-500' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'bg-amber-500' };
  if (score === 3) return { score: 3, label: 'Good', color: 'bg-sky-500' };
  return { score: 4, label: 'Strong', color: 'bg-[#5CAA2E]' };
}

function extractSignupError(err: unknown): string {
  const axiosErr = err as {
    response?: {
      data?: Record<string, unknown> | string;
    };
  };
  const data = axiosErr?.response?.data;
  if (typeof data === 'string' && data.trim()) return data;
  if (data && typeof data === 'object') {
    if (typeof data.detail === 'string') return data.detail;
    for (const key of ['username', 'email', 'password', 'non_field_errors']) {
      const val = data[key];
      if (Array.isArray(val) && typeof val[0] === 'string') return val[0];
      if (typeof val === 'string') return val;
    }
  }
  return 'Unable to create your account right now. Please check your details and try again.';
}

const SignUp: React.FC = () => {
  const { companyName } = useSiteSettings();
  const brandName = companyName || 'Logivis Automotive';

  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const navigate = useRouter();

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<SignUpFormData>({
    resolver: zodResolver(signupSchema),
  });

  const watchedPassword = watch('password', '');
  const strength = evaluateStrength(watchedPassword);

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

  const onSubmit = async (data: SignUpFormData) => {
    setIsLoading(true);
    setServerError(null);

    try {
      await signup({
        username: data.username,
        email: data.email,
        first_name: '',
        last_name: '',
        password: data.password,
        groups: [2],
        role: '',
      });

      setIsSuccess(true);
      toast.success('Account created successfully! Redirecting to sign in...');

      redirectTimerRef.current = setTimeout(() => {
        navigate.push('/signin');
      }, 4000);
    } catch (err) {
      console.error('Registration failed:', err);
      const message = extractSignupError(err);
      setServerError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell
      brandName={brandName}
      heroTitle="One account. Every vehicle."
      heroDescription={`Join ${brandName} to save your vehicle chassis codes, track island-wide deliveries in real time, and reorder genuine OEM parts faster.`}
      metrics={[
        { title: 'My Garage', subtitle: 'Saved vehicle fitment' },
        { title: '1–2 Days', subtitle: 'Island-wide courier' },
        { title: 'Order Tracking', subtitle: 'Live dispatch updates' },
      ]}
      topRightPrompt="Already have an account?"
      topRightLinkLabel="Sign in"
      topRightLinkHref="/signin"
      topRightLinkId="signup-top-signin-link"
    >
      <div className="auth-card-surface rounded-2xl p-6 sm:p-9">
        {isSuccess ? (
          <div className="text-center py-2 auth-alert-in">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 border border-emerald-200/80 text-[#5CAA2E] mb-5">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="font-heading text-2xl font-bold tracking-[-0.025em] text-[#0B1320]">
              Account created
            </h1>
            <p className="mt-2 text-sm text-[#475569] leading-relaxed">
              Welcome to {brandName}. Your account is ready—taking you to sign in shortly.
            </p>
            <div className="mt-7">
              <Link
                href="/signin"
                id="signup-success-signin-link"
                className="group w-full h-12 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgba(255,0,62,0.55)] flex items-center justify-center gap-2 transition-all duration-150"
              >
                <span>Continue to Sign in</span>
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
                Create account
              </h1>
              <p className="mt-1.5 text-sm text-[#475569] leading-relaxed">
                Get started with your {brandName} account in under a minute.
              </p>
            </div>

            <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
              {serverError && (
                <div
                  id="signup-error"
                  role="alert"
                  aria-live="assertive"
                  className="auth-alert-in flex items-start gap-2.5 rounded-xl border border-red-200/90 bg-red-50/90 px-3.5 py-3 text-sm text-red-800"
                >
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-red-600" aria-hidden="true" />
                  <span className="flex-1 leading-snug">{serverError}</span>
                  <button
                    type="button"
                    onClick={() => setServerError(null)}
                    aria-label="Dismiss error"
                    className="shrink-0 rounded-md p-0.5 text-red-500 hover:bg-red-100 hover:text-red-700 transition-colors"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              {/* Email */}
              <div>
                <label
                  htmlFor="signup-email"
                  className="block text-[13px] font-medium text-[#0B1320] mb-1.5"
                >
                  Email address
                </label>
                <div className="relative">
                  <Mail
                    className={`pointer-events-none h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${
                      errors.email ? 'text-red-400' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <input
                    id="signup-email"
                    {...register('email', {
                      onChange: () => serverError && setServerError(null),
                    })}
                    type="email"
                    autoComplete="email"
                    disabled={isLoading}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? 'signup-email-error' : undefined}
                    className={`w-full h-11 rounded-xl border pl-10 pr-4 text-sm text-[#0B1320] placeholder:text-slate-400 transition-all duration-150 focus:outline-none disabled:opacity-60 disabled:bg-slate-50 ${
                      errors.email
                        ? 'border-red-300 bg-red-50/30 focus:border-red-500 focus:ring-4 focus:ring-red-500/10'
                        : 'border-slate-200/90 bg-slate-50/50 hover:border-slate-300 focus:bg-white focus:border-[#0B192C] focus:ring-4 focus:ring-[#0B192C]/[0.07]'
                    }`}
                    placeholder="you@example.com"
                  />
                </div>
                {errors.email && (
                  <p id="signup-email-error" className="mt-1.5 text-xs font-medium text-red-600">
                    {errors.email.message}
                  </p>
                )}
              </div>

              {/* Username */}
              <div>
                <label
                  htmlFor="signup-username"
                  className="block text-[13px] font-medium text-[#0B1320] mb-1.5"
                >
                  User name
                </label>
                <div className="relative">
                  <User
                    className={`pointer-events-none h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${
                      errors.username ? 'text-red-400' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <input
                    id="signup-username"
                    {...register('username', {
                      onChange: () => serverError && setServerError(null),
                    })}
                    type="text"
                    autoComplete="username"
                    disabled={isLoading}
                    aria-invalid={Boolean(errors.username)}
                    aria-describedby={errors.username ? 'signup-username-error' : undefined}
                    className={`w-full h-11 rounded-xl border pl-10 pr-4 text-sm text-[#0B1320] placeholder:text-slate-400 transition-all duration-150 focus:outline-none disabled:opacity-60 disabled:bg-slate-50 ${
                      errors.username
                        ? 'border-red-300 bg-red-50/30 focus:border-red-500 focus:ring-4 focus:ring-red-500/10'
                        : 'border-slate-200/90 bg-slate-50/50 hover:border-slate-300 focus:bg-white focus:border-[#0B192C] focus:ring-4 focus:ring-[#0B192C]/[0.07]'
                    }`}
                    placeholder="Choose a username"
                  />
                </div>
                {errors.username && (
                  <p id="signup-username-error" className="mt-1.5 text-xs font-medium text-red-600">
                    {errors.username.message}
                  </p>
                )}
              </div>

              {/* Password */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="signup-password"
                    className="block text-[13px] font-medium text-[#0B1320]"
                  >
                    Password
                  </label>
                  {strength.label && (
                    <span className="text-[11px] font-medium text-slate-500">
                      Strength: <span className="font-semibold text-[#0B1320]">{strength.label}</span>
                    </span>
                  )}
                </div>
                <div className="relative">
                  <Lock
                    className={`pointer-events-none h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${
                      errors.password ? 'text-red-400' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <input
                    id="signup-password"
                    {...register('password', {
                      onChange: () => serverError && setServerError(null),
                    })}
                    type={passwordVisible ? 'text' : 'password'}
                    autoComplete="new-password"
                    onKeyUp={handlePasswordKeyEvent}
                    onKeyDown={handlePasswordKeyEvent}
                    disabled={isLoading}
                    aria-invalid={Boolean(errors.password)}
                    aria-describedby={errors.password ? 'signup-password-error' : undefined}
                    className={`w-full h-11 rounded-xl border pl-10 pr-11 text-sm text-[#0B1320] placeholder:text-slate-400 transition-all duration-150 focus:outline-none disabled:opacity-60 disabled:bg-slate-50 ${
                      errors.password
                        ? 'border-red-300 bg-red-50/30 focus:border-red-500 focus:ring-4 focus:ring-red-500/10'
                        : 'border-slate-200/90 bg-slate-50/50 hover:border-slate-300 focus:bg-white focus:border-[#0B192C] focus:ring-4 focus:ring-[#0B192C]/[0.07]'
                    }`}
                    placeholder="At least 8 characters"
                  />
                  <button
                    type="button"
                    id="signup-toggle-password"
                    onClick={() => setPasswordVisible((prev) => !prev)}
                    disabled={isLoading}
                    aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors disabled:opacity-50"
                  >
                    {passwordVisible ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>

                {/* Live 4-segment Password Strength Meter */}
                {watchedPassword.length > 0 && (
                  <div className="mt-2 grid grid-cols-4 gap-1.5" aria-hidden="true">
                    {[1, 2, 3, 4].map((level) => (
                      <div
                        key={level}
                        className={`h-1 rounded-full transition-colors duration-200 ${
                          strength.score >= level ? strength.color : 'bg-slate-200'
                        }`}
                      />
                    ))}
                  </div>
                )}

                {capsLockOn && (
                  <p className="mt-1.5 text-xs font-medium text-amber-700 flex items-center gap-1.5">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Caps Lock is on</span>
                  </p>
                )}

                {errors.password && (
                  <p id="signup-password-error" className="mt-1.5 text-xs font-medium text-red-600">
                    {errors.password.message}
                  </p>
                )}
              </div>

              {/* Confirm Password */}
              <div>
                <label
                  htmlFor="signup-confirm-password"
                  className="block text-[13px] font-medium text-[#0B1320] mb-1.5"
                >
                  Confirm password
                </label>
                <div className="relative">
                  <Lock
                    className={`pointer-events-none h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${
                      errors.confirmPassword ? 'text-red-400' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <input
                    id="signup-confirm-password"
                    {...register('confirmPassword')}
                    type={confirmVisible ? 'text' : 'password'}
                    autoComplete="new-password"
                    disabled={isLoading}
                    aria-invalid={Boolean(errors.confirmPassword)}
                    aria-describedby={errors.confirmPassword ? 'signup-confirm-error' : undefined}
                    className={`w-full h-11 rounded-xl border pl-10 pr-11 text-sm text-[#0B1320] placeholder:text-slate-400 transition-all duration-150 focus:outline-none disabled:opacity-60 disabled:bg-slate-50 ${
                      errors.confirmPassword
                        ? 'border-red-300 bg-red-50/30 focus:border-red-500 focus:ring-4 focus:ring-red-500/10'
                        : 'border-slate-200/90 bg-slate-50/50 hover:border-slate-300 focus:bg-white focus:border-[#0B192C] focus:ring-4 focus:ring-[#0B192C]/[0.07]'
                    }`}
                    placeholder="Re-enter your password"
                  />
                  <button
                    type="button"
                    id="signup-toggle-confirm-password"
                    onClick={() => setConfirmVisible((prev) => !prev)}
                    disabled={isLoading}
                    aria-label={confirmVisible ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors disabled:opacity-50"
                  >
                    {confirmVisible ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {errors.confirmPassword && (
                  <p id="signup-confirm-error" className="mt-1.5 text-xs font-medium text-red-600">
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>

              {/* Submit */}
              <div className="pt-2">
                <button
                  id="signup-submit"
                  type="submit"
                  disabled={isLoading}
                  className="group w-full h-12 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] active:scale-[0.99] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgba(255,0,62,0.55)] hover:shadow-[0_12px_28px_-10px_rgba(194,0,47,0.65)] flex items-center justify-center gap-2 transition-all duration-150 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <>
                      <InlineLoaderIcon className="h-4 w-4" />
                      <span>Creating account…</span>
                    </>
                  ) : (
                    <>
                      <span>Create account</span>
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
            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200/80" />
              <span className="text-xs font-medium text-slate-400">Or continue with</span>
              <div className="h-px flex-1 bg-slate-200/80" />
            </div>

            {/* Real Google OAuth */}
            <div className="flex items-center">
              <GoogleSignInButton disabled={isLoading} label="Continue with Google" />
            </div>

            {/* Bottom Login CTA */}
            <p className="mt-6 text-center text-[13px] text-slate-500">
              Already have an account?{' '}
              <Link
                href="/signin"
                id="signup-bottom-signin-link"
                className="font-semibold text-[#0B1320] hover:text-[#C2002F] underline underline-offset-4 decoration-slate-300 hover:decoration-[#C2002F] transition-colors"
              >
                Sign in here
              </Link>
            </p>
          </>
        )}
      </div>
    </AuthShell>
  );
};

export default SignUp;
