'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Product } from '@/types/types';
import { formatCurrency } from '@/helpers/common';
import { getPublicImageUrl } from '@/helpers/media';
import { useCart } from '@/context/CartContext';
import useToast from '@/hooks/useToast';

interface DealAndFeaturedSectionProps {
  dealProduct: Product | null;
  featuredProducts: Product[];
  timeLeft: {
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  };
}

const ProductHorizontalCard: React.FC<{ product: Product }> = ({ product }) => {
  const { dispatch } = useCart();
  const { showToast } = useToast();

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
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

  const discountPercent = product.compare_price
    ? Math.round(((product.compare_price - product.price) / product.compare_price) * 100)
    : 0;

  const imgUrl = product.images?.[0]?.image_path;
  const isAbsolute = imgUrl?.startsWith('http://') || imgUrl?.startsWith('https://') || imgUrl?.startsWith('/');
  const finalUrl = imgUrl ? (isAbsolute ? imgUrl : getPublicImageUrl('products', product.id, imgUrl)) : '/images/placeholder.jpg';

  return (
    <div className="flex h-full bg-white border border-gray-200 p-4 rounded-brand overflow-hidden hover:shadow-md transition-shadow">
      {/* Image Side */}
      <Link href={`/shop/${product.slug}`} className="relative w-1/3 min-w-[100px] flex-shrink-0">
        <div className="relative aspect-square">
          <Image src={finalUrl} alt={product.title} fill className="object-contain" sizes="(max-width: 768px) 33vw, 150px" />
        </div>
        {discountPercent > 0 && (
          <span className="absolute top-0 left-0 bg-red-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-sm">
            -{discountPercent}%
          </span>
        )}
        {product.stock_quantity === 0 && (
          <span className="absolute top-0 left-0 bg-orange-400 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-sm">
            OUT OF STOCK
          </span>
        )}
      </Link>

      {/* Content Side */}
      <div className="w-2/3 pl-4 flex flex-col justify-center">
        <Link href={`/shop/${product.slug}`}>
          <h3 className="text-sm font-semibold text-gray-800 hover:text-orange-600 line-clamp-2 leading-snug mb-1">
            {product.title}
          </h3>
        </Link>
        <div className="flex items-center gap-0.5 mb-2">
          {[...Array(5)].map((_, i) => (
            <span key={i} className={`text-xs ${i < (product.rating || 5) ? 'text-yellow-400' : 'text-gray-300'}`}>
              ★
            </span>
          ))}
          <span className="text-xs text-gray-500 ml-1">({product.reviews_count || 4})</span>
        </div>
        <div className="flex items-center gap-2 mb-2">
          {product.compare_price && (
            <span className="text-sm text-gray-400 line-through">
              {formatCurrency(product.compare_price)}
            </span>
          )}
          <span className="text-sm font-bold text-orange-600">
            {formatCurrency(product.price)}
          </span>
        </div>
        <button
          onClick={handleAddToCart}
          className="text-xs font-bold text-gray-800 hover:text-orange-600 uppercase tracking-wide text-left w-max"
          style={{ textDecoration: 'underline', textUnderlineOffset: '4px', textDecorationColor: '#d1d5db' }}
        >
          Add To Cart
        </button>
      </div>
    </div>
  );
};

