'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { siteSettings as staticSettings } from '@/config/siteSettings';
import { LOGIVIS_BRAND, buildWhatsAppFitmentUrl } from '@/config/brand';
import { fetchSiteSettings } from '@/services/apiSiteSettings';
import {
  FacebookIcon,
  YoutubeIcon,
  InstagramIcon,
} from '@/components/UI/Icons/SocialIcons';
import {
  VisaIcon,
  MastercardIcon,
  LankaQrIcon,
  PayHereIcon,
  BankTransferIcon,
  CashOnDeliveryIcon,
} from '@/components/UI/Icons/FooterPaymentIcons';
import PhoneIcon from '@/components/UI/Icons/Phone';
import EnvelopeIcon from '@/components/UI/Icons/Envelope';

const Footer: React.FC = () => {
  const [siteSettings, setSiteSettings] = useState(staticSettings);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const data = await fetchSiteSettings();
        if (data) {
          const newSettings = {
            ...staticSettings,
            company: { ...staticSettings.company },
            socials: { ...staticSettings.socials },
            links: { ...staticSettings.links },
          };
          if (data.company_details && Object.keys(data.company_details).length > 0) {
            const apiCompany = data.company_details as Record<string, string | undefined>;
            if (
              apiCompany.name &&
              !apiCompany.name.toLowerCase().includes('starbound') &&
              apiCompany.name.toLowerCase() !== 'company name'
            ) {
              newSettings.company.name = apiCompany.name;
            }
          }
          if (data.social_links && Object.keys(data.social_links).length > 0) {
            const apiSocials = data.social_links as Record<string, string | undefined>;
            if (apiSocials.facebook && !apiSocials.facebook.includes('123456789')) {
              newSettings.socials.facebook = apiSocials.facebook;
            }
            if (apiSocials.youtube && !apiSocials.youtube.includes('companyname')) {
              newSettings.socials.youtube = apiSocials.youtube;
            }
            if (apiSocials.instagram && !apiSocials.instagram.includes('companyname')) {
              newSettings.socials.instagram = apiSocials.instagram;
            }
          }
          setSiteSettings(newSettings);
        }
      } catch (_err) {
        // Fallback to static Logivis settings silently
      }
    };
    loadSettings();
  }, []);

  return (
    <footer className="bg-gradient-to-b from-[#EDF2F8] via-[#E8EEF5] to-[#DFE8F3] text-[#334155] font-sans border-t border-slate-200/90">
      {/* Main Footer Links & Blocks */}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-x-6 gap-y-8 lg:gap-10">
          {/* Column 1: About Our Store */}
          <div className="col-span-2 lg:col-span-1 flex flex-col gap-4">
            <h5 className="font-heading text-[#0B1320] font-bold text-xs uppercase tracking-wider border-b-2 border-[#ff003eeb] pb-2 w-fit">
              About {LOGIVIS_BRAND.name}
            </h5>
            <p className="text-[13px] leading-relaxed text-[#475569] mt-1">
              {siteSettings.company.description}
            </p>
            <div className="mt-2 inline-flex items-center gap-2 rounded-lg bg-white/80 backdrop-blur-md border border-[#DCE3EC] px-3 py-2 text-xs text-[#047857] font-semibold w-fit shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-[#5CAA2E] shrink-0" />
              <span>100% Genuine OEM • Island-Wide Sri Lanka</span>
            </div>

            {/* Mobile App Download Badges (Google Play & iOS App Store) */}
            <div className="mt-2 flex flex-col gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#0B1320]">
                Get the Mobile App
              </span>
              <div className="flex flex-wrap gap-2">
                <a
                  href={LOGIVIS_BRAND.apps.androidUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Get Logivis Automotive on Google Play"
                  className="inline-flex items-center gap-2.5 rounded-lg bg-[#0B1320] hover:bg-[#1E293B] border border-slate-700/80 hover:border-[#C2002F]/60 text-white px-3 py-1.5 transition-all shadow-xs"
                >
                  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M3.61 1.814L13.793 12 3.61 22.186a.996.996 0 0 1-.61-.92V2.734a1 1 0 0 1 .61-.92z"
                    />
                    <path
                      fill="#34A853"
                      d="M17.207 8.586L13.793 12 3.61 1.814a1.02 1.02 0 0 1 1.138-.154l12.459 6.926z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M20.39 10.354c.813.452.813 1.64 0 2.092l-3.183 1.768L13.793 12l3.414-3.414 3.183 1.768z"
                    />
                    <path
                      fill="#EA4335"
                      d="M13.793 12l3.414 3.414-12.459 6.926a1.02 1.02 0 0 1-1.138-.154L13.793 12z"
                    />
                  </svg>
                  <span className="flex flex-col leading-tight text-left">
                    <span className="text-[9px] uppercase tracking-wider text-slate-300 font-medium">
                      Get it on
                    </span>
                    <span className="text-[12.5px] font-bold tracking-tight text-white">
                      Google Play
                    </span>
                  </span>
                </a>

                <a
                  href={LOGIVIS_BRAND.apps.iosUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Download Logivis Automotive on the App Store"
                  className="inline-flex items-center gap-2.5 rounded-lg bg-[#0B1320] hover:bg-[#1E293B] border border-slate-700/80 hover:border-[#C2002F]/60 text-white px-3 py-1.5 transition-all shadow-xs"
                >
                  <svg
                    className="w-5 h-5 shrink-0 fill-current text-white"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.96 6.33c.67-.81 1.12-1.94 1-3.07-.96.04-2.13.64-2.82 1.45-.62.72-1.16 1.87-1.02 2.98 1.08.08 2.17-.55 2.84-1.36z" />
                  </svg>
                  <span className="flex flex-col leading-tight text-left">
                    <span className="text-[9px] tracking-wide text-slate-300 font-medium">
                      Download on the
                    </span>
                    <span className="text-[12.5px] font-bold tracking-tight text-white">
                      App Store
                    </span>
                  </span>
                </a>
              </div>
            </div>
          </div>

          {/* Column 2: Quick Links */}
          <div className="min-w-0 flex flex-col gap-3 sm:gap-4">
            <h5 className="font-heading text-[#0B1320] font-bold text-xs uppercase tracking-wider border-b-2 border-[#ff003eeb] pb-2 w-fit">
              Company
            </h5>
            <ul className="flex flex-col gap-2.5 text-[13px] mt-1 font-medium">
              {siteSettings.links.company.map((link, index) => (
                <li key={index}>
                  <Link href={link.href} className="text-[#475569] hover:text-[#C2002F] transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Support */}
          <div className="min-w-0 flex flex-col gap-3 sm:gap-4">
            <h5 className="font-heading text-[#0B1320] font-bold text-xs uppercase tracking-wider border-b-2 border-[#ff003eeb] pb-2 w-fit">
              Support &amp; Help
            </h5>
            <ul className="flex flex-col gap-2.5 text-[13px] mt-1 font-medium">
              {siteSettings.links.support.map((link, index) => (
                <li key={index}>
                  <Link href={link.href} className="text-[#475569] hover:text-[#C2002F] transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: 6 Active Inventory Pillars */}
          <div className="min-w-0 flex flex-col gap-3 sm:gap-4">
            <h5 className="font-heading text-[#0B1320] font-bold text-xs uppercase tracking-wider border-b-2 border-[#ff003eeb] pb-2 w-fit">
              Shop Categories
            </h5>
            <ul className="flex flex-col gap-2.5 text-[13px] mt-1 font-medium">
              {siteSettings.links.services.map((link, index) => (
                <li key={index}>
                  <Link href={link.href} className="text-[#475569] hover:text-[#C2002F] transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 5: Island-Wide Dispatch & Fitment Support */}
          <div className="min-w-0 flex flex-col gap-3 sm:gap-4">
            <h5 className="font-heading text-[#0B1320] font-bold text-xs uppercase tracking-wider border-b-2 border-[#ff003eeb] pb-2 w-fit">
              Island-Wide Dispatch
            </h5>
            <div className="flex flex-col gap-3 text-[13px] mt-1 leading-relaxed text-[#334155] font-medium">
              <p className="flex items-center gap-2 min-w-0">
                <span className="text-[#ff003eeb] shrink-0">
                  <PhoneIcon className="w-4 h-4" />
                </span>
                <a
                  href={LOGIVIS_BRAND.phoneHref}
                  className="font-mono text-[#0B1320] font-bold hover:text-[#C2002F] transition-colors break-words"
                >
                  {LOGIVIS_BRAND.phoneDisplay}
                </a>
              </p>
              <p className="flex items-center gap-2 min-w-0">
                <span className="text-[#ff003eeb] shrink-0">
                  <EnvelopeIcon className="w-4 h-4" />
                </span>
                <a
                  href={`mailto:${LOGIVIS_BRAND.email}`}
                  className="hover:text-[#C2002F] transition-colors break-all"
                >
                  {LOGIVIS_BRAND.email}
                </a>
              </p>
              <p className="text-xs text-[#475569]">
                Serving vehicle owners &amp; workshops island-wide across Sri Lanka • 1–2 business day courier dispatch.
              </p>
              <a
                href={buildWhatsAppFitmentUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#5CAA2E] hover:bg-[#4B8F24] text-white text-xs font-bold px-3.5 py-2 transition-colors w-fit shadow-xs"
              >
                <span>Consult Fitment on WhatsApp</span>
              </a>
            </div>

            {/* Social Links */}
            <div className="flex flex-wrap gap-2 mt-1">
              <a
                href={siteSettings.socials.facebook}
                aria-label="Logivis Automotive on Facebook"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full bg-white/85 border border-[#DCE3EC] text-[#334155] hover:bg-[#ff003eeb] hover:border-[#ff003eeb] hover:text-white flex items-center justify-center transition-colors shadow-2xs"
              >
                <FacebookIcon className="w-4 h-4" />
              </a>
              <a
                href={siteSettings.socials.instagram}
                aria-label="Logivis Automotive on Instagram"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full bg-white/85 border border-[#DCE3EC] text-[#334155] hover:bg-[#ff003eeb] hover:border-[#ff003eeb] hover:text-white flex items-center justify-center transition-colors shadow-2xs"
              >
                <InstagramIcon className="w-4 h-4" />
              </a>
              <a
                href={siteSettings.socials.youtube}
                aria-label="Logivis Automotive on YouTube"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full bg-white/85 border border-[#DCE3EC] text-[#334155] hover:bg-[#ff003eeb] hover:border-[#ff003eeb] hover:text-white flex items-center justify-center transition-colors shadow-2xs"
              >
                <YoutubeIcon className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Bottom (Copyright & Local Sri Lankan Payment Methods) */}
      <div className="border-t border-slate-200/90 bg-white/60 backdrop-blur-md py-5">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-[#475569] text-xs text-center md:text-left">
              &copy; {new Date().getFullYear()}{' '}
              <span className="text-[#0F172A] font-semibold">{siteSettings.company.name}</span>.
              Island-Wide Courier Delivery Across Sri Lanka. All rights reserved.
            </p>
            {/* Local Sri Lankan Payment Badges */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <VisaIcon className="h-6 w-auto rounded shadow-xs" />
              <MastercardIcon className="h-6 w-auto rounded shadow-xs" />
              <PayHereIcon className="h-6 w-auto rounded shadow-xs" />
              <LankaQrIcon className="h-6 w-auto rounded shadow-xs" />
              <BankTransferIcon className="h-6 w-auto rounded shadow-xs" />
              <CashOnDeliveryIcon className="h-6 w-auto rounded shadow-xs" />
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
