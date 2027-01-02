'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Product } from '@/types/types';
import QuickViewModal from '@/components/Modals/QuickView';
import { getPublicImageUrl } from '@/helpers/media';
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';
import { useCart } from '@/context/CartContext';
import useToast from '@/hooks/useToast';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import { useSelectedVehicle } from '@/context/VehicleContext';
import { evaluateProductFitment } from '@/config/brand';

// Skeleton component for loading state
export const ProductCardGridSkeleton: React.FC<{
  count?: number;
  itemClassName?: string;
}> = ({
  count = 8,
  itemClassName = 'col-span-12 sm:col-span-12 md:col-span-6 lg:col-span-4 xl:col-span-3',
}) => {
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <div
          key={`skeleton-${index}`}
          className={`product-card product-card-grid ${itemClassName}`.trim()}
        >
          <div className="h-full flex flex-col bg-white/90 border border-[#DCE3EC] rounded-2xl relative overflow-hidden shadow-glass">
            {/* Full-Bleed Edge-to-Edge Skeleton Image */}
            <div className="relative w-full aspect-square overflow-hidden bg-white leading-none">
              <Skeleton
                height="100%"
                width="100%"
                borderRadius={0}
                containerClassName="block w-full h-full leading-none"
              />
            </div>

            {/* Skeleton Product Content Block matching ProductCardGrid */}
            <div className="product-inner px-3 pb-3.5 pt-3 sm:px-4 sm:pb-4 sm:pt-3.5 flex flex-col flex-grow bg-white border-t border-[#E8EEF5]">
              <div className="flex-grow">
                {/* Brand Tag & SKU */}
                <div className="flex items-center justify-between gap-2 mb-2">
                  <Skeleton width={68} height={16} borderRadius="0.375rem" />
                  <Skeleton width={76} height={12} />
                </div>

                {/* Fixed 2-line Title */}
                <div className="space-y-1.5 mb-2.5">
                  <Skeleton height={15} width="95%" />
                  <Skeleton height={15} width="72%" />
                </div>

                {/* Rating & Stock */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <Skeleton width={88} height={13} />
                  <Skeleton width={46} height={12} />
                </div>
              </div>

              {/* Price + Right-Aligned Add to Cart Row */}
              <div className="flex items-center justify-between gap-2 pt-1 mt-auto">
                <Skeleton width={82} height={22} />
                <div className="product-card-inline-cta">
                  <Skeleton circle width={40} height={40} />
                </div>
              </div>
            </div>
          </div>
        </div>
      ))}
    </>
  );
};