const DealAndFeaturedSection: React.FC<DealAndFeaturedSectionProps> = ({ dealProduct, featuredProducts, timeLeft }) => {
  const { dispatch } = useCart();
  const { showToast } = useToast();

  const handleAddDealToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!dealProduct) return;
    dispatch({
      type: 'ADD_TO_CART',
      payload: {
        id: dealProduct.id,
        name: dealProduct.title,
        slug: dealProduct.slug,
        price: dealProduct.price,
        quantity: 1,
        image: dealProduct.images?.[0]?.image_path || '',
      },
    });
    showToast(`"${dealProduct.title}" added to cart!`, 'success');
  };

  const dealDiscount = dealProduct?.compare_price
    ? Math.round(((dealProduct.compare_price - dealProduct.price) / dealProduct.compare_price) * 100)
    : 0;

  const dealImg = dealProduct?.images?.[0]?.image_path;
  const dealImgIsAbs = dealImg?.startsWith('http://') || dealImg?.startsWith('https://') || dealImg?.startsWith('/');
  const finalDealImg = dealImg ? (dealImgIsAbs ? dealImg : getPublicImageUrl('products', dealProduct!.id, dealImg)) : '/images/placeholder.jpg';

  return (
    <section className="container mx-auto px-4 py-10 font-sans">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Column: Deal of the Week */}
        <div className="lg:col-span-4 xl:col-span-3 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl md:text-2xl font-bold text-gray-900 tracking-tight">Deal Of The Week</h2>
            <div className="flex gap-1">
              <button className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 hover:text-gray-900 hover:border-gray-400 transition-colors">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" /></svg>
              </button>
              <button className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 hover:text-gray-900 hover:border-gray-400 transition-colors">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" /></svg>
              </button>
            </div>
          </div>
          
          {dealProduct && (
            <div className="border-2 border-[#e05c0b] bg-white p-6 relative flex flex-col flex-1 rounded-brand overflow-hidden">
              {dealDiscount > 0 && (
                <span className="absolute top-4 left-4 z-10 bg-red-600 text-white text-xs font-bold px-2 py-0.5 rounded-sm">
                  -{dealDiscount}%
                </span>
              )}
              
              <Link href={`/shop/${dealProduct.slug}`} className="block relative aspect-square w-full mb-4 bg-white flex-1 min-h-[150px]">
                <Image src={finalDealImg} alt={dealProduct.title} fill className="object-contain p-4" sizes="(max-width: 768px) 100vw, 33vw" />
              </Link>
              
              <div className="text-center flex flex-col items-center mt-auto">
                <Link href={`/shop/${dealProduct.slug}`}>
                  <h3 className="text-sm font-semibold text-gray-800 hover:text-[#e05c0b] line-clamp-2 leading-snug mb-2">
                    {dealProduct.title}
                  </h3>
                </Link>
                
                <div className="flex items-center gap-0.5 mb-2">
                  {[...Array(5)].map((_, i) => (
                    <span key={i} className={`text-sm ${i < (dealProduct.rating || 5) ? 'text-yellow-400' : 'text-gray-300'}`}>
                      ★
                    </span>
                  ))}
                  <span className="text-xs text-gray-500 ml-1">({dealProduct.reviews_count || 4})</span>
                </div>
                
                <div className="flex items-center justify-center gap-2 mb-6">
                  {dealProduct.compare_price && (
                    <span className="text-base text-gray-400 line-through">
                      {formatCurrency(dealProduct.compare_price)}
                    </span>
                  )}
                  <span className="text-base font-bold text-[#e05c0b]">
                    {formatCurrency(dealProduct.price)}
                  </span>
                </div>
                
                {/* Countdown Timer */}
                <div className="flex justify-center gap-2 mb-6">
                  <div className="bg-gray-100 flex flex-col items-center justify-center w-[50px] h-[55px]">
                    <span className="text-sm font-bold text-gray-800 leading-none">{String(timeLeft.days).padStart(2, '0')}</span>
                    <span className="text-[9px] uppercase font-semibold text-gray-500 mt-1">Days</span>
                  </div>
                  <div className="bg-gray-100 flex flex-col items-center justify-center w-[50px] h-[55px]">
                    <span className="text-sm font-bold text-gray-800 leading-none">{String(timeLeft.hours).padStart(2, '0')}</span>
                    <span className="text-[9px] uppercase font-semibold text-gray-500 mt-1">Hrs</span>
                  </div>
                  <div className="bg-gray-100 flex flex-col items-center justify-center w-[50px] h-[55px]">
                    <span className="text-sm font-bold text-gray-800 leading-none">{String(timeLeft.minutes).padStart(2, '0')}</span>
                    <span className="text-[9px] uppercase font-semibold text-gray-500 mt-1">Min</span>
                  </div>
                  <div className="bg-gray-100 flex flex-col items-center justify-center w-[50px] h-[55px]">
                    <span className="text-sm font-bold text-red-500 leading-none">{String(timeLeft.seconds).padStart(2, '0')}</span>
                    <span className="text-[9px] uppercase font-semibold text-gray-500 mt-1">Sec</span>
                  </div>
                </div>
                
                <button
                  onClick={handleAddDealToCart}
                  className="bg-[#e05c0b] hover:bg-orange-700 text-white font-bold px-8 py-2.5 rounded-sm text-xs uppercase tracking-wider transition-colors"
                >
                  Add To Cart
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Featured Products */}
        <div className="lg:col-span-8 xl:col-span-9 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl md:text-2xl font-bold text-gray-900 tracking-tight">Featured Products</h2>
            <div className="flex gap-1">
              <button className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 hover:text-gray-900 hover:border-gray-400 transition-colors">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" /></svg>
              </button>
              <button className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 hover:text-gray-900 hover:border-gray-400 transition-colors">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" /></svg>
              </button>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6 flex-1">
            {featuredProducts.slice(0, 6).map((product) => (
              <ProductHorizontalCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default DealAndFeaturedSection;
