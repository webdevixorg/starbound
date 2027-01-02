import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { LOGIVIS_BRAND } from '@/config/brand';

export const metadata: Metadata = {
  title: `Return & Refund Policy | ${LOGIVIS_BRAND.name}`,
  description: `Clear 7-day return, replacement, and refund policy for genuine automotive parts and car care products ordered from ${LOGIVIS_BRAND.name} across Sri Lanka.`,
};

export default function ReturnRefundPolicyPage() {
  return (
    <div className="min-h-screen bg-[#F4F7FB] py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="bg-white rounded-2xl border border-[#DCE4EE] shadow-xs p-8">
          <span className="inline-flex items-center rounded-full bg-[#FFF0F3] border border-[#FF003E]/30 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#C2002F] mb-3">
            Customer Protection &amp; Payment Compliance
          </span>
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#0F172A] mb-3">
            Return &amp; Refund Policy
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            At <strong>{LOGIVIS_BRAND.name}</strong>, every replacement part and car care product is
            inspected before dispatch. If you receive a defective, damaged, or incorrect item, or need
            to return an eligible unopened part, our straightforward Sri Lanka return and refund
            process protects your purchase.
          </p>
        </div>

        {/* Policy Sections */}
        <div className="bg-white rounded-2xl border border-[#DCE4EE] shadow-xs p-8 space-y-8 text-sm text-[#334155] leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">
              1. 7-Day Return Eligibility
            </h2>
            <p>
              You may request a return or exchange within <strong>7 calendar days</strong> of receiving
              your order, provided the item meets the following conditions:
            </p>
            <ul className="list-disc pl-6 space-y-1.5 text-[#475569]">
              <li>The item is unused, uninstalled, and in its original undamaged manufacturer packaging with all seals, labels, and accessories intact.</li>
              <li>You provide your Order ID / invoice and clear photos of the item (and packaging if damaged in transit).</li>
              <li>For fitment discrepancies, our support team will verify compatibility using your vehicle chassis number / VIN.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">
              2. Non-Returnable Items
            </h2>
            <p>For safety and quality assurance, the following items cannot be returned unless defective or wrongly dispatched by us:</p>
            <ul className="list-disc pl-6 space-y-1.5 text-[#475569]">
              <li>Electrical/electronic sensors, spark plugs, or ignition coils whose factory seals have been broken or installed on a vehicle.</li>
              <li>Opened engine oils, transmission fluids, coolants, brake fluids, or chemical car care bottles.</li>
              <li>Parts damaged due to improper installation, misuse, or unverified third-party modification.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">
              3. Damaged, Defective, or Incorrect Deliveries
            </h2>
            <p>
              If an item arrives damaged in transit, defective, or different from what you ordered,
              notify us within <strong>48 hours of delivery</strong> via WhatsApp ({LOGIVIS_BRAND.phoneDisplay})
              or email ({LOGIVIS_BRAND.email}) with photos. We will arrange a free courier pickup and
              send a replacement or issue a full refund at zero additional delivery cost to you.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">
              4. Refund Methods &amp; Processing Timelines
            </h2>
            <p>
              Once your returned item is received and inspected at our warehouse (typically within{' '}
              <strong>2 business days</strong>), we will notify you of approval and process your refund:
            </p>
            <ul className="list-disc pl-6 space-y-1.5 text-[#475569]">
              <li>
                <strong>PayHere (Visa, Mastercard, Amex, LankaQR, FriMi, Genie, eZ Cash):</strong>{' '}
                Refunds are reversed to the original payment method within <strong>5–10 business days</strong>, subject to your issuing bank&apos;s settlement cycle.
              </li>
              <li>
                <strong>Koko &amp; Mintpay (BNPL Installments):</strong> Refunds are processed directly
                through Koko or Mintpay to cancel remaining installments and refund paid installments
                within <strong>5–10 business days</strong>.
              </li>
              <li>
                <strong>Cash on Delivery (COD):</strong> Approved refunds for COD orders are issued
                via Sri Lankan bank transfer to your nominated local bank account within{' '}
                <strong>3–5 business days</strong>, or as instant store credit if preferred.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">
              5. Order Cancellations
            </h2>
            <p>
              Orders may be cancelled free of charge at any time <strong>before dispatch</strong>.
              Once handed over to our courier partner, cancellations are handled under our standard
              return policy after delivery.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">
              6. How to Start a Return or Refund
            </h2>
            <p>
              Contact our Sri Lanka customer care desk with your Order Number:
            </p>
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="font-semibold text-[#0F172A]">{LOGIVIS_BRAND.name}</p>
                <p className="text-xs text-[#475569]">
                  Email:{' '}
                  <a href={`mailto:${LOGIVIS_BRAND.email}`} className="text-[#C2002F] font-semibold hover:underline">
                    {LOGIVIS_BRAND.email}
                  </a>{' '}
                  | Hotline / WhatsApp:{' '}
                  <a href={LOGIVIS_BRAND.phoneHref} className="text-[#C2002F] font-semibold hover:underline">
                    {LOGIVIS_BRAND.phoneDisplay}
                  </a>
                </p>
              </div>
              <div className="flex gap-2">
                <Link
                  href="/shipping-policy"
                  className="px-4 py-2 rounded-lg bg-white border border-[#DCE4EE] text-xs font-bold text-[#0F172A] hover:bg-slate-50 transition-colors"
                >
                  Shipping Policy
                </Link>
                <Link
                  href="/contact-us"
                  className="px-4 py-2 rounded-lg bg-[#ff003eeb] hover:bg-[#C2002F] text-xs font-bold text-white transition-colors"
                >
                  Contact Support
                </Link>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
