import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { LOGIVIS_BRAND } from '@/config/brand';

export const metadata: Metadata = {
  title: `Shipping & Delivery Policy | ${LOGIVIS_BRAND.name}`,
  description: `Island-wide Sri Lanka courier delivery timelines, shipping rates, free shipping threshold, and Cash on Delivery (COD) policy for ${LOGIVIS_BRAND.name}.`,
};

export default function ShippingPolicyPage() {
  return (
    <div className="min-h-screen bg-[#F4F7FB] py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="bg-white rounded-2xl border border-[#DCE4EE] shadow-xs p-8">
          <span className="inline-flex items-center rounded-full bg-[#FFF0F3] border border-[#FF003E]/30 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#C2002F] mb-3">
            Island-Wide Sri Lanka Delivery
          </span>
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#0F172A] mb-3">
            Shipping &amp; Delivery Policy
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            <strong>{LOGIVIS_BRAND.name}</strong> delivers genuine, courier-friendly automotive parts
            and car care products across all 25 districts of Sri Lanka through trusted domestic courier
            partners.
          </p>
        </div>

        {/* Policy Details */}
        <div className="bg-white rounded-2xl border border-[#DCE4EE] shadow-xs p-8 space-y-8 text-sm text-[#334155] leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">
              1. Order Processing &amp; Dispatch
            </h2>
            <p>
              Orders placed and confirmed before <strong>2:00 PM (SLST), Monday to Saturday</strong>{' '}
              (excluding mercantile and Poya holidays) are packed and handed over to our courier partner
              the same business day. Orders placed after 2:00 PM or on Sundays/holidays are dispatched
              on the next business day.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">
              2. Estimated Delivery Timelines
            </h2>
            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#F8FAFC] text-[#0F172A] font-heading">
                  <tr>
                    <th className="p-3.5 border-b border-[#E2E8F0]">Delivery Zone</th>
                    <th className="p-3.5 border-b border-[#E2E8F0]">Estimated Time</th>
                    <th className="p-3.5 border-b border-[#E2E8F0]">Standard Fee</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-[#475569]">
                  <tr>
                    <td className="p-3.5 font-medium text-[#0F172A]">Colombo &amp; Greater Colombo</td>
                    <td className="p-3.5">1 Business Day</td>
                    <td className="p-3.5">Free over Rs. {LOGIVIS_BRAND.freeShippingThresholdLkr.toLocaleString()} (Standard rates shown at checkout)</td>
                  </tr>
                  <tr>
                    <td className="p-3.5 font-medium text-[#0F172A]">Western Province &amp; Major Cities</td>
                    <td className="p-3.5">1–2 Business Days</td>
                    <td className="p-3.5">Free over Rs. {LOGIVIS_BRAND.freeShippingThresholdLkr.toLocaleString()}</td>
                  </tr>
                  <tr>
                    <td className="p-3.5 font-medium text-[#0F172A]">Outstation &amp; Remote Areas</td>
                    <td className="p-3.5">2–3 Business Days</td>
                    <td className="p-3.5">Free over Rs. {LOGIVIS_BRAND.freeShippingThresholdLkr.toLocaleString()}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">
              3. Free Standard Shipping
            </h2>
            <p>
              Orders totaling <strong>Rs. {LOGIVIS_BRAND.freeShippingThresholdLkr.toLocaleString()} or more</strong>{' '}
              qualify for complimentary standard island-wide courier delivery across Sri Lanka. Exact
              shipping charges for smaller orders or express delivery are calculated transparently at
              checkout before payment.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">
              4. Cash on Delivery (COD) Guidelines
            </h2>
            <ul className="list-disc pl-6 space-y-1.5 text-[#475569]">
              <li>Cash on Delivery is available island-wide across Sri Lanka.</li>
              <li>Please ensure your mobile number is reachable so our courier rider can coordinate delivery.</li>
              <li>Inspect the outer seal before accepting your parcel; if visibly damaged or tampered with, contact our hotline immediately.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">
              5. Order Tracking &amp; Support
            </h2>
            <p>
              Once your parcel is dispatched, you will receive a tracking reference via email, SMS, or
              WhatsApp, and can follow live status updates inside your{' '}
              <Link href="/profile/orders" className="text-[#C2002F] font-semibold hover:underline">
                My Orders
              </Link>{' '}
              dashboard.
            </p>
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="font-semibold text-[#0F172A]">Need delivery assistance?</p>
                <p className="text-xs text-[#475569]">
                  Call / WhatsApp{' '}
                  <a href={LOGIVIS_BRAND.phoneHref} className="text-[#C2002F] font-semibold hover:underline">
                    {LOGIVIS_BRAND.phoneDisplay}
                  </a>{' '}
                  or email{' '}
                  <a href={`mailto:${LOGIVIS_BRAND.email}`} className="text-[#C2002F] font-semibold hover:underline">
                    {LOGIVIS_BRAND.email}
                  </a>
                </p>
              </div>
              <div className="flex gap-2">
                <Link
                  href="/return-refund-policy"
                  className="px-4 py-2 rounded-lg bg-white border border-[#DCE4EE] text-xs font-bold text-[#0F172A] hover:bg-slate-50 transition-colors"
                >
                  Return &amp; Refund Policy
                </Link>
                <Link
                  href="/shop"
                  className="px-4 py-2 rounded-lg bg-[#ff003eeb] hover:bg-[#C2002F] text-xs font-bold text-white transition-colors"
                >
                  Browse Parts
                </Link>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
