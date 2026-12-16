'use client';

import React from 'react';
import Link from 'next/link';
import { GENUINE_PARTNER_BRANDS } from '@/config/brand';

const GenuineBrandShowcase: React.FC = () => {
  return (
    <section
      aria-label="Genuine Automotive Partner Brands"
      className="w-full bg-white/75 backdrop-blur-md border-y border-[#DCE4EE] py-7"
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-2 w-2 rounded-full bg-[#06B6D4]" />
            <h2 className="font-heading text-xs sm:text-sm font-bold uppercase tracking-wider text-[#0F172A]">
              100% Genuine OEM &amp; Tier-1 Partner Brands
            </h2>
          </div>
          <p className="text-xs text-[#475569]">
            Direct-sourced authentic maintenance parts &amp; detailing chemistry
          </p>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-9 gap-2.5">
          {GENUINE_PARTNER_BRANDS.map((brand) => (
            <Link
              key={brand.id}
              href={`/shop?query=${encodeURIComponent(brand.query)}`}
              className="group flex flex-col items-center justify-center rounded-xl border border-[#DCE4EE] bg-[#F4F7FB]/80 hover:bg-white hover:border-[#FF003E]/60 hover:shadow-glass px-2.5 py-3 text-center transition-all duration-200"
              title={`Browse genuine ${brand.name} products`}
            >
              <span className="font-heading text-[11px] sm:text-xs font-bold tracking-tight text-[#334155] group-hover:text-[#C2002F] transition-colors leading-tight">
                {brand.name}
              </span>
              <span className="mt-0.5 font-mono text-[9px] uppercase tracking-wider text-[#64748B] group-hover:text-[#C2002F] transition-colors">
                {brand.origin}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};

export default GenuineBrandShowcase;
