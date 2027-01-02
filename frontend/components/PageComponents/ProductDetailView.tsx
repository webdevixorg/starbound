'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Product } from '@/types/types';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import useToast from '@/hooks/useToast';
import dynamic from 'next/dynamic';
import ProductGallery from './ProductGallery';
import ProductShippingEstimator from './ProductShippingEstimator';
import ProductCardGrid, { ProductCardGridSkeleton } from '@/components/PageComponents/ProductCardGrid';
import BreadcrumbsComponent from '@/components/Common/Breadcrumbs';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import { useSelectedVehicle } from '@/context/VehicleContext';
import {
  LOGIVIS_BRAND,
  buildWhatsAppFitmentUrl,
  evaluateProductFitment,
} from '@/config/brand';
import { AIPromotionsResponse, fetchAIPromotions } from '@/services/apiAiEngine';
import {
  PostAddToCartPromoSheet,
  ProductBuyBoxPromoStrip,
  ProductPromoSidebar,
} from '@/components/ai/ProductPromoRail';
import { sanitizeRichHtml } from '@/utils/sanitizeHtml';

const ReviewsSystem = dynamic(() => import('./Review'), {
  loading: () => <p className="text-gray-500 py-8 text-center">Loading reviews...</p>,
  ssr: false,
});

const SalesAssistant = dynamic(() => import('@/components/ai/SalesAssistant'), {
  ssr: false,
});

const HIGHLIGHT_GRID_COLS: Record<number, string> = {
  1: 'lg:grid-cols-1',
  2: 'lg:grid-cols-2',
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-4',
};

interface ProductDetailViewProps {
  product: Product | null;
  relatedProducts: Product[];
  loadingRelated?: boolean;
}

