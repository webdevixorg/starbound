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
    'Kandy auto parts',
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
        addressLocality: 'Kandy',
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

      <div className="w-full bg-[#F8FAFC] min-h-screen text-[#0F172A]">
        {/* Breadcrumbs */}
        <div className="w-full bg-white border-b border-[#E2E8F0]">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <BreadcrumbsComponent />
          </div>
        </div>

        {/* Hero Header */}
        <section className="w-full bg-[#0F172A] text-white border-b border-slate-800">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#1E293B] border border-slate-700 px-3 py-1 text-xs font-semibold text-emerald-400 mb-4">
              <span className="w-2 h-2 rounded-full bg-[#059669]" />
              <span>Kandy, Sri Lanka • Direct-to-Consumer Auto Parts Specialist</span>
            </span>
            <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight mb-4 max-w-3xl">
              Built for Sri Lankan Motorists Who Refuse Counterfeit Parts
            </h1>
            <p className="text-base sm:text-lg text-slate-300 max-w-3xl leading-relaxed">
              {LOGIVIS_BRAND.name} is a lean, Kandy-based specialist online retailer holding{' '}
              <span className="font-mono text-white font-semibold">{LOGIVIS_BRAND.skuCount}</span>{' '}
              curated, courier-friendly (&lt; 2.00 kg) fast-moving maintenance components and
              Tier-1 car care essentials engineered for Toyota, Honda, Nissan, and Suzuki vehicles.
            </p>
          </div>
        </section>

        {/* Main Content */}
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12">
          {/* Authentic Operational Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-sm">
              <div className="font-mono text-2xl font-bold text-[#0F172A]">74</div>
              <div className="font-heading text-xs font-bold uppercase tracking-wider text-[#DC2626] mt-1">
                Curated Active SKUs
              </div>
              <p className="text-xs text-[#475569] mt-1">
                Fast-moving, lightweight (&lt; 2.00 kg) maintenance items in stock
              </p>
            </div>
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-sm">
              <div className="font-mono text-2xl font-bold text-[#059669]">100%</div>
              <div className="font-heading text-xs font-bold uppercase tracking-wider text-[#0F172A] mt-1">
                Genuine Guarantee
              </div>
              <p className="text-xs text-[#475569] mt-1">
                Direct-sourced OEM filters, plugs, pads, fluids &amp; detailing chemistry
              </p>
            </div>
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-sm">
              <div className="font-mono text-2xl font-bold text-[#0F172A]">1–2 Days</div>
              <div className="font-heading text-xs font-bold uppercase tracking-wider text-[#DC2626] mt-1">
                Islandwide Dispatch
              </div>
              <p className="text-xs text-[#475569] mt-1">
                Packed in Kandy with free courier delivery on orders over Rs. 5,000
              </p>
            </div>
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-sm">
              <div className="font-mono text-2xl font-bold text-[#0F172A]">4 Makes</div>
              <div className="font-heading text-xs font-bold uppercase tracking-wider text-[#059669] mt-1">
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
              <article className="bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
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
                  lean direct-to-consumer operation from Kandy. Every SKU on{' '}
                  <strong className="text-[#0F172A]">logivis.com</strong> is physically held in our
                  own stock, verified against OEM part numbers (such as{' '}
                  <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded text-[#0F172A]">
                    DILZKR7B11GS
                  </span>{' '}
                  and{' '}
                  <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded text-[#0F172A]">
                    17220-5R0-008
                  </span>
                  ), and packed safely for rapid 1–2 business day islandwide courier delivery.
                </p>
              </article>

              {/* 6 Active Inventory Pillars */}
              <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 shadow-sm">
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
                      className="group rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-white hover:border-[#0F172A] p-4 transition-all"
                    >
                      <h3 className="font-heading text-sm font-bold text-[#0F172A] group-hover:text-[#DC2626] transition-colors">
                        {pillar.name}
                      </h3>
                      <p className="text-xs text-[#475569] mt-1">{pillar.shortDesc}</p>
                    </Link>
                  ))}
                </div>
              </section>

              {/* Genuine Brands */}
              <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 shadow-sm">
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
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#0F172A] px-3 py-1.5 text-xs font-bold text-[#0F172A] transition-colors"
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
              <div className="bg-[#0F172A] text-white rounded-2xl p-6 shadow-sm space-y-4">
                <h3 className="font-heading text-lg font-bold">Kandy Dispatch &amp; Fitment Desk</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Have a chassis number (e.g., <span className="font-mono text-white">RU3</span>,{' '}
                  <span className="font-mono text-white">GP5</span>,{' '}
                  <span className="font-mono text-white">NHP10</span>,{' '}
                  <span className="font-mono text-white">MH34S</span>)? Message us directly before
                  you order and we will verify exact compatibility.
                </p>
                <div className="space-y-2 text-sm pt-2 border-t border-slate-800">
                  <div>
                    <span className="text-xs text-slate-400 block">Phone / WhatsApp</span>
                    <a
                      href={LOGIVIS_BRAND.phoneHref}
                      className="font-mono font-bold text-white hover:text-[#DC2626] transition-colors"
                    >
                      {LOGIVIS_BRAND.phoneDisplay}
                    </a>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block">Email</span>
                    <a
                      href={`mailto:${LOGIVIS_BRAND.email}`}
                      className="font-medium text-white hover:underline"
                    >
                      {LOGIVIS_BRAND.email}
                    </a>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block">Fulfillment Hub</span>
                    <span className="font-medium text-slate-200">Kandy, Sri Lanka</span>
                  </div>
                </div>
                <div className="flex flex-col gap-2.5 pt-2">
                  <a
                    href={buildWhatsAppFitmentUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center rounded-lg bg-[#059669] hover:bg-emerald-700 text-white font-heading font-bold text-xs uppercase tracking-wider py-3 px-4 transition-colors"
                  >
                    Consult Fitment on WhatsApp
                  </a>
                  <Link
                    href="/shop"
                    className="w-full inline-flex items-center justify-center rounded-lg bg-[#DC2626] hover:bg-red-700 text-white font-heading font-bold text-xs uppercase tracking-wider py-3 px-4 transition-colors"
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
