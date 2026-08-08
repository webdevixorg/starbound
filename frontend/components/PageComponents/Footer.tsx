import React from 'react';
import Link from 'next/link';
import { NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL } from '@/utils/env';

const Footer: React.FC = () => {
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
              Logivis Automotive stands at the forefront of automotive excellence, offering a comprehensive range of services including high-quality spare parts, expert repairs, vehicle optimization, EV charging, detailing, and tire care.
            </p>
            <div className="flex flex-wrap gap-2 mt-4">
              <a href="#" className="transition-transform hover:scale-105 shrink-0">
                <img
                  src={`${NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL}/site/app_store.png`}
                  alt="App Store Badge"
                  className="h-10 w-auto"
                />
              </a>
              <a href="#" className="transition-transform hover:scale-105 shrink-0">
                <img
                  src={`${NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL}/site/google.png`}
                  alt="Google Play Badge"
                  className="h-10 w-auto"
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
              <li>
                <Link href="/about-us" className="hover:text-[#e05c0b] transition-colors">About Us</Link>
              </li>
              <li>
                <Link href="/career" className="hover:text-[#e05c0b] transition-colors">Career</Link>
              </li>
              <li>
                <Link href="/posts" className="hover:text-[#e05c0b] transition-colors">News & Blog</Link>
              </li>
              <li>
                <Link href="/forum" className="hover:text-[#e05c0b] transition-colors">Community Forum</Link>
              </li>
              <li>
                <Link href="/feedback" className="hover:text-[#e05c0b] transition-colors">Send Feedback</Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Support */}
          <div className="flex flex-col gap-4">
            <h5 className="text-gray-900 font-black text-xs uppercase tracking-wider border-b border-[#e05c0b] pb-2 w-fit">
              Support & Help
            </h5>
            <ul className="flex flex-col gap-2.5 text-[13px] mt-2 font-medium">
              <li>
                <Link href="/contact-us" className="hover:text-[#e05c0b] transition-colors">Contact Us</Link>
              </li>
              <li>
                <Link href="/help-center" className="hover:text-[#e05c0b] transition-colors">Help Center</Link>
              </li>
              <li>
                <Link href="/warranty" className="hover:text-[#e05c0b] transition-colors">Warranty & Returns</Link>
              </li>
              <li>
                <Link href="/privacy-policy" className="hover:text-[#e05c0b] transition-colors">Privacy Policy</Link>
              </li>
              <li>
                <Link href="/terms-of-use" className="hover:text-[#e05c0b] transition-colors">Terms of Use</Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Services */}
          <div className="flex flex-col gap-4">
            <h5 className="text-gray-900 font-black text-xs uppercase tracking-wider border-b border-[#e05c0b] pb-2 w-fit">
              Our Services
            </h5>
            <ul className="flex flex-col gap-2.5 text-[13px] mt-2 font-medium">
              <li>
                <Link href="/services/vehicle-diagnostics" className="hover:text-[#e05c0b] transition-colors">Vehicle Diagnostics</Link>
              </li>
              <li>
                <Link href="/services/custom-installation" className="hover:text-[#e05c0b] transition-colors">Custom Installation</Link>
              </li>
              <li>
                <Link href="/services/repair-maintenance" className="hover:text-[#e05c0b] transition-colors">Repair & Maintenance</Link>
              </li>
              <li>
                <Link href="/services/software-updates" className="hover:text-[#e05c0b] transition-colors">Software Updates</Link>
              </li>
              <li>
                <Link href="/product-reviews" className="hover:text-[#e05c0b] transition-colors">Product Reviews</Link>
              </li>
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
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </span>
                <span>Logivis Automotive<br />123 Auto Boulevard, Suite A, USA</span>
              </p>
              <p className="flex items-center gap-2">
                <span className="text-[#e05c0b] shrink-0">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.94.725l.548 2.2a1 1 0 01-.321.988l-1.305.98a10.582 10.582 0 004.872 4.872l.98-1.305a1 1 0 01.988-.321l2.2.548a1 1 0 01.725.94V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                  </svg>
                </span>
                <a href="tel:+15550192834" className="hover:text-[#e05c0b] transition-colors">+1 (555) 019-2834</a>
              </p>
              <p className="flex items-center gap-2">
                <span className="text-[#e05c0b] shrink-0">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </span>
                <a href="mailto:support@logivis.com" className="hover:text-[#e05c0b] transition-colors">support@logivis.com</a>
              </p>
            </div>
            
            {/* Social Links inside info col */}
            <div className="flex gap-2.5 mt-2">
              <a href="https://web.facebook.com/profile.php?id=61555333419355" target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-full bg-gray-100 text-gray-600 hover:bg-[#e05c0b] hover:text-white flex items-center justify-center transition-colors">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.84 3.44 8.87 8 9.8V15H8v-3h2V9.5C10 7.57 11.57 6 13.5 6H16v3h-2c-.55 0-1 .45-1 1v2h3v3h-3v6.95c4.56-.93 8-4.96 8-9.75z"/>
                </svg>
              </a>
              <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-full bg-gray-100 text-gray-600 hover:bg-[#e05c0b] hover:text-white flex items-center justify-center transition-colors">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M23.953 4.57a10 10 0 01-2.825.775 4.958 4.958 0 002.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 00-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 00-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 01-2.228-.616v.06a4.923 4.923 0 003.946 4.827 4.996 4.996 0 01-2.212.085 4.936 4.936 0 004.604 3.417 9.867 9.867 0 01-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 007.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.935 9.935 0 0024 4.59z"/>
                </svg>
              </a>
              <a href="https://www.youtube.com/@LogivisAutomotive" target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-full bg-gray-100 text-gray-600 hover:bg-[#e05c0b] hover:text-white flex items-center justify-center transition-colors">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M23.498 6.163a3.003 3.003 0 00-2.11-2.11C19.518 3.545 12 3.545 12 3.545s-7.518 0-9.388.508a3.003 3.003 0 00-2.11 2.11c-.51 1.871-.51 5.776-.51 5.776s0 3.905.51 5.776a3.003 3.003 0 002.11 2.11c1.87.508 9.388.508 9.388.508s7.518 0 9.388-.508a3.003 3.003 0 002.11-2.11c.51-1.871.51-5.776.51-5.776s0-3.905-.51-5.776zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
                </svg>
              </a>
              <a href="https://www.instagram.com/logivis_automotive" target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-full bg-gray-100 text-gray-600 hover:bg-[#e05c0b] hover:text-white flex items-center justify-center transition-colors">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.051C.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/>
                </svg>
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
              Copyright &copy; {new Date().getFullYear()} <span className="text-gray-900 font-semibold">Logivis Automotive</span>. All rights reserved.
            </p>
            {/* Payment Icons */}
            <div className="flex items-center gap-2 opacity-85 hover:opacity-100 transition-opacity">
              {/* Visa */}
              <svg className="h-6 w-9 rounded shadow-sm" viewBox="0 0 36 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect width="36" height="24" rx="3" fill="#0F1B58"/>
                <path d="M12.5 15.5L13.8 8.5H16.2L14.9 15.5H12.5ZM21.3 8.6C20.6 8.5 19.6 8.5 18.9 8.5C16.9 8.5 15.5 9.5 15.5 10.9C15.5 12 16.5 12.6 17.3 13C18.1 13.4 18.4 13.6 18.4 14C18.4 14.6 17.7 14.8 17.1 14.8C16.1 14.8 15.6 14.5 15.1 14.3L14.6 16.2C15.2 16.5 16.2 16.7 17.2 16.7C19.3 16.7 20.7 15.7 20.7 14.2C20.7 12.9 19.9 12.2 18.7 11.6C17.9 11.2 17.5 11 17.5 10.6C17.5 10.2 18 9.8 19 9.8C19.8 9.8 20.4 10 20.8 10.2L21.3 8.6ZM28.5 8.5H26.6C26 8.5 25.5 8.8 25.3 9.3L21.7 15.5H24.2L24.7 14.1H27.7L28 15.5H30.2L28.5 8.5ZM25.4 12.2L26.6 9.8L27.3 12.2H25.4ZM11.1 8.5H8.7L6.4 13.9L5.8 10.7C5.6 9.7 4.9 8.8 3.9 8.5V8.3H7.7L8.5 12.1L10.5 8.5H11.1Z" fill="white"/>
              </svg>

              {/* Mastercard */}
              <svg className="h-6 w-9 rounded shadow-sm" viewBox="0 0 36 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect width="36" height="24" rx="3" fill="#1F1F1F"/>
                <circle cx="15.5" cy="12" r="6" fill="#EB001B"/>
                <circle cx="20.5" cy="12" r="6" fill="#F79E1B" fillOpacity="0.8"/>
              </svg>

              {/* Amex */}
              <svg className="h-6 w-9 rounded shadow-sm" viewBox="0 0 36 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect width="36" height="24" rx="3" fill="#0170B2"/>
                <text x="18" y="15" fill="white" fontFamily="sans-serif" fontSize="7" fontWeight="900" textAnchor="middle" letterSpacing="0.5">AMEX</text>
              </svg>

              {/* PayPal */}
              <svg className="h-6 w-9 rounded shadow-sm" viewBox="0 0 36 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect width="36" height="24" rx="3" fill="#003087"/>
                <path d="M12.5 16.5H15.2C15.8 16.5 16.3 16.1 16.4 15.5L17.7 7.5C17.8 6.9 17.4 6.5 16.8 6.5H14.1C13.5 6.5 13 6.9 12.9 7.5L11.6 15.5C11.5 16.1 11.9 16.5 12.5 16.5Z" fill="#0079C1"/>
                <path d="M14.5 14.5H17.2C17.8 14.5 18.3 14.1 18.4 13.5L19.7 5.5C19.8 4.9 19.4 4.5 18.8 4.5H16.1C15.5 4.5 15 4.9 14.9 5.5L13.6 13.5C13.5 14.1 13.9 14.5 14.5 14.5Z" fill="#00457C" fillOpacity="0.6"/>
              </svg>

              {/* Discover */}
              <svg className="h-6 w-9 rounded border border-gray-200 shadow-sm" viewBox="0 0 36 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect width="36" height="24" rx="3" fill="#E8ECEF"/>
                <text x="18" y="14" fill="#111111" fontFamily="sans-serif" fontSize="5" fontWeight="900" textAnchor="middle" letterSpacing="0.2">DISCOVER</text>
                <circle cx="21" cy="11.5" r="2" fill="#FF6000"/>
              </svg>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
