'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import NextImage from 'next/image';
import { usePathname } from 'next/navigation';
import UserIcon from '@/components/UI/Icons/User';
import HeartIcon from '@/components/UI/Icons/Heart';
import CartIcon from '@/components/UI/Icons/Cart';
import MenuIcon from '@/components/UI/Icons/Menu';
import Navigation from '@/components/Navigation/Navigation';
import { useAuth } from '@/context/AuthContext';
import ErrorBoundary from '@/components/UI/ErrorBoundary';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { useSelectedVehicle } from '@/context/VehicleContext';
import { headerMenuItems } from '@/lists/headerMenuItems';
import { fetchSiteSettings } from '@/services/apiSiteSettings';
import SideBarMobile from '@/components/PageComponents/SideBarMobile';
import SidebarCart from '@/components/PageComponents/Sidebar/CartSidebar';
import SidebarWishlist from '@/components/PageComponents/WishlistSidebar';
import PartFinderModal from '@/components/Modals/PartFinderModal';
import SearchBar from './SearchBar';
import TopBar from './TopBar';
import CategoryButton from './CategoryButton';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import { LOGIVIS_BRAND } from '@/config/brand';
import { NEXT_PUBLIC_COMPANY_NAME } from '@/utils/env';

// Define HeaderMenuItem type for Logivis Automotive
interface HeaderMenuItemBase {
  label: string;
  href: string;
  direct?: boolean;
}

interface HeaderMenuItemWithSubItems extends HeaderMenuItemBase {
  subItems?: Array<{ label: string; href: string }>;
  megaMenu?: undefined;
  items?: undefined;
}

interface HeaderMenuItemWithMegaMenu extends HeaderMenuItemBase {
  megaMenu: boolean;
  items: Array<{
    title: string;
    href: string;
    items: Array<{ label: string; href: string }>;
  }>;
  subItems?: undefined;
}

type HeaderMenuItem = HeaderMenuItemWithSubItems | HeaderMenuItemWithMegaMenu;


interface HeaderProps {
  layout?: 'default' | 'dashboard' | 'full-width';
  className?: string;
}

