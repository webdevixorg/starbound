'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';
import { Product } from '@/types/types';
import { stripHtmlTags } from '@/helpers/common';
import QuickViewModal from '@/components/Modals/QuickView';
import { getPublicImageUrl } from '@/helpers/media';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import { useSelectedVehicle } from '@/context/VehicleContext';
import { evaluateProductFitment } from '@/config/brand';
import useToast from '@/hooks/useToast';

const MAX_VISIBLE_CATEGORIES = 3;

export const ProductCardListSkeleton: React.FC<{ count?: number }> = ({
  count = 6,
}) => {
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <li
          key={`list-skeleton-${index}`}
          className="list-none flex bg-white/85 backdrop-blur-md border border-[#DCE3EC] rounded-xl shadow-glass overflow-hidden"
        >
          {/* Compact Horizontal Image Skeleton matching Fast-Moving Maintenance Essentials */}
          <div className="w-[116px] sm:w-[152px] md:w-[176px] shrink-0 bg-white">
            <div className="h-full min-h-[128px] sm:min-h-[144px]">
              <Skeleton height="100%" borderRadius={0} containerClassName="block w-full h-full leading-none" />
            </div>
          </div>
          {/* Content Skeleton */}
          <div className="flex-1 p-3.5 sm:p-4 flex flex-col justify-between min-w-0">
            <div>
              <Skeleton height={18} width="72%" className="mb-1.5" />
              <div className="flex items-center gap-2 mb-2">
                <Skeleton width={70} height={12} />
                <Skeleton width={82} height={12} />
              </div>
              <Skeleton height={13} width="88%" className="mb-2" />
              <div className="flex items-center gap-2.5 mb-2">
                <Skeleton width={96} height={20} />
                <Skeleton width={64} height={14} />
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Skeleton width={64} height={18} borderRadius="0.375rem" />
                <Skeleton width={76} height={18} borderRadius="0.375rem" />
              </div>
            </div>
            <div className="mt-2.5 pt-2 border-t border-[#E8EEF5] flex items-center justify-between">
              <Skeleton height={18} width={104} />
              <Skeleton height={16} width={84} />
            </div>
          </div>
        </li>
      ))}
    </>
  );
};

