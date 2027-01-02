'use client';

import React from 'react';
import Link from 'next/link';
import NextImage from 'next/image';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

export interface AuthShellMetric {
  title: string;
  subtitle: string;
}

interface AuthShellProps {
  brandName: string;
  eyebrow?: string;
  heroTitle: string;
  heroDescription: string;
  metrics?: AuthShellMetric[];
  topRightPrompt: string;
  topRightLinkLabel: string;
  topRightLinkHref: string;
  topRightLinkId?: string;
  children: React.ReactNode;
}

const DEFAULT_METRICS: AuthShellMetric[] = [
  { title: '100% Genuine', subtitle: 'OEM & Tier-1 parts' },
  { title: '1–2 Days', subtitle: 'Island-wide courier' },
  { title: 'Verified Fit', subtitle: 'Chassis-level match' },
];

const AuthShell: React.FC<AuthShellProps> = ({
  brandName,
  eyebrow,
  heroTitle,
  heroDescription,
  metrics = DEFAULT_METRICS,
  topRightPrompt,
  topRightLinkLabel,
  topRightLinkHref,
  topRightLinkId,
  children,
}) => {
  return (
    <main className="min-h-screen lg:h-screen lg:overflow-hidden w-full grid lg:grid-cols-12 bg-[#F4F7FB]">
      {/* Left Editorial Brand Showcase (Desktop) */}
      <aside className="hidden lg:flex lg:col-span-6 xl:col-span-7 lg:h-full relative flex-col justify-between overflow-hidden bg-[#070E1A] p-10 xl:p-14 text-white">
        {/* Studio Automotive Photography */}
        <img
          src="/images/auth-hero.jpg"
          alt=""
          aria-hidden="true"
          loading="eager"
          decoding="async"
          className="auth-hero-image pointer-events-none absolute inset-0 h-full w-full object-cover object-center select-none"
        />

        {/* Editorial Scrims for Effortless Legibility */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#070E1A]/85 via-[#070E1A]/15 to-[#060C17]/95"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#060C17]/65 via-transparent to-[#060C17]/20"
        />

        {/* Top Bar */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <Link
            href="/"
            id="auth-brand-home-desktop"
            className="inline-flex items-center focus-visible:ring-offset-[#070E1A] rounded-lg"
            aria-label={`${brandName} home`}
          >
            <NextImage
              src="/logo_white.png"
              alt={brandName}
              width={180}
              height={180}
              className="h-14 w-auto object-contain"
            />
          </Link>

          <Link
            href="/"
            id="auth-back-to-store"
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-medium text-slate-200 backdrop-blur-md transition-all hover:bg-white/[0.12] hover:text-white focus-visible:ring-offset-[#070E1A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to store</span>
          </Link>
        </div>

        {/* Bottom Editorial Anchor */}
        <div className="relative z-10 max-w-xl">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-slate-300/80">
            {eyebrow || `${brandName} · Sri Lanka`}
          </p>

          <h2 className="mt-3 font-heading text-4xl xl:text-[44px] font-bold tracking-[-0.03em] leading-[1.08] text-white">
            {heroTitle}
          </h2>

          <p className="mt-3.5 text-[15px] leading-relaxed text-slate-300/85 max-w-md">
            {heroDescription}
          </p>

          <dl className="mt-7 grid grid-cols-3 gap-6 border-t border-white/15 pt-6 max-w-lg">
            {metrics.map((item) => (
              <div key={item.title}>
                <dt className="font-heading text-base font-semibold tracking-[-0.015em] text-white">
                  {item.title}
                </dt>
                <dd className="mt-1 text-xs text-slate-300/75">
                  {item.subtitle}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </aside>

      {/* Right Authentication Surface */}
      <section className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between min-h-screen lg:min-h-0 lg:h-full lg:overflow-y-auto px-5 py-4 sm:px-10 sm:py-5 lg:px-12 xl:px-14">
        {/* Top Utility Navigation */}
        <header className="flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 lg:hidden">
            <Link
              href="/"
              id="auth-brand-home-mobile"
              className="inline-flex items-center rounded-lg"
              aria-label={`${brandName} home`}
            >
              <NextImage
                src="/logo.png"
                alt={brandName}
                width={150}
                height={98}
                className="h-9 sm:h-10 w-auto object-contain mix-blend-multiply"
              />
            </Link>
          </div>

          <div className="hidden lg:flex items-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#0B1320] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Storefront</span>
            </Link>
          </div>

          <p className="text-xs sm:text-sm text-slate-500">
            {topRightPrompt}{' '}
            <Link
              href={topRightLinkHref}
              id={topRightLinkId}
              className="font-semibold text-[#C2002F] hover:text-[#990025] transition-colors"
            >
              {topRightLinkLabel}
            </Link>
          </p>
        </header>

        {/* Centered Form Content */}
        <div className="w-full max-w-[430px] mx-auto my-auto py-3 sm:py-4 auth-fade-up">
          {children}
        </div>

        {/* Footer Legal & Security Notice */}
        <footer className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-slate-400 shrink-0">
          <span className="inline-flex items-center gap-1.5 text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-[#5CAA2E]" aria-hidden="true" />
            <span>Encrypted session</span>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <Link href="/terms-and-conditions" className="hover:text-[#0B1320] transition-colors">
            Terms
          </Link>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <Link href="/privacy-policy" className="hover:text-[#0B1320] transition-colors">
            Privacy
          </Link>
        </footer>
      </section>
    </main>
  );
};

export default AuthShell;
