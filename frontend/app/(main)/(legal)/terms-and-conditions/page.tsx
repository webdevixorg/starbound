import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import BreadcrumbsComponent from '@/components/Common/Breadcrumbs';
import { LOGIVIS_BRAND } from '@/config/brand';
import {
  NEXT_PUBLIC_COMPANY_GENERAL_EMAIL,
  NEXT_PUBLIC_COMPANY_NAME,
  NEXT_PUBLIC_WEBSITE_NAME,
} from '@/utils/env';

// SEO Metadata
export const metadata: Metadata = {
  title: `Terms & Conditions | ${NEXT_PUBLIC_COMPANY_NAME}`,
  description:
    'Read the Terms & Conditions for Logivis Automotive Sri Lanka — covering online auto parts orders, PayHere & Mintpay payments, island-wide courier delivery, returns, partner garage bookings, and OBD-II diagnostic services.',
  keywords: [
    'terms and conditions',
    'user agreement',
    'logivis automotive',
    'sri lanka auto parts terms',
    'service terms',
  ],
  robots: 'index, follow',
  openGraph: {
    title: 'Terms & Conditions',
    description:
      'Terms & Conditions governing online auto parts orders, payments, delivery, and partner garage services on Logivis Automotive Sri Lanka.',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'Terms & Conditions',
    description:
      'Terms & Conditions governing online auto parts orders, payments, delivery, and partner garage services on Logivis Automotive Sri Lanka.',
  },
};

const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  name: 'Terms & Conditions',
  description:
    'Terms & Conditions governing online auto parts purchases, payments, shipping, returns, and partner garage services on Logivis Automotive.',
  publisher: {
    '@type': 'Organization',
    name: LOGIVIS_BRAND.name,
  },
};

