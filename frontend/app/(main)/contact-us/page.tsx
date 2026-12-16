import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import BreadcrumbsComponent from '@/components/Common/Breadcrumbs';
import ContactForm from '@/components/Forms/ContactForm';
import {
  NEXT_PUBLIC_COMPANY_ADDRESS,
  NEXT_PUBLIC_COMPANY_GENERAL_EMAIL,
  NEXT_PUBLIC_COMPANY_PHONE,
  NEXT_PUBLIC_COMPANY_SUPPORT_EMAIL,
} from '@/utils/env';
import { LOGIVIS_BRAND } from '@/config/brand';

export const metadata: Metadata = {
  title: 'Contact Us | Logivis Automotive',
  description:
    'Contact Logivis Automotive in Kandy, Sri Lanka for genuine OEM auto parts, chassis fitment verification, order support, and island-wide delivery.',
  keywords: [
    'contact logivis automotive',
    'auto parts kandy',
    'sri lanka car parts support',
    'oem fitment whatsapp',
    'customer service',
  ],
  robots: 'index, follow',
  openGraph: {
    title: 'Contact Us | Logivis Automotive',
    description:
      'Reach Logivis Automotive by form, phone, or WhatsApp for OEM parts fitment and order support.',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'Contact Us | Logivis Automotive',
    description:
      'Reach Logivis Automotive by form, phone, or WhatsApp for OEM parts fitment and order support.',
  },
};

const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'ContactPage',
  name: 'Contact Us — Logivis Automotive',
  description:
    'Contact page for Logivis Automotive genuine spare parts, chassis fitment support, and customer service in Sri Lanka',
  publisher: {
    '@type': 'Organization',
    name: 'Logivis Automotive',
    telephone: LOGIVIS_BRAND.phoneDisplay,
    email: 'info@logivis.com',
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Willium Gopallawa Road',
      addressLocality: 'Kandy',
      addressCountry: 'LK',
    },
  },
};