const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  relatedProducts,
  loadingRelated = false,
}) => {
  const { state: cartState, dispatch } = useCart();
  const { showToast } = useToast();
  const { role } = useAuth();
  const { convertPrice } = useSiteSettings();
  const { selectedVehicle } = useSelectedVehicle();
  const [quantity, setQuantity] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<'description' | 'specifications' | 'reviews'>('description');
  const [promotions, setPromotions] = useState<AIPromotionsResponse | null>(null);
  const [aiOpenSignal, setAiOpenSignal] = useState<{ nonce: number; prompt?: string } | null>(null);
  const [showPostCartSheet, setShowPostCartSheet] = useState<boolean>(false);
  const [showStickyWhatsapp, setShowStickyWhatsapp] = useState<boolean>(false);
  const [showAllCategories, setShowAllCategories] = useState<boolean>(false);
  const buyBoxWhatsappRef = useRef<HTMLAnchorElement | null>(null);

  const vehicleLabel = useMemo(() => {
    if (!selectedVehicle?.brand) return '';
    return [selectedVehicle.brand, selectedVehicle.model, selectedVehicle.chassisCode || selectedVehicle.engine]
      .filter(Boolean)
      .join(' ');
  }, [selectedVehicle]);

  const handleAskAI = useCallback((prompt?: string) => {
    setShowPostCartSheet(false);
    setAiOpenSignal({ nonce: Date.now(), prompt });
  }, []);

  // Hydrate personalized promotions once and share across inline strip, sticky sidebar, and AI assistant
  useEffect(() => {
    if (!product) return;
    let active = true;
    const hydratePromos = async () => {
      try {
        const res = await fetchAIPromotions({
          product_id: product.id,
          product_slug: product.slug,
          product_sku: product.sku,
          trigger_type: 'init',
          cart_items: cartState.items.map((item) => ({
            id: item.id,
            name: item.name,
            price: item.price,
            quantity: item.quantity,
          })),
          selected_vehicle: selectedVehicle
            ? {
                brand: selectedVehicle.brand,
                model: selectedVehicle.model,
                engine: selectedVehicle.engine,
                chassisCode: selectedVehicle.chassisCode,
              }
            : null,
        });
        if (active) setPromotions(res);
      } catch {
        // Non-blocking fallback if backend is offline
      }
    };
    hydratePromos();
    return () => {
      active = false;
    };
  }, [product, cartState.items, selectedVehicle]);

  // Show sticky bottom-left WhatsApp pill only after scrolling past the Buy Box WhatsApp button
  useEffect(() => {
    const target = buyBoxWhatsappRef.current;
    if (!target || typeof IntersectionObserver === 'undefined') {
      setShowStickyWhatsapp(false);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        setShowStickyWhatsapp(
          Boolean(entry && !entry.isIntersecting && entry.boundingClientRect.bottom < 0)
        );
      },
      { threshold: 0.1 }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [product?.id]);

  if (!product) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <h2 className="font-heading text-xl font-bold text-[#0F172A]">Product not found.</h2>
        <Link href="/shop" className="text-[#DC2626] font-bold hover:underline mt-4 inline-block">
          Return to Shop
        </Link>
      </div>
    );
  }

  const handleIncrement = () => setQuantity((q) => q + 1);
  const handleDecrement = () => setQuantity((q) => (q > 1 ? q - 1 : 1));

  // Calculate discount percentage
  const discountPercent =
    product.compare_price && product.compare_price > product.price
      ? Math.round(((product.compare_price - product.price) / product.compare_price) * 100)
      : 0;

  const fitment = evaluateProductFitment(product, selectedVehicle);
  const whatsappUrl = buildWhatsAppFitmentUrl(product, selectedVehicle);
  const isOutOfStock = product.in_stock === false || product.stock_quantity === 0;
  const resolvedRating = Number(product.rating || product.average_rating || 0);
  const hasReviews = (product.reviews_count || 0) > 0 || resolvedRating > 0;
  const filteredCategories = (product.categories || []).filter(
    (category) => !category.name.toLowerCase().replace(/\s+/g, '').includes('autopart')
  );
  const displayedCategories = showAllCategories
    ? filteredCategories
    : filteredCategories.slice(0, 3);

  return (
    <div className="w-full bg-[#F8FAFC] pb-20 pt-4 font-sans text-[#0F172A]">
      <div className="container mx-auto px-4">
        
        {/* Breadcrumbs */}
        <div className="mb-4 lg:mb-6 bg-white py-3 px-4 sm:px-6 rounded-xl shadow-sm border border-[#E2E8F0]">
          <BreadcrumbsComponent product={product} />
        </div>

        {/* Mobile Product Name (before Product Gallery) */}
        <div className="lg:hidden mb-4 flex justify-between items-start gap-3">
          <h1 className="font-heading text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight leading-snug">
            {product.title}
          </h1>
          {role === 'admin' && (
            <Link
              href={`/admin/products/add-product?slug=${product.slug}`}
              className="text-sm font-medium text-[#DC2626] hover:underline flex items-center gap-1 shrink-0 mt-0.5"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
              Edit
            </Link>
          )}
        </div>

        {/* Core Product Info Split Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 mb-10 lg:mb-12">
          
          {/* Left Column: Product Gallery */}
          <div className="lg:col-span-6 bg-white rounded-2xl shadow-sm border border-[#E2E8F0] overflow-hidden flex flex-col justify-between">
            <ProductGallery product={product} />
          </div>

          {/* Right Column: Product Buy Box */}
          <div className="lg:col-span-6 flex flex-col pt-2 bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-5 md:p-7">
            
            {/* Dynamic Fitment Verification Banner */}
            {fitment && (
              <div
                className={`mb-4 rounded-xl px-4 py-3 border flex items-center justify-between gap-3 ${
                  fitment.status === 'fits'
                    ? 'bg-emerald-50 border-[#059669]/30 text-[#059669]'
                    : 'bg-amber-50 border-[#F59E0B]/40 text-amber-900'
                }`}
              >
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold">
                  <span>{fitment.badgeText}</span>
                </div>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-bold underline shrink-0 hover:opacity-80"
                >
                  Verify Chassis
                </a>
              </div>
            )}

            <div className="flex flex-col mb-3">
              <div className="hidden lg:flex justify-between items-start gap-3">
                <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight leading-tight">
                  {product.title}
                </h2>
                {role === 'admin' && (
                  <Link
                    href={`/admin/products/add-product?slug=${product.slug}`}
                    className="text-sm font-medium text-[#DC2626] hover:underline flex items-center gap-1 shrink-0 mt-1"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                    Edit
                  </Link>
                )}
              </div>

              {/* OEM Part Number / SKU (JetBrains Mono) & Brand + Stock Status */}
              <div className="flex flex-wrap items-center gap-2.5 lg:mt-3 text-xs">
                {product.sku && (
                  <div className="inline-flex items-center gap-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md px-2.5 py-1">
                    <span className="text-[#475569] font-semibold">SKU:</span>
                    <span className="font-mono font-semibold text-[#0F172A]">{product.sku}</span>
                  </div>
                )}
                {product.part_number && product.part_number !== product.sku && (
                  <div className="inline-flex items-center gap-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md px-2.5 py-1">
                    <span className="text-[#475569] font-semibold">OEM Part #:</span>
                    <span className="font-mono font-semibold text-[#0F172A]">{product.part_number}</span>
                  </div>
                )}
                {product.brand_name && (
                  <div className="inline-flex items-center gap-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md px-2.5 py-1">
                    <span className="text-[#475569] font-semibold">Brand:</span>
                    <span className="font-bold text-[#0F172A]">{product.brand_name}</span>
                  </div>
                )}
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-bold ${
                    isOutOfStock
                      ? 'bg-slate-100 text-slate-600'
                      : 'bg-emerald-50 text-[#059669] border border-[#059669]/25'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${isOutOfStock ? 'bg-slate-400' : 'bg-[#059669]'}`} />
                  {isOutOfStock
                    ? 'Out of Stock'
                    : product.stock_quantity
                      ? `${product.stock_quantity} Ready for Courier`
                      : 'In Stock — Island-Wide Dispatch'}
                </span>
              </div>
            </div>
            
            {/* Ratings and Reviews Count */}
            <div className="flex items-center gap-2 mb-4 mt-1">
              <div className="flex text-[#D97706]">
                {[...Array(5)].map((_, i) => (
                  <svg
                    key={i}
                    className={`w-4 h-4 ${
                      hasReviews && i < Math.round(resolvedRating)
                        ? 'fill-current'
                        : 'fill-current text-slate-300'
                    }`}
                    viewBox="0 0 20 20"
                  >
                    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                  </svg>
                ))}
              </div>
              <span className="text-sm text-[#475569] hover:text-[#C2002F] cursor-pointer transition-colors" onClick={() => setActiveTab('reviews')}>
                {hasReviews ? `Read reviews (${product.reviews_count || 0})` : 'No reviews yet'}
              </span>
              <span className="text-slate-300">|</span>
              <span className="text-sm text-[#475569] hover:text-[#C2002F] cursor-pointer transition-colors" onClick={() => setActiveTab('reviews')}>
                Write a review
              </span>
            </div>
            
            {/* Short Description */}
            {product.short_description && (
              <div 
                className="text-sm text-[#475569] leading-relaxed mb-5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:mb-1"
                dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(product.short_description) }}
              />
            )}

            {/* Pricing Section (Unified LKR) */}
            <div className="flex flex-col mb-5 pb-4 border-b border-[#DCE3EC]">
              <div className="flex items-baseline gap-3">
                <span className="font-heading text-[30px] font-bold text-[#0B1320]">
                  {convertPrice(product.price).formatted}
                </span>
                {product.compare_price && product.compare_price > product.price && (
                  <>
                    <span className="text-base text-slate-400 line-through">
                      {convertPrice(product.compare_price).formatted}
                    </span>
                    <span className="bg-[#ff003eeb] text-white text-xs px-2 py-0.5 font-bold rounded-md">
                      SAVE {discountPercent}%
                    </span>
                  </>
                )}
              </div>
              <span className="text-xs text-[#475569] mt-1">
                LKR inclusive of all taxes • {LOGIVIS_BRAND.dispatchSummary}
              </span>
            </div>

            {/* Quantity Selector, Add to Cart & WhatsApp Fitment Concierge */}
            <div className="flex flex-wrap items-center gap-3 mb-5">
              <div className="flex items-center border border-[#DCE3EC] w-24 h-12 bg-white rounded-xl overflow-hidden">
                <input 
                  type="text" 
                  value={quantity} 
                  readOnly 
                  aria-label="Quantity"
                  className="w-14 text-center text-sm font-bold text-[#0B1320] border-none outline-none h-full bg-transparent"
                />
                <div className="flex flex-col border-l border-[#DCE3EC] h-full w-10">
                  <button
                    type="button"
                    onClick={handleIncrement}
                    className="flex-1 flex items-center justify-center text-[#475569] hover:text-white hover:bg-[#ff003eeb] border-b border-[#DCE3EC] text-xs transition-colors"
                    aria-label="Increase quantity"
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    onClick={handleDecrement}
                    className="flex-1 flex items-center justify-center text-[#475569] hover:text-white hover:bg-[#ff003eeb] text-xs transition-colors"
                    aria-label="Decrease quantity"
                  >
                    ▼
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={isOutOfStock}
                onClick={() => {
                  dispatch({
                    type: 'ADD_TO_CART',
                    payload: {
                      id: product.id,
                      name: product.title,
                      slug: product.slug,
                      price: product.price,
                      quantity: quantity,
                      image: product.images?.[0]?.image_path || '',
                    },
                  });
                  showToast(`"${product.title}" added to cart!`, 'success');
                  setShowPostCartSheet(true);
                }}
                className={`flex-1 min-w-[170px] h-12 rounded-xl font-heading font-bold uppercase text-sm tracking-wider flex items-center justify-center transition-all shadow-xs ${
                  isOutOfStock
                    ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                    : 'bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] text-white hover:shadow-md'
                }`}
              >
                {isOutOfStock ? 'Out of Stock' : 'Add to Cart'}
              </button>

              <a
                ref={buyBoxWhatsappRef}
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto h-12 px-4 rounded-xl bg-[#5CAA2E] hover:bg-[#4B8F24] text-white font-heading font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors shadow-xs"
                title="Confirm chassis fitment directly on WhatsApp with our Sri Lanka fitment team"
              >
                <svg className="w-4 h-4 shrink-0" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20.52 3.48A11.86 11.86 0 0012.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.14 1.6 5.95L0 24l6.33-1.66a11.87 11.87 0 005.73 1.46h.01c6.55 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42zM12.07 21.8a9.87 9.87 0 01-5.03-1.38l-.36-.21-3.76.99 1-3.66-.24-.38a9.84 9.84 0 01-1.51-5.26c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 7 2.9a9.83 9.83 0 012.9 7c0 5.46-4.44 9.89-9.9 9.89zm5.42-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.95 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.72.23 1.37.2 1.88.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35z" />
                </svg>
                <span>Consult on WhatsApp</span>
              </a>
            </div>

            {/* Free Shipping (> Rs. 5,000) & Interactive Shipping Strategy Calculator */}
            <ProductShippingEstimator
              productId={product.id}
              unitPrice={Number(product.price) || 0}
              quantity={quantity}
              onSelectQuantity={(nextQty) => setQuantity(Math.max(1, nextQty))}
            />

            {/* Calm Contextual Social Proof & Tiered Parcel Savings Strip */}
            <ProductBuyBoxPromoStrip
              promotions={promotions}
              vehicleLabel={vehicleLabel}
              onAskAI={handleAskAI}
            />
            
            {/* Trust & Fulfillment Guarantees */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-4 mt-3 border-t border-[#DCE3EC] text-xs">
              <div className="flex items-center gap-2 rounded-xl bg-[#F4F7FB] px-3 py-2.5 border border-[#DCE3EC]">
                <svg className="w-4 h-4 text-[#5CAA2E] shrink-0" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"></path></svg>
                <div>
                  <span className="block font-bold text-[#0B1320]">100% Genuine</span>
                  <span className="text-[11px] text-[#475569]">Direct Import OEM</span>
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-[#F4F7FB] px-3 py-2.5 border border-[#DCE3EC]">
                <svg className="w-4 h-4 text-[#ff003eeb] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                <div>
                  <span className="block font-bold text-[#0B1320]">1–2 Day Courier</span>
                  <span className="text-[11px] text-[#475569]">Island-Wide Sri Lanka</span>
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-[#F4F7FB] px-3 py-2.5 border border-[#DCE3EC]">
                <svg className="w-4 h-4 text-[#0B1320] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"></path></svg>
                <div>
                  <span className="block font-bold text-[#0B1320]">Fitment Support</span>
                  <span className="font-mono text-[11px] text-[#475569]">{LOGIVIS_BRAND.phoneDisplay}</span>
                </div>
              </div>
            </div>

            {/* Concise Category Metadata Footer */}
            {filteredCategories.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 pt-3 mt-3 border-t border-[#E8EEF5] text-[12px] text-[#64748B]">
                <span className="font-semibold text-[#475569]">Categories:</span>
                {displayedCategories.map((category, idx) => (
                  <React.Fragment key={category.id}>
                    <Link
                      href={`/shop?category=${encodeURIComponent(category.slug.trim())}`}
                      className="text-[#475569] hover:text-[#C2002F] hover:underline transition-colors"
                    >
                      {category.name}
                    </Link>
                    {idx < displayedCategories.length - 1 && <span className="text-slate-300">,</span>}
                  </React.Fragment>
                ))}
                {filteredCategories.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setShowAllCategories((prev) => !prev)}
                    className="ml-1 text-[11px] font-semibold text-[#C2002F] hover:underline"
                  >
                    {showAllCategories ? 'Show less' : `+${filteredCategories.length - 3} more`}
                  </button>
                )}
              </div>
            )}
          </div>

        </div>

        {/* Tabbed Info + Sticky Personalized Promo Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 mb-10 items-start">
        <div className="lg:col-span-8 bg-white rounded-2xl shadow-sm border border-[#E2E8F0] overflow-hidden flex flex-col">
          {/* Tab Navigation Header */}
          <div className="flex border-b border-[#DCE3EC] bg-gray-50/80 px-3 sm:px-5 pt-1.5 overflow-x-auto gap-1.5">
            <button
              onClick={() => setActiveTab('description')}
              className={`flex items-center gap-2 px-4 sm:px-5 py-3.5 text-xs sm:text-sm font-bold uppercase tracking-wider transition-all rounded-t-xl border-b-2 shrink-0 ${
                activeTab === 'description'
                  ? 'border-[#ff003eeb] text-[#C2002F] bg-white shadow-xs font-extrabold'
                  : 'border-transparent text-gray-500 hover:text-gray-900 hover:bg-white/60'
              }`}
            >
              <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h7" />
              </svg>
              <span>Description</span>
            </button>

            <button
              onClick={() => setActiveTab('specifications')}
              className={`flex items-center gap-2 px-4 sm:px-5 py-3.5 text-xs sm:text-sm font-bold uppercase tracking-wider transition-all rounded-t-xl border-b-2 shrink-0 ${
                activeTab === 'specifications'
                  ? 'border-[#ff003eeb] text-[#C2002F] bg-white shadow-xs font-extrabold'
                  : 'border-transparent text-gray-500 hover:text-gray-900 hover:bg-white/60'
              }`}
            >
              <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
              </svg>
              <span>Technical Specifications</span>
            </button>

            <button
              onClick={() => setActiveTab('reviews')}
              className={`flex items-center gap-2 px-4 sm:px-5 py-3.5 text-xs sm:text-sm font-bold uppercase tracking-wider transition-all rounded-t-xl border-b-2 shrink-0 ${
                activeTab === 'reviews'
                  ? 'border-[#ff003eeb] text-[#C2002F] bg-white shadow-xs font-extrabold'
                  : 'border-transparent text-gray-500 hover:text-gray-900 hover:bg-white/60'
              }`}
            >
              <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
              </svg>
              <span>Reviews</span>
              <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold transition-colors ${
                activeTab === 'reviews'
                  ? 'bg-[#ff003eeb] text-white'
                  : 'bg-gray-200 text-gray-700'
              }`}>
                {product.reviews_count || 0}
              </span>
            </button>
          </div>

          {/* Tab Content Body — matched to Buy Box p-5 md:p-7 */}
          <div className="p-5 md:p-7 flex-1 flex flex-col justify-start">
            {activeTab === 'description' && (
              <div className="space-y-6">
                {/* Dynamic Product Highlights Grid */}
                {product.highlights && product.highlights.length > 0 && (
                  <div className={`grid grid-cols-1 sm:grid-cols-2 ${HIGHLIGHT_GRID_COLS[Math.min(product.highlights.length, 4)] || 'lg:grid-cols-4'} gap-3`}>
                    {product.highlights.map((highlight, hIdx) => {
                      const getHighlightSvg = (iconName?: string) => {
                        switch (iconName) {
                          case 'bolt':
                            return <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />;
                          case 'clock':
                            return <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />;
                          case 'badge':
                            return <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />;
                          case 'wrench':
                            return (
                              <>
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              </>
                            );
                          case 'lock':
                            return <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />;
                          case 'star':
                            return <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />;
                          case 'leaf':
                            return <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />;
                          case 'shield':
                          default:
                            return <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />;
                        }
                      };

                      return (
                        <div key={hIdx} className="p-4 rounded-xl bg-slate-50/90 border border-[#DCE3EC] hover:border-[#FF003E]/35 hover:bg-[#FFF0F3]/40 transition-all duration-300 group shadow-xs">
                          <div className="w-9 h-9 rounded-lg bg-[#FFF0F3] text-[#C2002F] flex items-center justify-center mb-2.5 group-hover:scale-105 transition-transform">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              {getHighlightSvg(highlight.icon)}
                            </svg>
                          </div>
                          <h4 className="font-extrabold text-sm text-slate-900 mb-1">{highlight.title}</h4>
                          <p className="text-xs text-slate-500 leading-relaxed">{highlight.description}</p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Main Prose Section */}
                <div className="relative pl-4 border-l-2 border-[#FF003E]/45">
                  <div className="product-description-content max-w-none">
                    {product.description ? (
                      <div dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(product.description) }} />
                    ) : (
                      <div className="py-8 text-center text-gray-400">
                        <p className="text-sm">No detailed description available for this product.</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Compatible Chassis Breakdown Table */}
                {product.compatible_vehicles_detail && product.compatible_vehicles_detail.length > 0 && (
                  <div className="pt-5 border-t border-[#E2E8F0]">
                    <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4 sm:p-5 shadow-xs">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-4 pb-3 border-b border-[#E2E8F0]">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-[#5CAA2E]/15 text-[#2E6B12] flex items-center justify-center shrink-0">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </div>
                          <div>
                            <h4 className="font-heading text-sm sm:text-base font-bold uppercase tracking-wider text-[#0B1320]">
                              Compatible Chassis Breakdown
                            </h4>
                            <p className="text-xs text-[#475569]">
                              Verified Sri Lankan fleet makes, models, and chassis codes for this part.
                            </p>
                          </div>
                        </div>
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-bold text-[#2E6B12] hover:underline shrink-0"
                        >
                          Unsure of chassis? Ask on WhatsApp →
                        </a>
                      </div>

                      <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl bg-white">
                        <table className="min-w-full text-sm">
                          <thead className="bg-[#0B192C] text-white">
                            <tr>
                              <th className="px-3.5 py-2.5 text-left text-xs font-bold uppercase tracking-wider w-1/4">Make</th>
                              <th className="px-3.5 py-2.5 text-left text-xs font-bold uppercase tracking-wider w-1/4">Model</th>
                              <th className="px-3.5 py-2.5 text-left text-xs font-bold uppercase tracking-wider w-1/2">Chassis / Variants</th>
                            </tr>
                          </thead>
                          <tbody className="bg-white">
                            {(() => {
                              const groupedByMake = product.compatible_vehicles_detail.reduce((acc, vehicle) => {
                                const make = vehicle.grandparent_name || 'Unknown Make';
                                const model = vehicle.parent_name || 'Unknown Model';
                                if (!acc[make]) acc[make] = {};
                                if (!acc[make][model]) acc[make][model] = [];
                                acc[make][model].push(vehicle);
                                return acc;
                              }, {} as Record<string, Record<string, typeof product.compatible_vehicles_detail>>);

                              return Object.entries(groupedByMake).map(([make, modelsObj], makeIdx) => {
                                const models = Object.entries(modelsObj);
                                return models.map(([model, variants], modelIdx) => {
                                  const isSelectedRow =
                                    Boolean(selectedVehicle?.brand) &&
                                    make.toLowerCase().includes(selectedVehicle!.brand.toLowerCase()) &&
                                    (!selectedVehicle?.model ||
                                      model
                                        .toLowerCase()
                                        .includes(selectedVehicle.model.split('(')[0].trim().toLowerCase()));

                                  return (
                                    <tr
                                      key={`${makeIdx}-${modelIdx}`}
                                      className={`transition-colors border-b border-slate-100 last:border-b-0 ${
                                        isSelectedRow ? 'bg-[#EFF8E9]' : 'hover:bg-[#F8FAFC]'
                                      }`}
                                    >
                                      {modelIdx === 0 && (
                                        <td className="px-3.5 py-2.5 align-top whitespace-nowrap bg-white border-r border-slate-100" rowSpan={models.length}>
                                          <span className="font-heading text-[#0B1320] font-bold">{make}</span>
                                        </td>
                                      )}
                                      <td className="px-3.5 py-2.5 align-top whitespace-nowrap">
                                        <span className="text-[#0B1320] font-semibold">{model}</span>
                                      </td>
                                      <td className="px-3.5 py-2.5">
                                        <div className="flex flex-wrap gap-1.5">
                                          {variants.map((v) => (
                                            <span
                                              key={v.id}
                                              className={`inline-flex items-center px-2 py-0.5 rounded font-mono text-[11px] font-medium border ${
                                                isSelectedRow
                                                  ? 'bg-[#5CAA2E] text-white border-[#5CAA2E]'
                                                  : 'bg-[#F8FAFC] text-[#0B1320] border-[#E2E8F0]'
                                              }`}
                                            >
                                              {v.name}
                                            </span>
                                          ))}
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                });
                              });
                            })()}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* Additional Information Section */}
                {product.additional_info && (
                  <div className="pt-5 border-t border-[#E2E8F0]">
                    <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4 sm:p-5 shadow-xs">
                      <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-[#E2E8F0]">
                        <div className="w-8 h-8 rounded-lg bg-[#FF003E]/10 text-[#C2002F] flex items-center justify-center shrink-0">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </div>
                        <div>
                          <h4 className="font-heading text-sm sm:text-base font-bold uppercase tracking-wider text-[#0B1320]">
                            Installation &amp; Maintenance Guidelines
                          </h4>
                          <p className="text-xs text-[#475569]">Important manufacturer instructions and recommended service intervals</p>
                        </div>
                      </div>
                      <div className="prose max-w-none text-sm text-[#475569] leading-relaxed" dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(product.additional_info) }} />
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'specifications' && (
              <div className="space-y-4 w-full">
                <div className="overflow-x-auto rounded-xl border border-[#DCE3EC] shadow-glass bg-white">
                  <table className="w-full text-left text-sm divide-y divide-[#DCE3EC]">
                    <thead className="bg-gradient-to-r from-[#E8EEF5] to-[#F4F7FB] text-[#0B1320] text-xs uppercase tracking-wider border-b border-[#DCE3EC]">
                      <tr>
                        <th className="py-3 px-4 font-bold w-1/3 sm:w-2/5">Technical Specification Field</th>
                        <th className="py-3 px-4 font-bold">Standard Value / Parameter</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-[#475569]">
                      {(() => {
                        const specs = product.specifications && product.specifications.length > 0 
                          ? product.specifications 
                          : [
                              product.brand_name ? { name: 'Brand / Manufacturer', value: product.brand_name } : null,
                              product.full_model_name || product.model_name ? { name: 'Model Compatibility', value: product.full_model_name || product.model_name } : null,
                              product.sku ? { name: 'Part Number / SKU', value: product.sku } : null,
                              product.categories && product.categories.length > 0 ? { name: 'Product Category', value: product.categories.map(c => c.name).join(', ') } : null,
                              { name: 'Delivery Coverage', value: 'Island-Wide Courier Across Sri Lanka (1–2 Business Days)' },
                              { name: 'Stock Availability', value: product.in_stock !== false ? (product.stock_quantity ? `${product.stock_quantity} Units In Stock` : 'In Stock') : 'Out of Stock' },
                            ].filter(Boolean) as Array<{ name: string; value: string }>;

                        return specs.length > 0 ? specs.map((spec, idx) => {
                          const isTechnicalCode = /sku|part|oem|code|chassis|number/i.test(spec.name);
                          return (
                            <tr key={idx} className={`${idx % 2 === 0 ? 'bg-white' : 'bg-[#F4F7FB]'} hover:bg-[#FFF0F3]/60 transition-colors`}>
                              <td className="py-3 px-4 font-semibold text-[#0B1320] border-r border-slate-100 text-sm">
                                <div className="flex items-center gap-2">
                                  <span className="w-2 h-2 rounded-full bg-[#ff003eeb] shrink-0"></span>
                                  <span>{spec.name}</span>
                                </div>
                              </td>
                              <td className={`py-3 px-4 text-[#0B1320] text-sm ${isTechnicalCode ? 'font-mono font-semibold' : 'font-medium'}`}>
                                {spec.value}
                              </td>
                            </tr>
                          );
                        }) : (
                          <tr>
                            <td colSpan={2} className="py-6 px-4 text-center text-[#475569] italic">
                              No technical specifications available for this product.
                            </td>
                          </tr>
                        );
                      })()}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === 'reviews' && (
              <div className="w-full">
                <ReviewsSystem product={product} />
              </div>
            )}
          </div>
        </div>

        {/* Sticky Personalized Service Advisor & Smart Bundle Rail */}
        <div className="lg:col-span-4">
          <ProductPromoSidebar
            product={product}
            promotions={promotions}
            vehicleLabel={vehicleLabel}
            onAskAI={handleAskAI}
          />
        </div>
        </div>

        {/* Related Products Section */}
        {(loadingRelated || (relatedProducts && relatedProducts.length > 0)) && (
          <div id="related-maintenance-parts" className="w-full scroll-mt-24">
            <div className="flex items-center gap-2 mb-6">
              <h2 className="font-heading text-xl md:text-2xl font-bold uppercase text-[#0F172A] tracking-tight">
                Related Maintenance Parts
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {loadingRelated ? (
                <ProductCardGridSkeleton count={4} itemClassName="" />
              ) : (
                relatedProducts.slice(0, 4).map((relatedProd, idx) => (
                  <ProductCardGrid
                    key={relatedProd.id}
                    product={relatedProd}
                    imageHeight="aspect-square"
                    index={idx}
                  />
                ))
              )}
            </div>
          </div>
        )}

      </div>

      {/* Sticky WhatsApp Fitment Concierge Action (only shown after scrolling past Buy Box) */}
      {showStickyWhatsapp && (
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="fixed bottom-4 left-3 sm:bottom-5 sm:left-5 z-40 inline-flex items-center gap-1.5 sm:gap-2 rounded-full bg-[#059669] hover:bg-emerald-700 text-white px-3 sm:px-4 py-2.5 text-xs font-heading font-bold shadow-lg border border-emerald-400/40 transition-all hover:scale-[1.02]"
          title="Confirm chassis fitment on WhatsApp"
        >
          <svg className="w-4 h-4 shrink-0" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20.52 3.48A11.86 11.86 0 0012.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.14 1.6 5.95L0 24l6.33-1.66a11.87 11.87 0 005.73 1.46h.01c6.55 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42zM12.07 21.8a9.87 9.87 0 01-5.03-1.38l-.36-.21-3.76.99 1-3.66-.24-.38a9.84 9.84 0 01-1.51-5.26c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 7 2.9a9.83 9.83 0 012.9 7c0 5.46-4.44 9.89-9.9 9.89zm5.42-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.95 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.72.23 1.37.2 1.88.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35z" />
          </svg>
          <span className="sm:hidden">WhatsApp</span>
          <span className="hidden sm:inline">Consult Fitment on WhatsApp</span>
        </a>
      )}

      {/* Calm Intent-Triggered Confirmation & Bundle Sheet (only on Add to Cart) */}
      <PostAddToCartPromoSheet
        isOpen={showPostCartSheet}
        onClose={() => setShowPostCartSheet(false)}
        product={product}
        promotions={promotions}
      />

      {/* Real-Time AI Parts & Bundle Sales Assistant (Quiet Mode: on-demand + 1 exit nudge max) */}
      <SalesAssistant
        product={product}
        relatedProducts={relatedProducts}
        externalPromotions={promotions}
        openSignal={aiOpenSignal}
        quietMode
      />
    </div>
  );
};

export default ProductDetailView;