export default function TermsAndConditionsPage() {
  const companyName = NEXT_PUBLIC_COMPANY_NAME || LOGIVIS_BRAND.name;
  const companyEmail = NEXT_PUBLIC_COMPANY_GENERAL_EMAIL || LOGIVIS_BRAND.email;
  const websiteName = NEXT_PUBLIC_WEBSITE_NAME || LOGIVIS_BRAND.name;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      <div className="w-full bg-white min-h-screen">
        {/* Breadcrumbs Section */}
        <div className="w-full bg-white border-b border-gray-200">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <BreadcrumbsComponent />
          </div>
        </div>

        {/* Page Header */}
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 text-left my-2">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-gray-900 mb-4">
            Terms &amp; Conditions
          </h1>
          <p className="text-lg text-gray-600">
            Welcome to {companyName}. These Terms &amp; Conditions govern your
            access to our website, mobile apps, online auto parts store, and
            partner garage service platform in Sri Lanka.
          </p>
        </div>

        {/* Main Content */}
        <div className="w-full">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
              {/* Table of Contents - Sidebar */}
              <div className="lg:col-span-1">
                <div className="sticky top-8 bg-white rounded-lg border border-gray-200 p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Table of Contents
                  </h3>
                  <nav className="space-y-2">
                    {[
                      { href: '#acceptance', label: '1. Acceptance of Terms' },
                      { href: '#orders-payments', label: '2. Products, Pricing & Payments' },
                      { href: '#shipping-returns', label: '3. Delivery, Cancellations & Refunds' },
                      { href: '#garage-diagnostics', label: '4. Partner Garages & Diagnostics' },
                      { href: '#user-accounts', label: '5. User Accounts & Conduct' },
                      { href: '#intellectual-property', label: '6. Intellectual Property' },
                      { href: '#warranty-liability', label: '7. Warranty & Liability' },
                      { href: '#governing-law', label: '8. Termination & Governing Law' },
                      { href: '#contact', label: '9. Contact Us' },
                    ].map((item) => (
                      <a
                        key={item.href}
                        href={item.href}
                        className="block text-sm text-gray-600 hover:text-blue-600 transition-colors"
                      >
                        {item.label}
                      </a>
                    ))}
                  </nav>
                </div>
              </div>

              {/* Main Article */}
              <div className="lg:col-span-3">
                <article className="bg-white rounded-lg border border-gray-200 p-8">
                  <div className="prose prose-lg max-w-none space-y-12">
                    {/* 1. Acceptance */}
                    <section id="acceptance">
                      <h2 className="text-3xl font-bold text-gray-900 mb-4">
                        1. Acceptance of Terms
                      </h2>
                      <p className="text-gray-700 leading-relaxed mb-4">
                        By accessing or using <strong>{websiteName}</strong>{' '}
                        (<code>logivis.com</code>) or our mobile applications,
                        you agree to be bound by these Terms &amp; Conditions,
                        our{' '}
                        <Link href="/privacy-policy" className="text-blue-600 hover:underline">
                          Privacy Policy
                        </Link>
                        ,{' '}
                        <Link href="/shipping-policy" className="text-blue-600 hover:underline">
                          Shipping Policy
                        </Link>
                        , and{' '}
                        <Link href="/return-refund-policy" className="text-blue-600 hover:underline">
                          Return &amp; Refund Policy
                        </Link>
                        . If you do not agree, please discontinue use of our
                        platform.
                      </p>
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-5">
                        <p className="text-blue-900 text-base m-0">
                          <strong>Eligibility:</strong> By placing an order or
                          creating an account, you confirm that you are at least
                          18 years old (or using the platform with parental or
                          guardian consent) and have legal capacity to enter
                          into binding transactions in Sri Lanka.
                        </p>
                      </div>
                    </section>

                    {/* 2. Products, Pricing & Payments */}
                    <section id="orders-payments">
                      <h2 className="text-3xl font-bold text-gray-900 mb-4">
                        2. Products, Pricing &amp; Payments
                      </h2>
                      <p className="text-gray-700 leading-relaxed mb-4">
                        {companyName} engages in the physical and online selling
                        of genuine and OEM vehicle spare parts, lubricants
                        (engine oils, CVT fluids, coolants, and brake fluids),
                        filters, brake pads, spark plugs, roadside tech, wipers,
                        LED bulbs, and car care products, as well as operating
                        auto services and partner garage maintenance support
                        across Sri Lanka.
                      </p>
                      <ul className="space-y-2 text-gray-700 list-disc pl-6">
                        <li>
                          <strong>Currency, Base Pricing &amp; Conversion:</strong>{' '}
                          Our store&apos;s base pricing currency is{' '}
                          <strong>Sri Lankan Rupees (LKR)</strong> (or the base
                          currency configured on the platform). For your
                          convenience, you may switch the display currency
                          (such as USD, EUR, GBP, AUD, CAD, or INR) using the
                          site&apos;s currency switcher, which converts prices
                          using live indicative exchange rates. Final payment
                          settlement is processed via the selected payment
                          gateway in the store&apos;s base currency (or
                          supported settlement currency), and any foreign
                          exchange rate differences or international card fees
                          are determined by your card issuer or bank. Prices
                          are subject to change without prior notice prior to
                          order confirmation.
                        </li>
                        <li>
                          <strong>Stock Availability:</strong> Inventory is
                          reserved when an order is placed. If an item becomes
                          unavailable due to an unforeseen inventory discrepancy,
                          we will notify you promptly and issue a full refund
                          for any amount paid.
                        </li>
                        <li>
                          <strong>Accepted Payment Methods:</strong> Online
                          payments are securely processed via Central Bank of
                          Sri Lanka–approved gateways including{' '}
                          <strong>PayHere</strong> (Visa, Mastercard, Amex,
                          LankaQR, Frimi, Genie, eZ Cash), installment gateways
                          such as <strong>Mintpay</strong> (and{' '}
                          <strong>Koko</strong> where enabled), as well as{' '}
                          <strong>Cash on Delivery (COD)</strong> where
                          eligible.
                        </li>
                        <li>
                          <strong>Payment Security:</strong> We do not store
                          your full credit/debit card details on our servers.
                          All online card and wallet transactions are encrypted
                          and processed directly by the respective payment
                          gateway.
                        </li>
                      </ul>
                    </section>

                    {/* 3. Delivery, Cancellations & Refunds */}
                    <section id="shipping-returns">
                      <h2 className="text-3xl font-bold text-gray-900 mb-4">
                        3. Delivery, Cancellations &amp; Refunds
                      </h2>
                      <p className="text-gray-700 leading-relaxed mb-4">
                        We provide island-wide courier delivery across Sri
                        Lanka, typically within 1–2 business days after order
                        confirmation. Orders above Rs.{' '}
                        {LOGIVIS_BRAND.freeShippingThresholdLkr.toLocaleString()}{' '}
                        qualify for free island-wide courier shipping as
                        detailed in our{' '}
                        <Link href="/shipping-policy" className="text-blue-600 hover:underline">
                          Shipping Policy
                        </Link>
                        .
                      </p>
                      <p className="text-gray-700 leading-relaxed">
                        Orders may be cancelled prior to courier dispatch.
                        Eligible returns, exchanges, and refunds for defective,
                        damaged, or incorrect parts are processed in accordance
                        with our{' '}
                        <Link href="/return-refund-policy" className="text-blue-600 hover:underline">
                          Return &amp; Refund Policy
                        </Link>
                        . Approved online-payment refunds are returned to the
                        original payment method within 5–10 business days
                        depending on your issuing bank or payment provider.
                      </p>
                    </section>

                    {/* 4. Partner Garage Services & Diagnostics */}
                    <section id="garage-diagnostics">
                      <h2 className="text-3xl font-bold text-gray-900 mb-4">
                        4. Partner Garage Services &amp; OBD-II Diagnostics
                      </h2>
                      <ul className="space-y-2 text-gray-700 list-disc pl-6">
                        <li>
                          <strong>Independent Partner Garages:</strong> Vehicle
                          servicing, mechanical repairs, and in-bay maintenance
                          booked through our platform are performed by
                          independent partner garages. Workshop labor charges
                          and garage invoices are managed directly by the
                          respective partner garage.
                        </li>
                        <li>
                          <strong>Service Updates &amp; Media Links:</strong>{' '}
                          Partner garages may share vehicle check-in photos,
                          service status updates, and maintenance video clips
                          with vehicle owners via secure web links sent by SMS
                          or inside the customer dashboard.
                        </li>
                        <li>
                          <strong>OBD-II &amp; Technical Advisories:</strong>{' '}
                          Diagnostic trouble code (DTC) scans and remote
                          technical advisories provided by our team are for
                          informational and troubleshooting guidance only and do
                          not replace a physical mechanical safety inspection by
                          a qualified technician.
                        </li>
                      </ul>
                    </section>

                    {/* 5. User Accounts & Conduct */}
                    <section id="user-accounts">
                      <h2 className="text-3xl font-bold text-gray-900 mb-4">
                        5. User Accounts &amp; Acceptable Use
                      </h2>
                      <p className="text-gray-700 leading-relaxed mb-4">
                        You are responsible for maintaining the confidentiality
                        of your account credentials and for all activity under
                        your account. You agree not to misuse the platform,
                        attempt unauthorized access to other customers&apos; or
                        partner garages&apos; records, submit fraudulent orders,
                        or disrupt platform operations.
                      </p>
                    </section>

                    {/* 6. Intellectual Property */}
                    <section id="intellectual-property">
                      <h2 className="text-3xl font-bold text-gray-900 mb-4">
                        6. Intellectual Property
                      </h2>
                      <p className="text-gray-700 leading-relaxed">
                        All branding, logos, software, product descriptions,
                        maintenance guides, and platform interfaces on{' '}
                        {websiteName} are owned by or licensed to {companyName}{' '}
                        and protected under applicable intellectual property
                        laws. Vehicle manufacturer names and OEM part numbers
                        are used strictly for fitment and compatibility
                        identification.
                      </p>
                    </section>

                    {/* 7. Warranty & Liability */}
                    <section id="warranty-liability">
                      <h2 className="text-3xl font-bold text-gray-900 mb-4">
                        7. Warranty &amp; Limitation of Liability
                      </h2>
                      <p className="text-gray-700 leading-relaxed mb-4">
                        All spare parts sold by {companyName} are guaranteed to
                        be genuine as listed and carry the applicable
                        manufacturer or distributor warranty outlined on our{' '}
                        <Link href="/warranty" className="text-blue-600 hover:underline">
                          Warranty
                        </Link>{' '}
                        page. Customers are responsible for verifying vehicle
                        fitment (make, model, year, and chassis/VIN) and
                        ensuring parts are installed by a qualified technician.
                      </p>
                      <p className="text-gray-700 leading-relaxed">
                        To the maximum extent permitted by Sri Lankan law,{' '}
                        {companyName} shall not be liable for indirect,
                        incidental, or consequential damages arising from
                        improper installation, misuse of products, or courier
                        delays beyond our reasonable control. Our total
                        liability for any order shall not exceed the purchase
                        price paid for that order.
                      </p>
                    </section>

                    {/* 8. Termination & Governing Law */}
                    <section id="governing-law">
                      <h2 className="text-3xl font-bold text-gray-900 mb-4">
                        8. Termination, Updates &amp; Governing Law
                      </h2>
                      <p className="text-gray-700 leading-relaxed mb-4">
                        We may suspend or terminate accounts that violate these
                        Terms or engage in fraudulent activity. We may update
                        these Terms from time to time; continued use of the
                        platform after updates are posted constitutes acceptance
                        of the revised Terms.
                      </p>
                      <p className="text-gray-700 leading-relaxed">
                        These Terms &amp; Conditions are governed by and
                        construed in accordance with the laws of the Democratic
                        Socialist Republic of Sri Lanka, and any disputes shall
                        be subject to the jurisdiction of the courts of Sri
                        Lanka.
                      </p>
                    </section>

                    {/* 9. Contact Us */}
                    <section
                      id="contact"
                      className="bg-gradient-to-r from-blue-50 to-slate-50 rounded-lg p-8 border border-blue-200"
                    >
                      <h2 className="text-3xl font-bold text-gray-900 mb-4">
                        9. Contact Us
                      </h2>
                      <p className="text-gray-700 leading-relaxed mb-6">
                        If you have any questions about these Terms &amp;
                        Conditions, please contact us:
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="bg-white rounded-lg p-5 border border-gray-200 text-center">
                          <h4 className="font-semibold text-gray-900 mb-1">
                            Email
                          </h4>
                          <a
                            href={`mailto:${companyEmail}`}
                            className="text-blue-600 hover:text-blue-800 font-medium text-sm"
                          >
                            {companyEmail}
                          </a>
                        </div>
                        <div className="bg-white rounded-lg p-5 border border-gray-200 text-center">
                          <h4 className="font-semibold text-gray-900 mb-1">
                            Phone / WhatsApp
                          </h4>
                          <a
                            href={LOGIVIS_BRAND.phoneHref}
                            className="text-blue-600 hover:text-blue-800 font-medium text-sm"
                          >
                            {LOGIVIS_BRAND.phoneDisplay}
                          </a>
                        </div>
                        <div className="bg-white rounded-lg p-5 border border-gray-200 text-center">
                          <h4 className="font-semibold text-gray-900 mb-1">
                            Business
                          </h4>
                          <p className="text-gray-700 text-sm m-0">
                            {companyName} ({LOGIVIS_BRAND.serviceArea})
                          </p>
                        </div>
                      </div>
                    </section>
                  </div>
                </article>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
