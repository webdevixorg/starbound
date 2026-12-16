import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { LOGIVIS_BRAND } from '@/config/brand';

export const metadata: Metadata = {
  title: 'Careers',
  description: `Island-wide online automotive fulfillment operations across Sri Lanka at ${LOGIVIS_BRAND.name}.`,
  robots: {
    index: false,
    follow: false,
  },
};

export default function CareerPage() {
  return (
    <div className="w-full bg-[#F4F7FB] min-h-[70vh] flex items-center py-16 px-4">
      <div className="container mx-auto max-w-2xl">
        <div className="glass-panel rounded-2xl p-8 sm:p-10 text-center space-y-5">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#FFF0F3] border border-[#FF003E]/30 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#C2002F]">
            Island-Wide Sri Lanka Operations
          </span>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#0F172A]">
            No Open Positions Right Now
          </h1>
          <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
            {LOGIVIS_BRAND.name} operates as a specialist online auto parts &amp; car care
            retailer serving vehicle owners and workshops island-wide across Sri Lanka. We are not
            actively hiring at the moment, though you are welcome to share your profile with{' '}
            <a
              href={`mailto:${LOGIVIS_BRAND.email}`}
              className="font-semibold text-[#C2002F] hover:underline"
            >
              {LOGIVIS_BRAND.email}
            </a>{' '}
            for future logistics or automotive catalog roles.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/shop"
              className="inline-flex items-center justify-center rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] text-white font-heading font-bold text-xs uppercase tracking-wider px-6 py-3 transition-colors shadow-xs"
            >
              Browse Genuine Parts
            </Link>
            <Link
              href="/about-us"
              className="inline-flex items-center justify-center rounded-xl bg-white hover:bg-[#E8EEF5] border border-[#DCE4EE] text-[#0F172A] font-heading font-bold text-xs uppercase tracking-wider px-6 py-3 transition-colors"
            >
              About {LOGIVIS_BRAND.name}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
