'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL } from '@/utils/env';
import { siteSettings as staticSettings } from '@/config/siteSettings';
import { fetchSiteSettings } from '@/services/apiSiteSettings';
import {
  FacebookIcon,
  TwitterIcon,
  YoutubeIcon,
  InstagramIcon,
} from '@/components/UI/Icons/SocialIcons';
import {
  VisaIcon,
  MastercardIcon,
  AmexIcon,
  PayPalIcon,
  DiscoverIcon,
} from '@/components/UI/Icons/FooterPaymentIcons';
import MapPinIcon from '@/components/UI/Icons/MapPin';
import PhoneIcon from '@/components/UI/Icons/Phone';
import EnvelopeIcon from '@/components/UI/Icons/Envelope';

const Footer: React.FC = () => {
  const [siteSettings, setSiteSettings] = useState(staticSettings);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const data = await fetchSiteSettings();
        if (data) {
          const newSettings = { ...staticSettings };
          if (data.company_details && Object.keys(data.company_details).length > 0) {
            newSettings.company = { ...newSettings.company, ...data.company_details };
          }
          if (data.social_links && Object.keys(data.social_links).length > 0) {
            newSettings.socials = { ...newSettings.socials, ...data.social_links };
          }
          if (data.footer_links && Object.keys(data.footer_links).length > 0) {
            const links = data.footer_links as any;
            newSettings.links.company = links.company || newSettings.links.company;
            newSettings.links.support = links.support || newSettings.links.support;
            newSettings.links.services = links.services || newSettings.links.services;
          }
          setSiteSettings(newSettings);
        }
      } catch (_err) {
        // Fallback to static settings silently
      }
    };
    loadSettings();
  }, []);

  return (
    <footer className="bg-white text-gray-600 font-sans border-t border-gray-200">
      {/* Main Footer Links & Blocks */}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-12">
          
          {/* Column 1: About Our Store */}
          <div className="lg:col-span-1 flex flex-col gap-4">
            <h5 className="text-gray-900 font-black text-xs uppercase tracking-wider border-b border-[#e05c0b] pb-2 w-fit">
              About Our Store
            </h5>
            <p className="text-[13px] leading-relaxed text-gray-600 mt-2">
              {siteSettings.company.description}
            </p>
            <div className="flex flex-wrap gap-2 mt-4">
              <a href="#" className="transition-transform hover:scale-105 shrink-0">
                <Image
                  src={`${NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL}/site/app_store.png`}
                  alt="App Store Badge"
                  width={120}
                  height={40}
                  className="h-10 w-auto"
                  style={{ width: 'auto', height: '40px' }}
                />
              </a>
              <a href="#" className="transition-transform hover:scale-105 shrink-0">
                <Image
                  src={`${NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL}/site/google.png`}
                  alt="Google Play Badge"
                  width={135}
                  height={40}
                  className="h-10 w-auto"
                  style={{ width: 'auto', height: '40px' }}
                />
              </a>
            </div>
          </div>

          {/* Column 2: Quick Links */}
          <div className="flex flex-col gap-4">
            <h5 className="text-gray-900 font-black text-xs uppercase tracking-wider border-b border-[#e05c0b] pb-2 w-fit">
              Company
            </h5>
            <ul className="flex flex-col gap-2.5 text-[13px] mt-2 font-medium">
              {siteSettings.links.company.map((link, index) => (
                <li key={index}>
                  <Link href={link.href} className="hover:text-[#e05c0b] transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Support */}
          <div className="flex flex-col gap-4">
            <h5 className="text-gray-900 font-black text-xs uppercase tracking-wider border-b border-[#e05c0b] pb-2 w-fit">
              Support & Help
            </h5>
            <ul className="flex flex-col gap-2.5 text-[13px] mt-2 font-medium">
              {siteSettings.links.support.map((link, index) => (
                <li key={index}>
                  <Link href={link.href} className="hover:text-[#e05c0b] transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Services */}
          <div className="flex flex-col gap-4">
            <h5 className="text-gray-900 font-black text-xs uppercase tracking-wider border-b border-[#e05c0b] pb-2 w-fit">
              Our Services
            </h5>
            <ul className="flex flex-col gap-2.5 text-[13px] mt-2 font-medium">
              {siteSettings.links.services.map((link, index) => (
                <li key={index}>
                  <Link href={link.href} className="hover:text-[#e05c0b] transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 5: Store Information */}
          <div className="flex flex-col gap-4">
            <h5 className="text-gray-900 font-black text-xs uppercase tracking-wider border-b border-[#e05c0b] pb-2 w-fit">
              Store Information
            </h5>
            <div className="flex flex-col gap-3 text-[13px] mt-2 leading-relaxed text-gray-600 font-medium">
              <p className="flex items-start gap-2">
                <span className="text-[#e05c0b] shrink-0 mt-1">
                  <MapPinIcon className="w-4 h-4" />
                </span>
                <span>
                  {siteSettings.company.name}<br />
                  {siteSettings.company.address}
                </span>
              </p>
              <p className="flex items-center gap-2">
                <span className="text-[#e05c0b] shrink-0">
                  <PhoneIcon className="w-4 h-4" />
                </span>
                <a href={`tel:${siteSettings.company.phone.replace(/[^0-9+]/g, '')}`} className="hover:text-[#e05c0b] transition-colors">
                  {siteSettings.company.phone}
                </a>
              </p>
              <p className="flex items-center gap-2">
                <span className="text-[#e05c0b] shrink-0">
                  <EnvelopeIcon className="w-4 h-4" />
                </span>
                <a href={`mailto:${siteSettings.company.email}`} className="hover:text-[#e05c0b] transition-colors">
                  {siteSettings.company.email}
                </a>
              </p>
            </div>
            
            {/* Social Links inside info col */}
            <div className="flex gap-2.5 mt-2">
              <a href={siteSettings.socials.facebook} aria-label="Facebook" target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-full bg-gray-100 text-gray-600 hover:bg-[#e05c0b] hover:text-white flex items-center justify-center transition-colors">
                <FacebookIcon className="w-4 h-4" />
              </a>
              <a href={siteSettings.socials.twitter} aria-label="Twitter" target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-full bg-gray-100 text-gray-600 hover:bg-[#e05c0b] hover:text-white flex items-center justify-center transition-colors">
                <TwitterIcon className="w-4 h-4" />
              </a>
              <a href={siteSettings.socials.youtube} aria-label="YouTube" target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-full bg-gray-100 text-gray-600 hover:bg-[#e05c0b] hover:text-white flex items-center justify-center transition-colors">
                <YoutubeIcon className="w-4 h-4" />
              </a>
              <a href={siteSettings.socials.instagram} aria-label="Instagram" target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-full bg-gray-100 text-gray-600 hover:bg-[#e05c0b] hover:text-white flex items-center justify-center transition-colors">
                <InstagramIcon className="w-4 h-4" />
              </a>
            </div>
          </div>

        </div>
      </div>

      {/* Footer Bottom (Copyright & Payments) */}
      <div className="border-t border-gray-100 bg-gray-50 py-6">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-gray-500 text-xs text-center md:text-left">
              Copyright &copy; {new Date().getFullYear()} <span className="text-gray-900 font-semibold">{siteSettings.company.name}</span>. All rights reserved.
            </p>
            {/* Payment Icons */}
            <div className="flex items-center gap-2 opacity-85 hover:opacity-100 transition-opacity">
              <VisaIcon className="h-6 w-9 rounded shadow-sm" />
              <MastercardIcon className="h-6 w-9 rounded shadow-sm" />
              <AmexIcon className="h-6 w-9 rounded shadow-sm" />
              <PayPalIcon className="h-6 w-9 rounded shadow-sm" />
              <DiscoverIcon className="h-6 w-9 rounded border border-gray-200 shadow-sm" />
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
