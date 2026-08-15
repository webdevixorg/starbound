'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Product } from '@/types/types';
import { formatCurrency } from '@/helpers/common';
import QuickViewModal from '@/components/Modals/QuickView';
import { getPublicImageUrl } from '@/helpers/media';
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';
import { useCart } from '@/context/CartContext';
import useToast from '@/hooks/useToast';


// Skeleton component for loading state
export const ProductCardGridSkeleton: React.FC<{
  count?: number;
}> = ({ count = 8 }) => {
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <div
          key={`skeleton-${index}`}
          className="product-card product-card-grid col-span-12 sm:col-span-12 md:col-span-6 lg:col-span-4 xl:col-span-3"
        >
          <div className="product-card border border-gray-200 relative overflow-hidden">
            {/* Skeleton Quick View Button */}
            <div className="product-card-quickview-btn opacity-30">
              <Skeleton circle width={32} height={32} />
            </div>

            {/* Skeleton Wishlist Button */}
            <div className="product-card-actions-list top-8 opacity-30">
              <Skeleton circle width={32} height={32} />
            </div>

            {/* Skeleton Image */}
            <div className="relative w-full aspect-[4/3] sm:aspect-[3/2] md:aspect-[16/9] lg:aspect-[4/3] overflow-hidden rounded-lg shadow-sm">
              <Skeleton height="100%" />
            </div>

            {/* Skeleton Product Details */}
            <div className="product-inner p-4 space-y-3">
              {/* Skeleton Title */}
              <div className="space-y-2">
                <Skeleton count={2} />
              </div>

              {/* Skeleton Price and Button */}
              <div className="flex justify-between items-center">
                <Skeleton width={80} height={24} />
                <Skeleton width={96} height={32} />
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
      {/* Page Header Skeleton */}
      <div className="mb-8 space-y-4">
        <Skeleton width={256} height={32} />
        <Skeleton width={384} height={16} />
      </div>

      <div className="flex gap-8">
        {/* Sidebar Filters Skeleton */}
        {showFilters && (
          <div className="w-64 space-y-6">
            {/* Filter sections */}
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

        {/* Product Grid Skeleton */}
        <div className="flex-1">
          {/* Sort/View Options Skeleton */}
          <div className="flex justify-between items-center mb-6">
            <Skeleton width={160} height={24} />
            <div className="flex gap-2">
              <Skeleton width={96} height={32} />
              <Skeleton width={80} height={32} />
            </div>
          </div>

          {/* Products Grid */}
          <div className="grid grid-cols-12 gap-6">
            <ProductCardGridSkeleton count={totalProducts} />
          </div>

          {/* Pagination Skeleton */}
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
}> = ({ product, index = 0, className = '', variant = 'grid' }) => {
  const [modalVisible, setModalVisible] = useState<boolean>(false);
  const { dispatch } = useCart();
  const { showToast } = useToast();

  const hasSecondImage = product.images && product.images.length > 1;

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dispatch({
      type: 'ADD_TO_CART',
      payload: {
        id: product.id,
        name: product.title,
        price: product.price,
        quantity: 1,
        image: product.images[0]?.image_path || '',
      },
    });
    showToast(`"${product.title}" added to cart!`, 'success');
  };

  // Calculate discount percentage
  const discountPercent = product.compare_price 
    ? Math.round(((product.compare_price - product.price) / product.compare_price) * 100)
    : 0;

  if (variant === 'list-small') {
    return (
      <div
        className={`product-card flex h-full bg-white overflow-hidden border border-gray-100 rounded-3xl p-3 hover:shadow-lg transition-all duration-300 ${className}`}
      >
        <div className="relative w-1/3 min-w-[80px] bg-white group rounded-2xl overflow-hidden">
          <Link href={`/shop/${product.slug}`} className="block h-full">
            {product.images && product.images.length > 0 ? (
              (() => {
                const imgUrl = product.images[0].image_path;
                const isAbsolute = imgUrl.startsWith('http://') || imgUrl.startsWith('https://') || imgUrl.startsWith('/');
                const finalUrl = isAbsolute ? imgUrl : getPublicImageUrl('products', product.id, imgUrl);
                
                return (<Image
                  src={finalUrl}
                  alt={product.title || 'Product'}
                  fill
                  className="object-contain transition-transform duration-500 group-hover:scale-110"
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                />);
              })()
            ) : null}
          </Link>
        </div>

        <div className="w-2/3 pl-4 flex flex-col justify-center">
          <Link href={`/shop/${product.slug}`} className="block mb-1">
            <h2 className="text-xs font-black text-gray-900 uppercase line-clamp-2 hover:text-orange-600 transition-colors">
              {product.title}
            </h2>
          </Link>

          <div className="mb-1">
            <div className="flex items-center gap-0.5">
              {[...Array(5)].map((_, i) => (
                <span
                  key={i}
                  className={`text-[10px] ${i < (product.rating || 5) ? 'text-yellow-400' : 'text-gray-200'}`}
                >
                  Ôÿà
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-sm font-black text-orange-600">
              {formatCurrency(product.price)}
            </span>
            {product.compare_price && (
              <span className="text-[10px] text-gray-400 line-through">
                {formatCurrency(product.compare_price)}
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
      className={`product-card product-card-grid group/card h-full flex flex-col bg-white border border-gray-200 rounded-brand overflow-hidden hover:border-[#e05c0b] hover:shadow-md transition-all duration-500 relative ${className}`}
    >
      {/* Badges Container */}
      <div className="absolute top-4 left-4 z-10 flex flex-col gap-1.5 pointer-events-none select-none">
        {discountPercent > 0 && (
          <span className="bg-red-600 text-white text-[10px] font-black uppercase px-2 py-0.5 rounded-md shadow-sm">
            -{discountPercent}%
          </span>
        )}
        {product.id === 9999 || index === 0 ? (
          <span className="bg-[#4caf50] text-white text-[10px] font-black uppercase px-2 py-0.5 rounded-md shadow-sm">
            NEW
          </span>
        ) : null}
      </div>

      <div className="absolute top-4 right-4 z-10 flex flex-col gap-2 opacity-0 translate-x-2 group-hover/card:opacity-100 group-hover/card:translate-x-0 transition-all duration-300">
        <button
          type="button"
          className="w-8 h-8 rounded-full bg-white border border-gray-100 shadow-md hover:bg-orange-600 hover:text-white flex items-center justify-center text-gray-600 transition-colors"
          title="Add to Wishlist"
          aria-label="Add to Wishlist"
        >
          <svg className="w-4 h-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
          </svg>
        </button>
        <button
          type="button"
          className="w-8 h-8 rounded-full bg-white border border-gray-100 shadow-md hover:bg-orange-600 hover:text-white flex items-center justify-center text-gray-600 transition-colors"
          title="Add to Compare"
          aria-label="Add to Compare"
        >
          <svg className="w-4 h-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => setModalVisible(true)}
          className="w-8 h-8 rounded-full bg-white border border-gray-100 shadow-md hover:bg-orange-600 hover:text-white flex items-center justify-center text-gray-600 transition-colors"
          title="Quick View"
          aria-label="Quick View"
        >
          <svg className="w-4 h-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
          </svg>
        </button>
      </div>

      {/* Image container */}
      <div className="relative w-full aspect-square overflow-hidden bg-white p-4">
        <Link href={`/shop/${product.slug}`} className="block relative w-full h-full">
          {product.images && product.images.length > 1 ? (
            (() => {
              const img1 = product.images[0].image_path;
              const isAbs1 = img1.startsWith('http://') || img1.startsWith('https://') || img1.startsWith('/');
              const finalUrl1 = isAbs1 ? img1 : getPublicImageUrl('products', product.id, img1);
              
              const img2 = product.images[1].image_path;
              const isAbs2 = img2.startsWith('http://') || img2.startsWith('https://') || img2.startsWith('/');
              const finalUrl2 = isAbs2 ? img2 : getPublicImageUrl('products', product.id, img2);
              
              return (
                <>
                  {hasSecondImage && (
                    <Image
                      src={finalUrl2}
                      alt={`${product.title} - Alternate`}
                      fill
                      className="object-contain p-4 transition-opacity duration-500 ease-in-out opacity-0 group-hover/card:opacity-100"
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    />
                  )}
                  <Image
                    src={finalUrl1}
                    alt={product.title || 'Product'}
                    fill
                    className={`object-contain p-4 transition-opacity duration-500 ease-in-out ${
                      hasSecondImage ? 'opacity-100 group-hover/card:opacity-0' : 'opacity-100'
                    }`}
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                  />
                </>
              );
            })()
          ) : null}
        </Link>
        {/* Mock Countdown Timer for Discounted Products */}
        {discountPercent > 0 && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-white/95 backdrop-blur-sm shadow-md rounded-lg p-1.5 px-3 whitespace-nowrap z-20 pointer-events-none">
             <div className="flex flex-col items-center justify-center min-w-[28px]">
                <span className="text-[11px] font-black text-gray-900 leading-none">439</span>
                <span className="text-[7px] font-bold uppercase text-gray-500 mt-0.5">Days</span>
             </div>
             <span className="text-gray-300 text-xs">:</span>
             <div className="flex flex-col items-center justify-center min-w-[28px]">
                <span className="text-[11px] font-black text-gray-900 leading-none">10</span>
                <span className="text-[7px] font-bold uppercase text-gray-500 mt-0.5">Hrs</span>
             </div>
             <span className="text-gray-300 text-xs">:</span>
             <div className="flex flex-col items-center justify-center min-w-[28px]">
                <span className="text-[11px] font-black text-gray-900 leading-none">12</span>
                <span className="text-[7px] font-bold uppercase text-gray-500 mt-0.5">Min</span>
             </div>
             <span className="text-gray-300 text-xs">:</span>
             <div className="flex flex-col items-center justify-center min-w-[28px]">
                <span className="text-[11px] font-black text-red-500 leading-none">36</span>
                <span className="text-[7px] font-bold uppercase text-gray-500 mt-0.5">Sec</span>
             </div>
          </div>
        )}
      </div>

      {/* Product Content Block */}
      <div className="product-inner p-5 flex flex-col flex-grow bg-white z-10 relative">
        <div className="flex-grow">
          {/* Categories */}
          <div className="product-tags mb-1.5 flex flex-wrap gap-1">
            {product.categories && product.categories.length > 0 ? (
              product.categories.slice(0, 1).map((category, idx) => (
                <Link
                  key={idx}
                  href={`/shop?category=${category.slug}`}
                  className="text-[9px] uppercase tracking-wider font-extrabold text-orange-600 hover:underline"
                >
                  {category.name}
                </Link>
              ))
            ) : (
              <span className="text-[9px] uppercase tracking-wider font-extrabold text-gray-400">
                General
              </span>
            )}
          </div>

          {/* Title */}
          <Link href={`/shop/${product.slug}`} className="block mb-2">
            <h2 className="text-[13px] font-bold text-gray-800 line-clamp-2 hover:text-orange-500 transition-colors leading-relaxed min-h-[2.5rem]">
              {product.title}
            </h2>
          </Link>

          {/* Rating */}
          <div className="flex items-center gap-1 mb-2.5">
            <div className="flex text-[#e05c0b]">
              {[...Array(5)].map((_, i) => (
                <svg
                  key={i}
                  className={`w-3.5 h-3.5 ${i < (product.rating || 5) ? 'fill-current' : 'text-gray-300'}`}
                  viewBox="0 0 20 20"
                >
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                </svg>
              ))}
            </div>
            <span className="text-[10px] font-bold text-gray-400">
              ({product.reviews_count || 0})
            </span>
          </div>

          {/* Price */}
          <div className="flex items-baseline gap-2 mb-4">
            <span className="text-lg font-bold text-[#e05c0b]">
              {formatCurrency(product.price)}
            </span>
            {product.compare_price && (
              <span className="text-[13px] text-gray-400 line-through">
                {formatCurrency(product.compare_price)}
              </span>
            )}
          </div>
        </div>

        {/* Add to Cart wide button */}
        <button
          type="button"
          onClick={handleAddToCart}
          className="w-full bg-surface-muted text-gray-900 hover:bg-[#e05c0b] hover:text-white transition-colors duration-300 font-bold uppercase text-[11px] tracking-widest py-3.5 flex items-center justify-center gap-2 mt-auto"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
          </svg>
          Add to Cart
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