const Header: React.FC<HeaderProps> = ({
  layout = 'default',
  className = '',
}) => {
  const pathname = usePathname();
  const { state: cartState } = useCart();
  const { isAuthenticated, role } = useAuth();
  const { wishlistCount } = useWishlist();
  const { selectedVehicle, clearSelectedVehicle } = useSelectedVehicle();
  const { convertPrice } = useSiteSettings();

  // State management
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [isPartFinderOpen, setIsPartFinderOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [menuItems, setMenuItems] = useState<HeaderMenuItem[]>([]);
  const [logoUrl, setLogoUrl] = useState<string>('/logo.png');

  // Memoized values
  const cartItemCount = useMemo(
    () =>
      cartState.items
        ? cartState.items.reduce(
            (total: number, item: { quantity: number }) =>
              total + (item.quantity || 0),
            0
          )
        : 0,
    [cartState.items]
  );

  const cartTotalAmount = useMemo(
    () =>
      cartState.items
        ? cartState.items.reduce(
            (total: number, item: { price: number; quantity: number }) =>
              total + (item.price * item.quantity || 0),
            0
          )
        : 0,
    [cartState.items]
  );

  // Event handlers
  const toggleDrawer = useCallback(() => {
    setIsDrawerOpen((prev) => !prev);
    document.body.style.overflow = !isDrawerOpen ? 'hidden' : 'auto';
  }, [isDrawerOpen]);

  const toggleCart = useCallback(() => {
    setIsCartOpen((prev) => !prev);
  }, []);

  const toggleWishlist = useCallback(() => {
    setIsWishlistOpen((prev) => !prev);
  }, []);

  const openPartFinder = useCallback(() => {
    setIsDrawerOpen(false);
    document.body.style.overflow = 'auto';
    setIsPartFinderOpen(true);
  }, []);

  const closePartFinder = useCallback(() => {
    setIsPartFinderOpen(false);
  }, []);





  // Effects
  useEffect(() => {
    const fetchMenuItems = async () => {
      try {
        const data = await fetchSiteSettings();
        if (data.main_menu && Array.isArray(data.main_menu) && data.main_menu.length > 0) {
          setMenuItems(data.main_menu);
        }
        // Load dynamic logo
        if (data.company_details?.logo_url) {
          setLogoUrl(data.company_details.logo_url);
        }
        if (data.main_menu && Array.isArray(data.main_menu) && data.main_menu.length > 0) {
          return;
        }
      } catch (error) {
        console.error('Failed to load menu items from API:', error);
      }
      
      // Fallback
      try {
        const items = await headerMenuItems();
        setMenuItems(items);
      } catch (error) {
        console.error('Failed to load static menu items:', error);
      }
    };
    fetchMenuItems();
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleEscKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsDrawerOpen(false);
        document.body.style.overflow = 'auto';
      }
    };

    document.addEventListener('keydown', handleEscKey);
    return () => document.removeEventListener('keydown', handleEscKey);
  }, []);

  // Close mobile menu and modals when route changes
  useEffect(() => {
    setIsDrawerOpen(false);
    setIsPartFinderOpen(false);
    document.body.style.overflow = 'auto';
  }, [pathname]);

  const headerClasses = `
    relative z-[99] bg-white/95 backdrop-blur-md shadow-sm w-full transition-all duration-300
    ${isScrolled ? 'shadow-md bg-white/98' : 'shadow-sm'}
    ${className}
  `.trim();

  const containerClasses =
    layout === 'full-width'
      ? 'w-full px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16'
      : 'container mx-auto px-4 sm:px-6 lg:px-8';

  return (
    <>
      <header className={headerClasses}>
        {/* Top Bar - Hidden on mobile */}
        <div className="hidden md:block border-b border-slate-200">
          <TopBar />
        </div>

        {/* Main Header */}
        <div className="relative bg-white/95 backdrop-blur-md">
          <div className={`${containerClasses} py-3 lg:py-4`}>
            <div className="flex justify-between items-center h-16 lg:h-20">
              {/* Logo Section */}
              <div className="flex items-center flex-shrink-0">
                <Link href="/" className="flex items-center group">
                  <div className="relative">
                    <NextImage
                      src={logoUrl}
                      alt={
                        NEXT_PUBLIC_COMPANY_NAME && !NEXT_PUBLIC_COMPANY_NAME.toLowerCase().includes('starbound')
                          ? NEXT_PUBLIC_COMPANY_NAME
                          : LOGIVIS_BRAND.name
                      }
                      width={220}
                      height={145}
                      className="h-12 sm:h-14 lg:h-[68px] w-auto object-contain transition-transform duration-200 group-hover:scale-[1.02]"
                      priority
                      key={logoUrl}
                    />
                  </div>
                </Link>
              </div>

              {/* Search Bar - Desktop */}
              <div className="flex-1 hidden lg:flex justify-center mx-8 max-w-2xl">
                  <SearchBar />
              </div>

              {/* Right Section */}
              <div className="flex items-center space-x-1">
                
                {/* Verified Kandy Contact Line */}
                <a
                  href={LOGIVIS_BRAND.phoneHref}
                  className="hidden xl:flex flex-col text-left mr-3 group"
                  title="Call or WhatsApp Logivis Automotive Kandy"
                >
                  <span className="text-[11px] font-medium text-[#475569] leading-tight">
                    Fitment Hotline (Kandy)
                  </span>
                  <span className="text-sm font-mono font-bold text-[#DC2626] group-hover:text-[#0F172A] leading-tight transition-colors">
                    {LOGIVIS_BRAND.phoneDisplay}
                  </span>
                </a>

                {/* User Menu - Desktop */}
                <div className="hidden md:flex items-center">
                  {isAuthenticated ? (
                    <Link
                      href={role === 'admin' || role === 'staff' ? '/admin' : '/profile/dashboard'}
                      className="p-1.5 relative group hover:bg-slate-100 rounded-full transition-colors flex items-center"
                      title={role === 'admin' || role === 'staff' ? 'Admin Dashboard' : 'Profile Dashboard'}
                    >
                      <div className="relative p-1">
                        <UserIcon className="w-6 h-6 text-[#0F172A] group-hover:text-[#DC2626] transition-colors" />
                      </div>
                    </Link>
                  ) : (
                    <Link
                      href="/signin"
                      className="p-1.5 relative group hover:bg-slate-100 rounded-full transition-colors flex items-center"
                      title="Sign In"
                    >
                      <div className="relative p-1">
                        <UserIcon className="w-6 h-6 text-[#0F172A] group-hover:text-[#DC2626] transition-colors" />
                      </div>
                    </Link>
                  )}
                </div>

                {/* Wishlist Button */}
                <button
                  onClick={toggleWishlist}
                  className="p-1.5 relative group hover:bg-slate-100 rounded-full transition-colors"
                  aria-label={`Wishlist (${wishlistCount} items)`}
                >
                  <div className="relative p-1">
                    <HeartIcon className="w-6 h-6 text-[#0F172A] group-hover:text-[#DC2626] transition-colors" />
                    <span className="absolute -top-1 -right-1 bg-[#DC2626] text-white rounded-full w-5 h-5 flex items-center justify-center text-xs font-semibold">
                      {wishlistCount > 99 ? '99+' : wishlistCount}
                    </span>
                  </div>
                </button>

                {/* Cart Button */}
                <button
                  onClick={toggleCart}
                  className="flex items-center space-x-2 p-1.5 hover:bg-slate-100 rounded-full md:rounded-lg transition-colors group"
                  aria-label={`Shopping cart (${cartItemCount} items)`}
                >
                  <div className="relative p-1">
                    <CartIcon className="w-6 h-6 text-[#0F172A] group-hover:text-[#DC2626] transition-colors" />
                    <span className="absolute -top-1 -right-1 bg-[#DC2626] text-white rounded-full w-5 h-5 flex items-center justify-center text-xs font-semibold">
                      {cartItemCount > 99 ? '99+' : cartItemCount}
                    </span>
                  </div>
                  <div className="hidden lg:flex flex-col text-left mr-2">
                    <span className="text-xs font-bold text-[#0F172A] leading-tight">My Cart</span>
                    <span className="text-sm font-semibold text-[#475569] leading-tight">
                      {convertPrice(cartTotalAmount).formatted}
                    </span>
                  </div>
                </button>

                {/* Mobile Menu Button */}
                <button
                  onClick={toggleDrawer}
                  className="lg:hidden p-2.5 rounded-lg text-[#0F172A] hover:bg-slate-100 transition-colors"
                  aria-label="Open menu"
                >
                  <MenuIcon className="w-6 h-6" />
                </button>
              </div>
            </div>

            {/* Mobile Search Bar - Visible below top row on small screens */}
            <div className="lg:hidden mt-3 w-full">
              <SearchBar />
              {selectedVehicle && (
                <div className="mt-2.5 flex items-center justify-between bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl text-xs shadow-2xs">
                  <div className="flex items-center gap-1.5 truncate">
                    <span className="w-2 h-2 rounded-full bg-[#059669] shrink-0 animate-pulse" />
                    <span className="text-[#059669] font-bold shrink-0">Vehicle:</span>
                    <Link
                      href={`/shop?brand=${encodeURIComponent(selectedVehicle.brand)}&model=${encodeURIComponent(selectedVehicle.model)}`}
                      className="font-bold text-[#0F172A] hover:text-[#DC2626] hover:underline truncate"
                    >
                      {selectedVehicle.brand} {selectedVehicle.model.split('(')[0].trim()}
                    </Link>
                  </div>
                  <button
                    type="button"
                    onClick={clearSelectedVehicle}
                    className="text-slate-400 hover:text-[#DC2626] p-0.5 text-xs font-bold shrink-0 ml-2"
                    aria-label="Clear selected vehicle"
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Navigation Menu - Desktop */}
        <div className="hidden lg:block bg-[#0F172A] border-t border-slate-800">
          <div className={`${containerClasses} py-2`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-6">
                <CategoryButton />
                <ul className="flex gap-1 ml-4">
                  {menuItems.map((item, index) => (
                    <Navigation key={index} item={item} />
                  ))}
                </ul>
              </div>
              <div className="flex items-center gap-3">
                {selectedVehicle && (
                  <Link
                    href={`/shop?brand=${encodeURIComponent(selectedVehicle.brand)}&model=${encodeURIComponent(selectedVehicle.model)}`}
                    className="text-white text-xs font-semibold flex items-center gap-1.5 bg-[#059669]/20 hover:bg-[#059669]/30 border border-[#059669]/50 px-3 py-1 rounded-full transition-colors shadow-2xs"
                    title={`Viewing parts for ${selectedVehicle.brand} ${selectedVehicle.model}`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
                    <span className="opacity-90">Vehicle:</span>
                    <span className="font-extrabold">{selectedVehicle.brand} {selectedVehicle.model.split('(')[0].trim()}</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={openPartFinder}
                  className="bg-[#DC2626] hover:bg-red-700 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 px-3.5 py-1.5 rounded-md transition-colors whitespace-nowrap shadow-sm"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <span>Fitment Finder</span>
                </button>
                <span className="h-4 w-px bg-slate-700" aria-hidden="true" />
                <Link
                  href="/shop"
                  className="text-slate-200 hover:text-white font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#059669]" />
                  <span>1–2 Day Dispatch • Kandy</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </header>


      {/* Mobile Sidebar */}
      <div
        className={`fixed top-0 right-0 z-[101] w-80 h-full bg-white shadow-2xl transition-transform duration-300 ease-in-out transform ${
          isDrawerOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="relative h-full">
          <button
            onClick={toggleDrawer}
            className="absolute top-4 right-4 z-10 p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-full transition-colors"
            aria-label="Close menu"
          >
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
          <ErrorBoundary>
            <SideBarMobile menuItems={menuItems as any} onOpenPartFinder={openPartFinder} />
          </ErrorBoundary>
        </div>
      </div>

      {/* Backdrop for mobile sidebar */}
      {isDrawerOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-[100] lg:hidden"
          onClick={toggleDrawer}
          aria-label="Close menu"
        />
      )}

      {/* Sidebars & Modals */}
      <ErrorBoundary>
        <SidebarCart isOpen={isCartOpen} onClose={toggleCart} />
      </ErrorBoundary>
      <ErrorBoundary>
        <SidebarWishlist isOpen={isWishlistOpen} onClose={toggleWishlist} />
      </ErrorBoundary>
      <ErrorBoundary>
        <PartFinderModal isOpen={isPartFinderOpen} onClose={closePartFinder} />
      </ErrorBoundary>
    </>
  );
};

export default Header;




