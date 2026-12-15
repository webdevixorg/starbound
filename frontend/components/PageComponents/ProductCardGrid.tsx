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
          <div className="product-card h-full flex flex-col bg-white border border-[#E2E8F0] rounded-lg relative overflow-hidden">
            {/* Skeleton Image */}
            <div className="relative w-full aspect-square overflow-hidden bg-[#F8FAFC] p-4">
              <Skeleton height="100%" borderRadius="0.5rem" />
            </div>

            {/* Skeleton Product Details */}
            <div className="product-inner p-4 space-y-3 flex-1 flex flex-col justify-between">
              <div className="space-y-2">
                <Skeleton height={16} />
                <Skeleton height={16} width="75%" />
              </div>
              <div className="flex justify-between items-center pt-2">
                <Skeleton width={80} height={24} />
                <Skeleton width={90} height={32} borderRadius="0.5rem" />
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

  const isOutOfStock = product.in_stock === false || product.stock_quantity === 0;
  const isLowStock = !isOutOfStock && typeof product.stock_quantity === 'number' && product.stock_quantity > 0 && product.stock_quantity <= 5;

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
        className={`product-card flex h-full bg-white overflow-hidden border border-[#E2E8F0] rounded-xl p-3 hover:shadow-md hover:border-[#0F172A]/30 transition-all duration-300 ${className}`}
      >
        <div className="relative w-1/3 min-w-[80px] bg-[#F8FAFC] group rounded-lg overflow-hidden">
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
                    className="object-contain p-1 transition-transform duration-500 group-hover:scale-105"
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                  />
                ) : null;
              })()
            ) : null}
          </Link>
        </div>

        <div className="w-2/3 pl-3.5 flex flex-col justify-center min-w-0">
          <Link href={`/shop/${product.slug}`} className="block mb-1">
            <h2 className="font-heading text-xs font-bold text-[#0F172A] line-clamp-2 hover:text-[#DC2626] transition-colors leading-snug">
              {product.title}
            </h2>
          </Link>

          {product.sku && (
            <span className="font-mono text-[10px] text-[#475569] truncate mb-1">
              {product.sku}
            </span>
          )}

          <div className="mb-1">
            <div className="flex items-center gap-0.5">
              {[...Array(5)].map((_, i) => (
                <span
                  key={i}
                  className={`text-[11px] leading-none ${i < (product.rating || 5) ? 'text-[#F59E0B]' : 'text-slate-200'}`}
                >
                  ★
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-sm font-bold text-[#0F172A]">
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
    <div
      key={product.id}
      className={`product-card product-card-grid group/card h-full flex flex-col bg-white border border-[#E2E8F0] rounded-lg overflow-hidden hover:border-[#0F172A]/40 hover:shadow-lg transition-all duration-300 relative ${className}`}
    >
      {/* Top-Left Badges (Discount + Stock Status) */}
      <div className="absolute top-3 left-3 z-10 flex flex-col gap-1.5 pointer-events-none select-none">
        {discountPercent > 0 && (
          <span className="bg-[#DC2626] text-white text-[10px] font-bold uppercase px-2 py-0.5 rounded shadow-sm w-fit">
            -{discountPercent}%
          </span>
        )}
        {isOutOfStock ? (
          <span className="bg-slate-800 text-white text-[10px] font-bold uppercase px-2 py-0.5 rounded shadow-sm w-fit">
            Out of Stock
          </span>
        ) : isLowStock ? (
          <span className="bg-[#F59E0B] text-white text-[10px] font-bold uppercase px-2 py-0.5 rounded shadow-sm w-fit">
            Only {product.stock_quantity} Left
          </span>
        ) : (
          <span className="bg-[#059669]/10 text-[#059669] border border-[#059669]/25 text-[10px] font-bold uppercase px-2 py-0.5 rounded w-fit">
            In Stock
          </span>
        )}
      </div>

      {/* Hover Quick Actions */}
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-2 opacity-0 translate-x-2 group-hover/card:opacity-100 group-hover/card:translate-x-0 transition-all duration-300">
        <button
          type="button"
          onClick={() => setModalVisible(true)}
          className="w-8 h-8 rounded-full bg-white border border-[#E2E8F0] shadow-sm hover:bg-[#0F172A] hover:text-white flex items-center justify-center text-[#475569] transition-colors"
          title="Quick View"
          aria-label="Quick View"
        >
          <svg className="w-4 h-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
          </svg>
        </button>
      </div>

      {/* Image Container — Clean white/off-white backdrop, NO artificial countdown timer */}
      <div className="relative w-full aspect-square overflow-hidden bg-[#F8FAFC] p-5">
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
                      className="object-contain p-2 transition-opacity duration-500 ease-in-out opacity-0 group-hover/card:opacity-100"
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    />
                  )}
                  {finalUrl1 && (
                    <Image
                      src={finalUrl1}
                      alt={product.title || 'Product'}
                      fill
                      className={`object-contain p-2 transition-opacity duration-500 ease-in-out ${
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
      </div>

      {/* Dynamic Vehicle Fitment Verification Bar */}
      {fitment && (
        <div
          className={`px-3.5 py-1.5 text-[11px] font-bold flex items-center gap-1.5 border-y ${
            fitment.status === 'fits'
              ? 'bg-[#059669]/10 text-[#059669] border-[#059669]/20'
              : 'bg-[#F59E0B]/10 text-amber-800 border-[#F59E0B]/25'
          }`}
        >
          <span className="truncate">{fitment.badgeText}</span>
        </div>
      )}

      {/* Product Content Block */}
      <div className="product-inner px-4 pb-4 pt-3.5 flex flex-col flex-grow bg-white z-10 relative border-t border-[#E2E8F0]">
        <div className="flex-grow">
          {/* Brand Tag & OEM / SKU Code in JetBrains Mono */}
          <div className="flex items-center justify-between gap-2 mb-1.5 min-h-[18px]">
            {product.brand_name ? (
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#475569] bg-slate-100 px-1.5 py-0.5 rounded truncate max-w-[55%]">
                {product.brand_name}
              </span>
            ) : (
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#059669] bg-emerald-50 px-1.5 py-0.5 rounded">
                OEM Genuine
              </span>
            )}
            {product.sku && (
              <span
                className="font-mono text-[10px] font-medium text-[#475569] truncate"
                title={`Part # / SKU: ${product.sku}`}
              >
                {product.sku}
              </span>
            )}
          </div>

          {/* Fixed 2-line Title */}
          <Link href={`/shop/${product.slug}`} className="block mb-2">
            <h2 className="font-heading text-[14px] font-semibold text-[#0F172A] line-clamp-2 hover:text-[#DC2626] transition-colors leading-[1.35] h-[2.7em] overflow-hidden">
              {product.title}
            </h2>
          </Link>

          {/* Rating & Inventory Meta */}
          <div className="flex items-center justify-between gap-1.5 mb-3">
            <div className="flex items-center gap-1">
              <div className="flex text-[#F59E0B]">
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
              <span className="text-[11px] text-[#475569]">
                ({product.reviews_count || 0})
              </span>
            </div>
            {!isOutOfStock && typeof product.stock_quantity === 'number' && product.stock_quantity > 0 && (
              <span className="text-[10px] font-semibold text-[#059669]">
                {product.stock_quantity} ready
              </span>
            )}
          </div>

          {/* Uniform Bold LKR Pricing */}
          <div className="flex items-baseline gap-2 mb-3.5">
            <span className="font-heading text-[17px] font-bold text-[#0F172A]">
              {convertPrice(product.price).formatted}
            </span>
            {product.compare_price && product.compare_price > product.price && (
              <span className="text-[12px] text-slate-400 line-through">
                {convertPrice(product.compare_price).formatted}
              </span>
            )}
          </div>
        </div>

        {/* Performance Red Add to Cart CTA */}
        <button
          type="button"
          onClick={handleAddToCart}
          disabled={isOutOfStock}
          className={`w-full transition-colors duration-200 font-heading font-bold uppercase text-[12px] tracking-wider py-2.5 rounded-md flex items-center justify-center mt-auto ${
            isOutOfStock
              ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
              : 'bg-[#DC2626] hover:bg-red-700 text-white shadow-sm'
          }`}
        >
          {isOutOfStock ? 'Out of Stock' : 'Add to Cart'}
        </button>
      </div>

      {modalVisible && (
        <QuickViewModal
          product={product}
          isAuthenticated={true}
          onClose={() => setModalVisible(false)}
        />
      )}
    </div>
  );
};

export default ProductCardGrid;
