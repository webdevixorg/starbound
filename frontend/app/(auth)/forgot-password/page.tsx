'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Mail,
  X,
} from 'lucide-react';

import { requestPasswordReset } from '@/services/api';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import AuthShell from '@/components/Auth/AuthShell';
import InlineLoaderIcon from '@/components/UI/Icons/InlineLoader';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ForgotPassword: React.FC = () => {
  const { companyName } = useSiteSettings();
  const brandName = companyName || 'Logivis Automotive';

  const [email, setEmail] = useState('');
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setIsLoading(true);
    setError('');
    setMessage('If this email is registered, you will receive a password reset link shortly.');
    setSubmittedEmail(trimmedEmail);

    try {
      await requestPasswordReset(trimmedEmail);
      setIsSubmitted(true);
    } catch (err) {
      console.error('Password reset request failed:', err);
      setIsSubmitted(true);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell
      brandName={brandName}
      heroTitle="Back on the road in minutes."
      heroDescription="We'll email a secure, time-limited recovery link to your registered address so you can regain access safely."
      metrics={[
        { title: 'Time-Limited', subtitle: 'One-time secure link' },
        { title: 'Encrypted', subtitle: 'Protected token flow' },
        { title: '24/7 Access', subtitle: 'Instant email dispatch' },
      ]}
      topRightPrompt="Remember your password?"
      topRightLinkLabel="Sign in"
      topRightLinkHref="/signin"
      topRightLinkId="forgot-top-signin-link"
    >
      <div className="auth-card-surface rounded-2xl p-6 sm:p-9">
        {isSubmitted ? (
          <div className="text-center py-2 auth-alert-in">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 border border-emerald-200/80 text-[#5CAA2E] mb-5">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="font-heading text-2xl font-bold tracking-[-0.025em] text-[#0B1320]">
              Check your email
            </h1>
            <p className="mt-2 text-sm text-[#475569] leading-relaxed">{message}</p>
            {submittedEmail && (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 font-mono text-xs text-[#0B1320]">
                <Mail className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>{submittedEmail}</span>
              </p>
            )}
            <p className="mt-4 text-xs text-slate-400">
              Didn&apos;t see it? Check your spam or promotions folder.
            </p>

            <div className="mt-7 space-y-3">
              <Link
                href="/signin"
                id="forgot-success-signin-link"
                className="group w-full h-12 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgba(255,0,62,0.55)] flex items-center justify-center gap-2 transition-all duration-150"
              >
                <span>Back to Sign in</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
              <button
                type="button"
                id="forgot-request-again"
                onClick={() => {
                  setIsSubmitted(false);
                  setEmail('');
                  setSubmittedEmail('');
                  setMessage('');
                  setError('');
                }}
                className="w-full h-11 rounded-xl border border-slate-200/90 bg-white text-sm font-medium text-[#0B1320] hover:bg-slate-50 hover:border-slate-300 transition-colors"
              >
                Try another email
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-7">
              <h1 className="font-heading text-[28px] sm:text-[30px] font-bold tracking-[-0.025em] leading-tight text-[#0B1320]">
                Forgot password?
              </h1>
              <p className="mt-1.5 text-sm text-[#475569] leading-relaxed">
                Enter the email address associated with your {brandName} account and we&apos;ll send a reset link.
              </p>
            </div>

            {error && (
              <div
                id="forgot-error"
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

            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div>
                <label
                  htmlFor="email"
                  className="block text-[13px] font-medium text-[#0B1320] mb-1.5"
                >
                  Email address
                </label>
                <div className="relative">
                  <Mail
                    className={`pointer-events-none h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${
                      error ? 'text-red-400' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError('');
                    }}
                    disabled={isLoading}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'forgot-error' : undefined}
                    className={`w-full h-12 rounded-xl border pl-10 pr-4 text-sm text-[#0B1320] placeholder:text-slate-400 transition-all duration-150 focus:outline-none disabled:opacity-60 disabled:bg-slate-50 ${
                      error
                        ? 'border-red-300 bg-red-50/30 focus:border-red-500 focus:ring-4 focus:ring-red-500/10'
                        : 'border-slate-200/90 bg-slate-50/50 hover:border-slate-300 focus:bg-white focus:border-[#0B192C] focus:ring-4 focus:ring-[#0B192C]/[0.07]'
                    }`}
                    placeholder="you@example.com"
                  />
                </div>
              </div>

              <button
                id="forgot-submit"
                type="submit"
                disabled={isLoading}
                className="group w-full h-12 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] active:scale-[0.99] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgba(255,0,62,0.55)] hover:shadow-[0_12px_28px_-10px_rgba(194,0,47,0.65)] flex items-center justify-center gap-2 transition-all duration-150 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <>
                    <InlineLoaderIcon className="h-4 w-4" />
                    <span>Sending link…</span>
                  </>
                ) : (
                  <>
                    <span>Send reset link</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </>
                )}
              </button>
            </form>

            <div className="mt-7 text-center">
              <Link
                href="/signin"
                id="forgot-back-signin"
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

export default ForgotPassword;
