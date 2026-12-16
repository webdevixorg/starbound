import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import BreadcrumbsComponent from '@/components/Common/Breadcrumbs';
import {
  ACTIVE_CATEGORY_PILLARS,
  GENUINE_PARTNER_BRANDS,
  LOGIVIS_BRAND,
  buildWhatsAppFitmentUrl,
} from '@/config/brand';

export const metadata: Metadata = {
  title: 'About Us',
  description: LOGIVIS_BRAND.description,
  keywords: [
    'Logivis Automotive',
    'island-wide auto parts Sri Lanka',
    'genuine spare parts Sri Lanka',
    'Toyota Honda Nissan Suzuki parts Sri Lanka',
    'car care essentials Sri Lanka',
  ],
  robots: 'index, follow',
  openGraph: {
    title: `About Us | ${LOGIVIS_BRAND.name}`,
    description: LOGIVIS_BRAND.description,
    type: 'website',
  },
};

export default function AboutUsPage() {
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    name: `About ${LOGIVIS_BRAND.name}`,
    description: LOGIVIS_BRAND.description,
    publisher: {
      '@type': 'AutoPartsStore',
      name: LOGIVIS_BRAND.name,
      url: LOGIVIS_BRAND.domain,
      telephone: '+94773700121',
      email: LOGIVIS_BRAND.email,
      areaServed: 'Sri Lanka',
      address: {
        '@type': 'PostalAddress',
        addressCountry: 'LK',
      },
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      <div className="w-full bg-[#F4F7FB] min-h-screen text-[#0F172A]">
        {/* Breadcrumbs */}
        <div className="w-full bg-white/80 backdrop-blur-md border-b border-[#DCE4EE]">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <BreadcrumbsComponent />
          </div>
        </div>

        {/* Page Intro Header (Futuristic Luminous Slate) */}
        <section className="w-full surface-metallic border-b border-[#DCE4EE]">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/85 backdrop-blur-md border border-[#DCE4EE] px-3.5 py-1 text-xs font-semibold text-[#C2002F] mb-4 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-[#06B6D4]" />
              <span>Island-Wide Sri Lanka • Direct-to-Consumer Auto Parts Specialist</span>
            </span>
            <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#0F172A] mb-4 max-w-3xl">
              Built for Sri Lankan Motorists Who Refuse Counterfeit Parts
            </h1>
            <p className="text-base sm:text-lg text-[#334155] max-w-3xl leading-relaxed">
              {LOGIVIS_BRAND.name} is a specialist Sri Lankan online automotive retailer holding{' '}
              <span className="font-mono text-[#C2002F] font-semibold">{LOGIVIS_BRAND.skuCount}</span>{' '}
              curated, courier-friendly (&lt; 2.00 kg) fast-moving maintenance components and
              Tier-1 car care essentials engineered for Toyota, Honda, Nissan, and Suzuki vehicles —
              serving vehicle owners and workshops island-wide.
            </p>
          </div>
        </section>

        {/* Main Content */}
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12">
          {/* Authentic Operational Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
            <div className="bg-white/90 backdrop-blur-md border border-[#DCE4EE] rounded-2xl p-5 shadow-glass">
              <div className="font-mono text-2xl font-bold text-[#0F172A]">74</div>
              <div className="font-heading text-xs font-bold uppercase tracking-wider text-[#C2002F] mt-1">
                Curated Active SKUs
              </div>
              <p className="text-xs text-[#475569] mt-1">
                Fast-moving, lightweight (&lt; 2.00 kg) maintenance items in stock
              </p>
            </div>
            <div className="bg-white/90 backdrop-blur-md border border-[#DCE4EE] rounded-2xl p-5 shadow-glass">
              <div className="font-mono text-2xl font-bold text-[#047857]">100%</div>
              <div className="font-heading text-xs font-bold uppercase tracking-wider text-[#0F172A] mt-1">
                Genuine Guarantee
              </div>
              <p className="text-xs text-[#475569] mt-1">
                Direct-sourced OEM filters, plugs, pads, fluids &amp; detailing chemistry
              </p>
            </div>
            <div className="bg-white/90 backdrop-blur-md border border-[#DCE4EE] rounded-2xl p-5 shadow-glass">
              <div className="font-mono text-2xl font-bold text-[#0F172A]">1–2 Days</div>
              <div className="font-heading text-xs font-bold uppercase tracking-wider text-[#C2002F] mt-1">
                Island-Wide Dispatch
              </div>
              <p className="text-xs text-[#475569] mt-1">
                Island-wide courier delivery across Sri Lanka — free on orders over Rs. 5,000
              </p>
            </div>
            <div className="bg-white/90 backdrop-blur-md border border-[#DCE4EE] rounded-2xl p-5 shadow-glass">
              <div className="font-mono text-2xl font-bold text-[#0F172A]">4 Makes</div>
              <div className="font-heading text-xs font-bold uppercase tracking-wider text-[#047857] mt-1">
                Sri Lankan Fleet Focus
              </div>
              <p className="text-xs text-[#475569] mt-1">
                Chassis-verified fitment for Toyota, Honda, Nissan &amp; Suzuki
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Story & Sourcing Philosophy */}
            <div className="lg:col-span-8 space-y-8">
              <article className="bg-white/90 backdrop-blur-md border border-[#DCE4EE] rounded-2xl p-6 sm:p-8 shadow-glass space-y-5">
                <h2 className="font-heading text-2xl font-bold text-[#0F172A]">
                  Why We Built {LOGIVIS_BRAND.name}
                </h2>
                <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
                  Sri Lankan drivers face a recurring problem at routine service intervals:
                  inconsistent part authenticity, mismatched chassis fitment, and hours spent
                  visiting multiple spare-part shops for simple wear-and-tear consumables.
                </p>
                <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
                  Instead of operating as an unverified multi-vendor marketplace, we run a focused,
                  lean direct-to-consumer operation serving motorists and workshops island-wide
                  across Sri Lanka. Every SKU on{' '}
                  <strong className="text-[#0F172A]">logivis.com</strong> is physically held in our
                  own stock, verified against OEM part numbers (such as{' '}
                  <span className="font-mono text-xs bg-[#E8EEF5] px-1.5 py-0.5 rounded text-[#0F172A]">
                    DILZKR7B11GS
                  </span>{' '}
                  and{' '}
                  <span className="font-mono text-xs bg-[#E8EEF5] px-1.5 py-0.5 rounded text-[#0F172A]">
                    17220-5R0-008
                  </span>
                  ), and packed safely for rapid 1–2 business day island-wide courier delivery.
                </p>
              </article>

              {/* 6 Active Inventory Pillars */}
              <section className="bg-white/90 backdrop-blur-md border border-[#DCE4EE] rounded-2xl p-6 sm:p-8 shadow-glass">
                <h2 className="font-heading text-2xl font-bold text-[#0F172A] mb-2">
                  Our 6 Active Inventory Pillars
                </h2>
                <p className="text-sm text-[#475569] mb-6">
                  Every product we carry falls into six high-reliability maintenance and car care
                  categories tailored for Sri Lanka&apos;s roads and climate.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {ACTIVE_CATEGORY_PILLARS.map((pillar) => (
                    <Link
                      key={pillar.id}
                      href={`/shop?query=${encodeURIComponent(pillar.searchQuery)}`}
                      className="group rounded-xl border border-[#DCE4EE] bg-[#F4F7FB] hover:bg-white hover:border-[#ff003eeb] p-4 transition-all"
                    >
                      <h3 className="font-heading text-sm font-bold text-[#0F172A] group-hover:text-[#C2002F] transition-colors">
                        {pillar.name}
                      </h3>
                      <p className="text-xs text-[#475569] mt-1">{pillar.shortDesc}</p>
                    </Link>
                  ))}
                </div>
              </section>

              {/* Genuine Brands */}
              <section className="bg-white/90 backdrop-blur-md border border-[#DCE4EE] rounded-2xl p-6 sm:p-8 shadow-glass">
                <h2 className="font-heading text-2xl font-bold text-[#0F172A] mb-2">
                  Verified OEM &amp; Tier-1 Partner Brands
                </h2>
                <p className="text-sm text-[#475569] mb-5">
                  We stock genuine manufacturer components and globally trusted automotive care
                  brands.
                </p>
                <div className="flex flex-wrap gap-2">
                  {GENUINE_PARTNER_BRANDS.map((brand) => (
                    <Link
                      key={brand.id}
                      href={`/shop?query=${encodeURIComponent(brand.query)}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE4EE] bg-[#F4F7FB] hover:border-[#ff003eeb] hover:bg-white px-3 py-1.5 text-xs font-bold text-[#0F172A] hover:text-[#C2002F] transition-colors"
                    >
                      <span>{brand.name}</span>
                      <span className="font-mono text-[10px] font-normal text-[#475569]">
                        ({brand.origin})
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            </div>

            {/* Sidebar Contact & Fitment Concierge */}
            <aside className="lg:col-span-4 space-y-6">
              <div className="glass-panel rounded-2xl p-6 space-y-4">
                <h3 className="font-heading text-lg font-bold text-[#0F172A]">
                  Island-Wide Dispatch &amp; Fitment Desk
                </h3>
                <p className="text-xs text-[#475569] leading-relaxed">
                  Have a chassis number (e.g., <span className="font-mono text-[#0F172A] font-semibold">RU3</span>,{' '}
                  <span className="font-mono text-[#0F172A] font-semibold">GP5</span>,{' '}
                  <span className="font-mono text-[#0F172A] font-semibold">NHP10</span>,{' '}
                  <span className="font-mono text-[#0F172A] font-semibold">MH34S</span>)? Message us directly before
                  you order and we will verify exact compatibility.
                </p>
                <div className="space-y-2.5 text-sm pt-3 border-t border-[#DCE4EE]">
                  <div>
                    <span className="text-xs text-[#475569] block">Phone / WhatsApp</span>
                    <a
                      href={LOGIVIS_BRAND.phoneHref}
                      className="font-mono font-bold text-[#C2002F] hover:text-[#0F172A] transition-colors"
                    >
                      {LOGIVIS_BRAND.phoneDisplay}
                    </a>
                  </div>
                  <div>
                    <span className="text-xs text-[#475569] block">Email</span>
                    <a
                      href={`mailto:${LOGIVIS_BRAND.email}`}
                      className="font-medium text-[#0F172A] hover:text-[#C2002F] hover:underline"
                    >
                      {LOGIVIS_BRAND.email}
                    </a>
                  </div>
                  <div>
                    <span className="text-xs text-[#475569] block">Service Footprint</span>
                    <span className="font-medium text-[#0F172A]">Island-Wide Courier Across Sri Lanka</span>
                  </div>
                </div>
                <div className="flex flex-col gap-2.5 pt-2">
                  <a
                    href={buildWhatsAppFitmentUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center rounded-xl bg-[#047857] hover:bg-[#065F46] text-white font-heading font-bold text-xs uppercase tracking-wider py-3 px-4 transition-colors shadow-xs"
                  >
                    Consult Fitment on WhatsApp
                  </a>
                  <Link
                    href="/shop"
                    className="w-full inline-flex items-center justify-center rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] text-white font-heading font-bold text-xs uppercase tracking-wider py-3 px-4 transition-colors shadow-xs"
                  >
                    Browse Genuine Parts
                  </Link>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </>
  );
}