const ProductCardList: React.FC<{ product: Product }> = ({ product }) => {
  const [modalVisible, setModalVisible] = useState<boolean>(false);
  const [showAllCategories, setShowAllCategories] = useState<boolean>(false);

  const { dispatch } = useCart();
  const { wishlist, addToWishlist, removeFromWishlist } = useWishlist();
  const { convertPrice } = useSiteSettings();
  const { selectedVehicle } = useSelectedVehicle();
  const { showToast } = useToast();

  const isOutOfStock = product.in_stock === false || product.stock_quantity === 0;
  const isInWishlist = wishlist.some((item) => item.product.id === product.id);
  const fitment = evaluateProductFitment(product, selectedVehicle);

  const comparePrice =
    product.compare_price && product.compare_price > product.price
      ? product.compare_price
      : product.sale_price && product.sale_price > product.price
        ? product.sale_price
        : 0;

  const discountPercent =
    comparePrice > product.price
      ? Math.round(((comparePrice - product.price) / comparePrice) * 100)
      : 0;

  // Filter out generic root labels (e.g., "Auto Parts") and deduplicate
  const cleanedCategories = (() => {
    const raw = product.categories || [];
    const seen = new Set<string>();
    const filtered = raw.filter((cat) => {
      const label = (cat?.name || cat?.slug || '').trim();
      if (!label) return false;
      const normalized = label.toLowerCase().replace(/\s+/g, '');
      if (normalized.includes('autopart')) return false;
      if (seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });
    return filtered.length > 0 ? filtered : raw.filter((cat) => Boolean(cat?.name || cat?.slug));
  })();

  const visibleCategories = showAllCategories
    ? cleanedCategories
    : cleanedCategories.slice(0, MAX_VISIBLE_CATEGORIES);
  const hiddenCategoryCount = Math.max(0, cleanedCategories.length - MAX_VISIBLE_CATEGORIES);

  const rawImg = product.images?.[0]?.image_path;
  const isAbsolute =
    rawImg?.startsWith('http://') || rawImg?.startsWith('https://') || rawImg?.startsWith('/');
  const finalImgUrl = rawImg
    ? isAbsolute
      ? rawImg
      : getPublicImageUrl('products', product.id, rawImg)
    : '/images/placeholder.jpg';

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

  const handleToggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isInWishlist) {
      const existing = wishlist.find((item) => item.product.id === product.id);
      if (existing) {
        removeFromWishlist(existing.id.toString());
        showToast(`"${product.title}" removed from wishlist.`, 'info');
      }
    } else {
      addToWishlist(product.id);
      showToast(`"${product.title}" added to wishlist!`, 'success');
    }
  };

  const cleanDescription = product.short_description
    ? stripHtmlTags(product.short_description).trim()
    : '';

  return (
    <>
      <li className="list-none product-card product-card-list group/list relative flex bg-white/85 backdrop-blur-md border border-[#DCE3EC] rounded-xl overflow-hidden shadow-glass hover:shadow-glass-hover hover:border-[#FF003E]/55 transition-all duration-300">
        {/* Top-Right Compact Utility Actions */}
        <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleWishlist}
            title={isInWishlist ? 'Remove from Wishlist' : 'Add to Wishlist'}
            aria-label={isInWishlist ? 'Remove from Wishlist' : 'Add to Wishlist'}
            className={`w-7 h-7 rounded-full border backdrop-blur-md flex items-center justify-center transition-colors shadow-xs ${
              isInWishlist
                ? 'bg-[#FFF0F3] border-[#FF003E]/40 text-[#C2002F]'
                : 'bg-white/95 border-[#DCE3EC] text-[#475569] hover:bg-[#FFF0F3] hover:border-[#FF003E]/40 hover:text-[#C2002F]'
            }`}
          >
            <svg
              className="w-3.5 h-3.5"
              aria-hidden="true"
              fill={isInWishlist ? 'currentColor' : 'none'}
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
              />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => setModalVisible(true)}
            title="Quick View"
            aria-label="Quick View"
            className="w-7 h-7 rounded-full bg-white/95 backdrop-blur-md border border-[#DCE3EC] text-[#475569] hover:bg-[#ff003eeb] hover:border-[#ff003eeb] hover:text-white flex items-center justify-center transition-colors shadow-xs"
          >
            <svg
              className="w-3.5 h-3.5"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
              />
            </svg>
          </button>
        </div>

        {/* Image Side — Matching Fast-Moving Maintenance Essentials */}
        <Link
          href={`/shop/${product.slug}`}
          className="relative w-[116px] sm:w-[152px] md:w-[176px] shrink-0 bg-white overflow-hidden"
        >
          <div className="relative w-full h-full min-h-[128px] sm:min-h-[144px]">
            <Image
              src={finalImgUrl}
              alt={product.title || 'Product Image'}
              fill
              className="object-cover transition-transform duration-500 group-hover/list:scale-105"
              sizes="(max-width: 640px) 116px, (max-width: 768px) 152px, 176px"
            />
          </div>

          <div className="absolute top-1.5 left-1.5 z-10 flex flex-col gap-1 pointer-events-none select-none">
            {discountPercent > 0 && (
              <span className="bg-[#ff003eeb] text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow-xs w-fit">
                -{discountPercent}%
              </span>
            )}
            {isOutOfStock && (
              <span className="bg-slate-700 text-white text-[10px] font-bold uppercase px-1.5 py-0.5 rounded shadow-xs w-fit">
                OUT OF STOCK
              </span>
            )}
          </div>
        </Link>

        {/* Content Side — Fast-Moving Maintenance Essentials Hierarchy */}
        <div className="flex-1 p-3.5 sm:p-4 flex flex-col justify-between min-w-0">
          <div>
            {/* Title */}
            <Link href={`/shop/${product.slug}`} className="block pr-16">
              <h2 className="font-heading text-sm sm:text-[15px] font-semibold text-[#0B1320] hover:text-[#C2002F] line-clamp-2 leading-snug transition-colors">
                {product.title || 'Untitled Product'}
              </h2>
            </Link>

            {/* SKU, Rating & Optional Fitment Row */}
            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
              {product.sku && (
                <span
                  className="font-mono text-[10px] sm:text-[11px] text-[#475569] truncate"
                  title={`Part # / SKU: ${product.sku}`}
                >
                  {product.sku}
                </span>
              )}
              <div className="flex items-center gap-0.5">
                {[...Array(5)].map((_, i) => (
                  <span
                    key={i}
                    className={`text-xs leading-none ${
                      i < (product.rating || 5) ? 'text-[#D97706]' : 'text-slate-300'
                    }`}
                  >
                    ★
                  </span>
                ))}
                <span className="text-[11px] text-[#475569] ml-1">
                  ({product.reviews_count || 0})
                </span>
              </div>
              {fitment && (
                <span
                  className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold border ${
                    fitment.status === 'fits'
                      ? 'bg-[#EFF8E9] text-[#2E6B12] border-[#5CAA2E]/35'
                      : 'bg-amber-50 text-amber-800 border-amber-200/80'
                  }`}
                >
                  {fitment.badgeText}
                </span>
              )}
            </div>

            {/* Short Description */}
            {cleanDescription && (
              <p className="text-xs text-[#475569] mt-1.5 line-clamp-1 sm:line-clamp-2 leading-relaxed">
                {cleanDescription}
              </p>
            )}

            {/* Price & Stock Status Row */}
            <div className="mt-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <span className="font-heading text-[15px] sm:text-base font-bold text-[#0B1320]">
                {product.price ? convertPrice(product.price).formatted : 'Contact for Price'}
              </span>
              {comparePrice > product.price && (
                <span className="text-xs text-slate-400 line-through">
                  {convertPrice(comparePrice).formatted}
                </span>
              )}
              {isOutOfStock ? (
                <span className="text-[11px] font-semibold text-[#B91C1C]">
                  Out of Stock
                </span>
              ) : typeof product.stock_quantity === 'number' && product.stock_quantity > 0 ? (
                <span className="text-[11px] font-semibold text-[#2E6B12]">
                  ✓ In Stock ({product.stock_quantity})
                </span>
              ) : (
                <span className="text-[11px] font-semibold text-[#2E6B12]">
                  ✓ In Stock
                </span>
              )}
            </div>

            {/* Compact Category Tags — Relocated Below Price & Stock */}
            {cleanedCategories.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {visibleCategories.map((category, index) => {
                  const label = category.name || category.slug;
                  const slug = (category.slug || '').trim();
                  const key = `${product.id}-cat-${category.id || slug || label || index}`;

                  return slug ? (
                    <Link
                      key={key}
                      href={`/shop?category=${encodeURIComponent(slug)}`}
                      className="text-[10px] sm:text-[11px] font-medium bg-[#F4F7FB] hover:bg-[#FFF0F3] text-[#475569] hover:text-[#C2002F] border border-[#DCE3EC] hover:border-[#FF003E]/30 px-2 py-0.5 rounded-md transition-colors truncate max-w-[160px]"
                    >
                      {label}
                    </Link>
                  ) : (
                    <span
                      key={key}
                      className="text-[10px] sm:text-[11px] font-medium bg-[#F4F7FB] text-[#475569] border border-[#DCE3EC] px-2 py-0.5 rounded-md truncate max-w-[160px]"
                    >
                      {label}
                    </span>
                  );
                })}
                {hiddenCategoryCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowAllCategories((prev) => !prev)}
                    className="text-[10px] sm:text-[11px] font-semibold text-[#475569] hover:text-[#C2002F] bg-white border border-dashed border-[#CBD5E1] hover:border-[#FF003E]/40 px-2 py-0.5 rounded-md transition-colors"
                  >
                    {showAllCategories ? 'Show less' : `+${hiddenCategoryCount} more`}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Bottom Action Row — Matching Fast-Moving Maintenance Essentials */}
          <div className="mt-2.5 pt-2 border-t border-[#E8EEF5] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={isOutOfStock}
              className={`text-xs font-heading font-bold uppercase tracking-wide text-left w-max transition-colors ${
                isOutOfStock
                  ? 'text-slate-400 cursor-not-allowed'
                  : 'text-[#C2002F] hover:text-[#990025]'
              }`}
            >
              {isOutOfStock ? 'Out of Stock' : '+ Add To Cart'}
            </button>

            <Link
              href={`/shop/${product.slug}`}
              className="text-xs font-semibold text-[#475569] hover:text-[#0B1320] transition-colors shrink-0"
            >
              View Details →
            </Link>
          </div>
        </div>
      </li>

      {/* Modal */}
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

export default ProductCardList;
