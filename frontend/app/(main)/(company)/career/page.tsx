import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { LOGIVIS_BRAND } from '@/config/brand';

export const metadata: Metadata = {
  title: 'Careers',
  description: `Lean online automotive fulfillment operations in Kandy at ${LOGIVIS_BRAND.name}.`,
  robots: {
    index: false,
    follow: false,
  },
};

export default function CareerPage() {
  return (
    <div className="w-full bg-[#F8FAFC] min-h-[70vh] flex items-center py-16 px-4">
      <div className="container mx-auto max-w-2xl">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-8 sm:p-10 shadow-sm text-center space-y-5">
          <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 border border-[#E2E8F0] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#475569]">
            Kandy Operations
          </span>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#0F172A]">
            No Open Positions Right Now
          </h1>
          <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
            {LOGIVIS_BRAND.name} operates as a lean, specialist online auto parts &amp; car care
            retailer based in Kandy, Sri Lanka. We are not actively hiring at the moment, though
            you are welcome to share your profile with{' '}
            <a
              href={`mailto:${LOGIVIS_BRAND.email}`}
              className="font-semibold text-[#DC2626] hover:underline"
            >
              {LOGIVIS_BRAND.email}
            </a>{' '}
            for future logistics or automotive catalog roles.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/shop"
              className="inline-flex items-center justify-center rounded-lg bg-[#DC2626] hover:bg-red-700 text-white font-heading font-bold text-xs uppercase tracking-wider px-6 py-3 transition-colors"
            >
              Browse Genuine Parts
            </Link>
            <Link
              href="/about-us"
              className="inline-flex items-center justify-center rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white font-heading font-bold text-xs uppercase tracking-wider px-6 py-3 transition-colors"
            >
              About {LOGIVIS_BRAND.name}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