// Full page skeleton component for product grid pages
export const ProductGridPageSkeleton: React.FC<{
  showFilters?: boolean;
  productsPerRow?: 3 | 4;
  rows?: number;
}> = ({ showFilters = true, productsPerRow = 4, rows = 3 }) => {
  const totalProducts = productsPerRow * rows;

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8 space-y-4">
        <Skeleton width={256} height={32} />
        <Skeleton width={384} height={16} />
      </div>

      <div className="flex gap-8">
        {showFilters && (
          <div className="w-64 space-y-6">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={`filter-${index}`} className="space-y-3">
                <Skeleton width={128} height={20} />
                <div className="space-y-2">
                  <Skeleton count={3} width={96} />
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex-1">
          <div className="flex justify-between items-center mb-6">
            <Skeleton width={160} height={24} />
            <div className="flex gap-2">
              <Skeleton width={96} height={32} />
              <Skeleton width={80} height={32} />
            </div>
          </div>

          <div className="grid grid-cols-12 gap-6">
            <ProductCardGridSkeleton count={totalProducts} />
          </div>

          <div className="flex justify-center items-center gap-2 mt-8">
            <Skeleton circle width={32} height={32} count={5} />
          </div>
        </div>
      </div>
    </div>
  );
};

const ProductCardGrid: React.FC<{
  product: Product;
  imageHeight: string;
  index?: number;
  className?: string;
  variant?: 'grid' | 'list-small';
}> = ({ product, className = '', variant = 'grid' }) => {
  const [modalVisible, setModalVisible] = useState<boolean>(false);
  const { dispatch } = useCart();
  const { showToast } = useToast();
  const { convertPrice } = useSiteSettings();
  const { selectedVehicle } = useSelectedVehicle();

  const hasSecondImage = product.images && product.images.length > 1;
  const fitment = evaluateProductFitment(product, selectedVehicle);

  const mainSubCategory = (() => {
    const valid = (product.categories || []).filter(
      (cat) => cat?.name && !cat.name.toLowerCase().replace(/\s+/g, '').includes('autopart')
    );
    if (valid.length === 0) return null;
    const subCategories = valid.filter((cat) => Boolean(cat.parent));
    if (subCategories.length > 0) {
      const cleanSub = subCategories.find((cat) => !cat.name.includes(':'));
      return cleanSub || subCategories[0];
    }
    return valid[0];
  })();

  const isOutOfStock = product.in_stock === false || product.stock_quantity === 0;
  const isLowStock = !isOutOfStock && typeof product.stock_quantity === 'number' && product.stock_quantity > 0 && product.stock_quantity <= 5;

  const [justAdded, setJustAdded] = useState(false);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) return;
    dispatch({
      type: 'ADD_TO_CART',
      payload: {
        id: product.id,
        name: product.title,
        slug: product.slug,
        price: product.price,
        quantity: 1,
        image: product.images?.[0]?.image_path || '',
      },
    });
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1100);
    showToast(`"${product.title}" added to cart!`, 'success');
  };

  // Calculate discount percentage
  const discountPercent =
    product.compare_price && product.compare_price > product.price
      ? Math.round(((product.compare_price - product.price) / product.compare_price) * 100)
      : 0;

  if (variant === 'list-small') {
    return (
      <div
        className={`product-card flex h-full bg-white/85 backdrop-blur-md overflow-hidden border border-[#DCE3EC] rounded-xl shadow-glass hover:shadow-glass-hover hover:border-[#FF003E]/55 transition-all duration-300 ${className}`}
      >
        <div className="relative w-1/3 min-w-[80px] bg-white group overflow-hidden">
          <Link href={`/shop/${product.slug}`} className="block h-full">
            {product.images && product.images.length > 0 ? (
              (() => {
                const finalUrl = getPublicImageUrl(
                  'products',
                  product.id,
                  product.images[0].image_path
                );

                return finalUrl ? (
                  <Image
                    src={finalUrl}
                    alt={product.title || 'Product'}
                    fill
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                  />
                ) : null;
              })()
            ) : null}
          </Link>
        </div>

        <div className="w-2/3 py-3 pr-3.5 pl-3.5 flex flex-col justify-center min-w-0">
          <Link href={`/shop/${product.slug}`} className="block mb-1">
            <h2 className="font-heading text-xs font-bold text-[#0B1320] line-clamp-2 hover:text-[#C2002F] transition-colors leading-snug">
              {product.title}
            </h2>
          </Link>

          <div className="mb-1">
            <div className="flex items-center gap-0.5">
              {[...Array(5)].map((_, i) => (
                <span
                  key={i}
                  className={`text-[11px] leading-none ${i < (product.rating || 5) ? 'text-[#D97706]' : 'text-slate-200'}`}
                >
                  ★
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-sm font-bold text-[#0B1320]">
              {convertPrice(product.price).formatted}
            </span>
            {product.compare_price && product.compare_price > product.price && (
              <span className="text-[10px] text-slate-400 line-through">
                {convertPrice(product.compare_price).formatted}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div
        key={product.id}
        className={`product-card product-card-grid group/card h-full flex flex-col bg-white/90 backdrop-blur-md border border-[#DCE3EC] rounded-2xl overflow-hidden shadow-glass hover:border-[#FF003E]/60 hover:shadow-glass-hover transition-all duration-300 relative ${className}`}
      >
        {/* Top-Left Badges (Discount + Stock Status) */}
        <div className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 z-10 flex flex-col gap-1.5 pointer-events-none select-none">
          {isOutOfStock ? (
            <span className="bg-slate-700 text-white text-[10px] font-bold uppercase px-2 py-0.5 rounded-md shadow-xs w-fit">
              Out of Stock
            </span>
          ) : isLowStock ? (
            <span className="bg-[#B45309] text-white text-[10px] font-bold uppercase px-2 py-0.5 rounded-md shadow-xs w-fit">
              Only {product.stock_quantity} Left
            </span>
          ) : (
            <span className="bg-[#EFF8E9] backdrop-blur-xs text-[#2E6B12] border border-[#5CAA2E]/40 text-[10px] font-bold uppercase px-2 py-0.5 rounded-md w-fit">
              In Stock
            </span>
          )}
        </div>

        {/* Hover Quick Actions */}
        <div className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 z-10 flex flex-col gap-2 opacity-0 translate-x-2 group-hover/card:opacity-100 group-hover/card:translate-x-0 transition-all duration-300">
          <button
            type="button"
            onClick={() => setModalVisible(true)}
            className="w-8 h-8 rounded-full bg-white/95 backdrop-blur-md border border-[#DCE3EC] shadow-xs hover:bg-[#ff003eeb] hover:border-[#ff003eeb] hover:text-white flex items-center justify-center text-[#334155] transition-colors"
            title="Quick View"
            aria-label="Quick View"
          >
            <svg className="w-4 h-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
          </button>
        </div>

        {/* Image Container — Full-bleed edge-to-edge */}
        <div className="relative w-full aspect-square overflow-hidden bg-white">
          <Link href={`/shop/${product.slug}`} className="block relative w-full h-full">
            {product.images && product.images.length > 0 ? (
              (() => {
                const finalUrl1 = getPublicImageUrl(
                  'products',
                  product.id,
                  product.images[0].image_path
                );
                const finalUrl2 = hasSecondImage
                  ? getPublicImageUrl(
                      'products',
                      product.id,
                      product.images[1].image_path
                    )
                  : '';

                return (
                  <>
                    {hasSecondImage && finalUrl2 && (
                      <Image
                        src={finalUrl2}
                        alt={`${product.title} - Alternate`}
                        fill
                        className="object-cover transition-opacity duration-500 ease-in-out opacity-0 group-hover/card:opacity-100"
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                      />
                    )}
                    {finalUrl1 && (
                      <Image
                        src={finalUrl1}
                        alt={product.title || 'Product'}
                        fill
                        className={`object-cover transition-opacity duration-500 ease-in-out ${
                          hasSecondImage && finalUrl2
                            ? 'opacity-100 group-hover/card:opacity-0'
                            : 'opacity-100'
                        }`}
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                      />
                    )}
                  </>
                );
              })()
            ) : null}
          </Link>

          {/* Compact Floating Round Add-to-Cart Button on narrow tiles (<250px) */}
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={isOutOfStock}
            title={isOutOfStock ? 'Out of Stock' : 'Add to Cart'}
            aria-label={isOutOfStock ? `${product.title} is out of stock` : `Add ${product.title} to cart`}
            className={`product-card-fab absolute bottom-2.5 right-2.5 z-10 w-9 h-9 rounded-full items-center justify-center ring-2 ring-white/95 transition-all duration-200 ${
              isOutOfStock
                ? 'bg-slate-200/95 text-slate-400 cursor-not-allowed shadow-sm'
                : 'bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] active:scale-95 text-white shadow-md'
            }`}
          >
            <svg
              className="w-[18px] h-[18px]"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"
              />
            </svg>
          </button>
        </div>

        {/* Dynamic Vehicle Fitment Verification Bar */}
        {fitment && (
          <div
            className={`px-3 sm:px-3.5 py-1.5 text-[11px] font-bold flex items-center gap-1.5 border-y ${
              fitment.status === 'fits'
                ? 'bg-[#EFF8E9] text-[#2E6B12] border-[#5CAA2E]/35'
                : 'bg-amber-50 text-amber-800 border-amber-200/80'
            }`}
          >
            <span className="truncate">{fitment.badgeText}</span>
          </div>
        )}

        {/* Product Content Block */}
        <div className="product-inner px-3 pb-3.5 pt-3 sm:px-4 sm:pb-4 sm:pt-3.5 flex flex-col flex-grow bg-white/95 z-10 relative border-t border-[#E8EEF5]">
          <div className="flex-grow">
            {/* Fixed 2-line Title */}
            <Link href={`/shop/${product.slug}`} className="block mb-2">
              <h2 className="font-heading text-[13.5px] sm:text-[14px] font-semibold text-[#0B1320] line-clamp-2 hover:text-[#C2002F] transition-colors leading-[1.35] h-[2.7em] overflow-hidden">
                {product.title}
              </h2>
            </Link>

            {/* Rating & Inventory Meta */}
            <div className="flex items-center justify-between gap-1.5 mb-2.5 sm:mb-3">
              <div className="flex items-center gap-1 min-w-0">
                <div className="flex text-[#D97706] shrink-0">
                  {[...Array(5)].map((_, i) => (
                    <svg
                      key={i}
                      className={`w-3.5 h-3.5 ${i < (product.rating || 5) ? 'fill-current' : 'text-slate-200'}`}
                      viewBox="0 0 20 20"
                    >
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                  ))}
                </div>
                <span className="text-[11px] text-[#475569] truncate">
                  ({product.reviews_count || 0})
                </span>
              </div>
              {!isOutOfStock && typeof product.stock_quantity === 'number' && product.stock_quantity > 0 && (
                <span className="text-[10px] font-semibold text-[#2E6B12] shrink-0">
                  {product.stock_quantity} ready
                </span>
              )}
            </div>
            {/* Brand / Main Subcategory (below rating stars) */}
            <div className="mb-2.5 sm:mb-3 min-h-[18px]">
              {product.brand_name ? (
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#334155] bg-[#E8EEF5] px-2 py-0.5 rounded-md truncate max-w-[55%]">
                  {product.brand_name}
                </span>
              ) : mainSubCategory ? (
                <Link
                  href={`/shop?category=${encodeURIComponent((mainSubCategory.slug || '').trim())}`}
                  title={mainSubCategory.name}
                  className="text-[10px] font-bold uppercase tracking-wider text-[#2E6B12] bg-[#EFF8E9] hover:bg-[#2E6B12] hover:text-white px-2 py-0.5 rounded-md truncate max-w-[60%] transition-colors"
                >
                  {mainSubCategory.name}
                </Link>
              ) : (
                <span />
              )}
            </div>
          </div>

          {/* Price + Right-Aligned Add to Cart Row (inline CTA shown only when card >= 250px) */}
          <div className="flex items-center justify-between gap-2 pt-1 mt-auto">
            <div className="flex flex-col min-w-0">
              <span className="font-heading text-[15px] sm:text-[17px] font-bold text-[#0B1320] leading-tight truncate">
                {convertPrice(product.price).formatted}
              </span>
              {product.compare_price && product.compare_price > product.price && (
                <span className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[11px] text-slate-400 line-through leading-tight truncate">
                    {convertPrice(product.compare_price).formatted}
                  </span>
                  {discountPercent > 0 && (
                    <span className="bg-[#ff003eeb] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0 leading-none">
                      -{discountPercent}%
                    </span>
                  )}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleAddToCart}
              disabled={isOutOfStock}
              aria-label={isOutOfStock ? 'Out of stock' : `Add ${product.title} to cart`}
              title={isOutOfStock ? 'Out of Stock' : 'Add to Cart'}
              className={`group/cta shrink-0 w-10 h-10 md:w-auto md:h-auto md:px-3 md:py-2 rounded-full md:rounded-lg flex items-center justify-center gap-1.5 whitespace-nowrap font-heading font-bold uppercase text-[11px] tracking-wider transition-all duration-200 ${
                isOutOfStock
                  ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                  : justAdded
                    ? 'bg-emerald-600 text-white scale-105 shadow-md'
                    : 'bg-[#ff003eeb] hover:bg-[#C2002F] hover:scale-[1.03] active:scale-95 active:bg-[#990025] text-white shadow-xs'
              }`}
            >
              {justAdded ? (
                <>
                  <svg className="w-[16px] h-[16px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                  <span className="hidden md:inline">Added!</span>
                </>
              ) : (
                <>
                  <svg className="w-[16px] h-[16px] transition-transform duration-200 group-hover/cta:translate-x-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="9" cy="20" r="1.5" />
                    <circle cx="18" cy="20" r="1.5" />
                    <path d="M2 3h3l2.6 12.4a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 7H6" />
                  </svg>
                  <span className="hidden md:inline">{isOutOfStock ? 'Out of Stock' : 'Add to Cart'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {modalVisible && (
        <QuickViewModal
          product={product}
          isAuthenticated={true}
          onClose={() => setModalVisible(false)}
        />
      )}
    </>
  );
};

export default ProductCardGrid;