export default function ContactPage() {
  const companyEmail = NEXT_PUBLIC_COMPANY_GENERAL_EMAIL || 'info@logivis.com';
  const supportEmail = NEXT_PUBLIC_COMPANY_SUPPORT_EMAIL || companyEmail;
  const companyPhone = NEXT_PUBLIC_COMPANY_PHONE || LOGIVIS_BRAND.phoneDisplay || '077 3700 121';
  const companyAddress =
    NEXT_PUBLIC_COMPANY_ADDRESS && NEXT_PUBLIC_COMPANY_ADDRESS !== 'Island-Wide Delivery, Sri Lanka'
      ? NEXT_PUBLIC_COMPANY_ADDRESS
      : 'Willium Gopallawa Road, Kandy, Sri Lanka';

  const whatsappDigits = LOGIVIS_BRAND.whatsappNumber || '94773700121';
  const whatsappHref = `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
    'Hello Logivis Automotive, I need assistance with auto parts / fitment.'
  )}`;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      <div className="w-full bg-[#F8FAFC] min-h-screen text-[#0F172A]">
        {/* Breadcrumbs */}
        <div className="w-full bg-white border-b border-[#DCE3EC]">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <BreadcrumbsComponent />
          </div>
        </div>

        {/* Page Header */}
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-4 text-left">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#C2002F] bg-[#FFF0F3] border border-[#FF003E]/25 px-3 py-1 rounded-full mb-3">
            <span className="w-1.5 h-1.5 rounded-full bg-[#ff003eeb]" />
            Kandy Headquarters • Island-Wide Sri Lanka Dispatch
          </span>
          <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-bold text-[#0B1320] mb-3 tracking-tight">
            Contact Us
          </h1>
          <p className="text-base sm:text-lg text-[#475569] max-w-3xl">
            Need chassis fitment verification, bulk workshop pricing, or order assistance? Send us a message below or connect directly with our Sri Lanka parts team on WhatsApp.
          </p>
        </div>

        {/* Main Content */}
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 items-start">
            {/* Left Sidebar */}
            <div className="lg:col-span-1">
              <div className="lg:sticky lg:top-24 space-y-5">
                {/* Instant WhatsApp Fitment Card */}
                <div className="rounded-2xl bg-gradient-to-br from-[#EFF8E9] to-white border border-[#5CAA2E]/35 p-5 shadow-xs space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#5CAA2E] animate-pulse" />
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#2E6B12]">
                      Fastest Response
                    </span>
                  </div>
                  <h3 className="font-heading text-base font-bold text-[#0B1320]">
                    WhatsApp Parts Concierge
                  </h3>
                  <p className="text-xs text-[#475569] leading-relaxed">
                    Send your vehicle chassis code or part photo for quick OEM fitment confirmation.
                  </p>
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#5CAA2E] hover:bg-[#4B8F24] text-white font-heading font-bold text-xs uppercase tracking-wider py-2.5 px-4 transition-colors shadow-xs"
                  >
                    <span>Chat on WhatsApp</span>
                  </a>
                </div>

                {/* Contact Info Card */}
                <div className="bg-white rounded-2xl border border-[#DCE3EC] p-6 shadow-xs">
                  <h3 className="font-heading text-base font-bold text-[#0B1320] mb-4">
                    Contact Information
                  </h3>
                  <div className="space-y-4">
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-lg bg-[#FFF0F3] text-[#C2002F] flex items-center justify-center shrink-0 mt-0.5">
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
                          <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
                        </svg>
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">Email</h4>
                        <a
                          href={`mailto:${companyEmail}`}
                          className="text-sm font-semibold text-[#C2002F] hover:underline break-all"
                        >
                          {companyEmail}
                        </a>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-lg bg-[#EFF8E9] text-[#2E6B12] flex items-center justify-center shrink-0 mt-0.5">
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M2 3a1 1 0 011-1h2.153a1 1 0 01.986.836l.74 4.435a1 1 0 01-.54 1.06l-1.548.773a11.037 11.037 0 006.105 6.105l.774-1.548a1 1 0 011.059-.54l4.435.74a1 1 0 01.836.986V17a1 1 0 01-1 1h-2C7.82 18 2 12.18 2 5V3z" />
                        </svg>
                      </div>
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">Phone</h4>
                        <a
                          href={`tel:${companyPhone.replace(/\s+/g, '')}`}
                          className="font-mono text-sm font-semibold text-[#0B1320] hover:text-[#C2002F]"
                        >
                          {companyPhone}
                        </a>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-lg bg-[#F4F7FB] text-[#0B1320] flex items-center justify-center shrink-0 mt-0.5">
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                          <path
                            fillRule="evenodd"
                            d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z"
                            clipRule="evenodd"
                          />
                        </svg>
                      </div>
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">Address</h4>
                        <p className="text-sm text-[#334155]">{companyAddress}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Support Hours Card */}
                <div className="bg-gradient-to-br from-[#FFF0F3]/80 to-white rounded-2xl border border-[#FF003E]/20 p-6 shadow-xs">
                  <h3 className="font-heading text-base font-bold text-[#0B1320] mb-4">
                    Support Hours (IST)
                  </h3>
                  <div className="space-y-2.5 text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="text-[#475569]">Monday – Friday</span>
                      <span className="text-[#0B1320] font-semibold">9:00 AM – 6:00 PM</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#475569]">Saturday</span>
                      <span className="text-[#0B1320] font-semibold">10:00 AM – 4:00 PM</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#475569]">Sunday</span>
                      <span className="text-[#C2002F] font-semibold">Closed</span>
                    </div>
                  </div>
                </div>

                {/* Quick Links Card */}
                <div className="bg-white rounded-2xl border border-[#DCE3EC] p-6 shadow-xs">
                  <h3 className="font-heading text-base font-bold text-[#0B1320] mb-3">
                    Quick Links
                  </h3>
                  <nav className="space-y-2">
                    <a
                      href="#contact-form"
                      className="block text-sm text-[#475569] hover:text-[#C2002F] font-medium transition-colors"
                    >
                      Contact Form
                    </a>
                    <a
                      href="#support-hours"
                      className="block text-sm text-[#475569] hover:text-[#C2002F] font-medium transition-colors"
                    >
                      Other Ways to Reach Us
                    </a>
                    <a
                      href="#faq"
                      className="block text-sm text-[#475569] hover:text-[#C2002F] font-medium transition-colors"
                    >
                      FAQ
                    </a>
                    <Link
                      href="/profile/contact-support/new"
                      className="block text-sm text-[#475569] hover:text-[#C2002F] font-medium transition-colors"
                    >
                      Submit Support Ticket
                    </Link>
                    <Link
                      href="/help-center"
                      className="block text-sm text-[#475569] hover:text-[#C2002F] font-medium transition-colors"
                    >
                      Help Center
                    </Link>
                  </nav>
                </div>
              </div>
            </div>

            {/* Main Content */}
            <div className="lg:col-span-3">
              <article className="bg-white rounded-2xl border border-[#DCE3EC] p-6 sm:p-8 shadow-xs">
                <ContactForm
                  companyEmail={companyEmail}
                  supportEmail={supportEmail}
                  companyPhone={companyPhone}
                  whatsappHref={whatsappHref}
                />
              </article>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
