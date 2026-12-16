'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Product } from '@/types/types';
import { getPublicImageUrl } from '@/helpers/media';
import { useCart } from '@/context/CartContext';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import useToast from '@/hooks/useToast';

interface DealAndFeaturedSectionProps {
  dealProduct: Product | null;
  featuredProducts: Product[];
  timeLeft?: {
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  };
}

const ProductHorizontalCard: React.FC<{ product: Product }> = ({ product }) => {
  const { dispatch } = useCart();
  const { showToast } = useToast();
  const { convertPrice } = useSiteSettings();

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

  const discountPercent =
    product.compare_price && product.compare_price > product.price
      ? Math.round(((product.compare_price - product.price) / product.compare_price) * 100)
      : 0;

  const imgUrl = product.images?.[0]?.image_path;
  const isAbsolute =
    imgUrl?.startsWith('http://') || imgUrl?.startsWith('https://') || imgUrl?.startsWith('/');
  const finalUrl = imgUrl
    ? isAbsolute
      ? imgUrl
      : getPublicImageUrl('products', product.id, imgUrl)
    : '/images/placeholder.jpg';

  return (
    <div className="flex h-full bg-white/85 backdrop-blur-md border border-[#DCE3EC] p-4 rounded-xl overflow-hidden shadow-glass hover:shadow-glass-hover hover:border-[#FF003E]/55 transition-all">
      {/* Image Side */}
      <Link href={`/shop/${product.slug}`} className="relative w-1/3 min-w-[96px] flex-shrink-0 bg-[#F4F7FB] rounded-lg border border-slate-100">
        <div className="relative aspect-square">
          <Image src={finalUrl} alt={product.title} fill className="object-contain p-1.5" sizes="(max-width: 768px) 33vw, 150px" />
        </div>
        {discountPercent > 0 && (
          <span className="absolute top-1 left-1 bg-[#ff003eeb] text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
            -{discountPercent}%
          </span>
        )}
        {product.stock_quantity === 0 && (
          <span className="absolute top-1 left-1 bg-slate-700 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
            OUT OF STOCK
          </span>
        )}
      </Link>

      {/* Content Side */}
      <div className="w-2/3 pl-4 flex flex-col justify-center min-w-0">
        <Link href={`/shop/${product.slug}`}>
          <h3 className="font-heading text-sm font-semibold text-[#0B1320] hover:text-[#C2002F] line-clamp-2 leading-snug mb-1 transition-colors">
            {product.title}
          </h3>
        </Link>
        {product.sku && (
          <span className="font-mono text-[10px] text-[#475569] truncate mb-1">
            {product.sku}
          </span>
        )}
        <div className="flex items-center gap-0.5 mb-2">
          {[...Array(5)].map((_, i) => (
            <span key={i} className={`text-xs ${i < (product.rating || 5) ? 'text-[#D97706]' : 'text-slate-300'}`}>
              ★
            </span>
          ))}
          <span className="text-xs text-[#475569] ml-1">({product.reviews_count || 0})</span>
        </div>
        <div className="flex items-center gap-2 mb-2">
          <span className="font-heading text-sm font-bold text-[#0B1320]">
            {convertPrice(product.price).formatted}
          </span>
          {product.compare_price && product.compare_price > product.price && (
            <span className="text-xs text-slate-400 line-through">
              {convertPrice(product.compare_price).formatted}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleAddToCart}
          className="text-xs font-bold text-[#C2002F] hover:text-[#990025] uppercase tracking-wide text-left w-max transition-colors"
        >
          + Add To Cart
        </button>
      </div>
    </div>
  );
};

const DealAndFeaturedSection: React.FC<DealAndFeaturedSectionProps> = ({
  dealProduct,
  featuredProducts,
}) => {
  const { dispatch } = useCart();
  const { showToast } = useToast();
  const { convertPrice } = useSiteSettings();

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

  const dealDiscount =
    dealProduct?.compare_price && dealProduct.compare_price > dealProduct.price
      ? Math.round(((dealProduct.compare_price - dealProduct.price) / dealProduct.compare_price) * 100)
      : 0;

  const dealImg = dealProduct?.images?.[0]?.image_path;
  const dealImgIsAbs =
    dealImg?.startsWith('http://') || dealImg?.startsWith('https://') || dealImg?.startsWith('/');
  const finalDealImg = dealImg
    ? dealImgIsAbs
      ? dealImg
      : getPublicImageUrl('products', dealProduct!.id, dealImg)
    : '/images/placeholder.jpg';

  return (
    <section className="container mx-auto px-4 sm:px-6 lg:px-8 py-10 font-sans">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Column: Featured Spotlight */}
        <div className="lg:col-span-4 xl:col-span-3 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-heading text-xl md:text-2xl font-bold text-[#0B1320] tracking-tight">
              Specialist Pick
            </h2>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#2E6B12] bg-[#EFF8E9] border border-[#5CAA2E]/35 px-2 py-0.5 rounded-md">
              In Stock
            </span>
          </div>

          {dealProduct && (
            <div className="border border-[#FF003E]/40 bg-white/90 backdrop-blur-md p-6 relative flex flex-col flex-1 rounded-2xl overflow-hidden shadow-glass">
              {dealDiscount > 0 && (
                <span className="absolute top-4 left-4 z-10 bg-[#ff003eeb] text-white text-xs font-bold px-2 py-0.5 rounded-md">
                  -{dealDiscount}%
                </span>
              )}

              <Link
                href={`/shop/${dealProduct.slug}`}
                className="block relative aspect-square w-full mb-4 bg-[#F4F7FB] rounded-xl flex-1 min-h-[150px] border border-slate-100"
              >
                <Image
                  src={finalDealImg}
                  alt={dealProduct.title}
                  fill
                  className="object-contain p-4"
                  sizes="(max-width: 768px) 100vw, 33vw"
                />
              </Link>

              <div className="text-center flex flex-col items-center mt-auto">
                {dealProduct.sku && (
                  <span className="font-mono text-[11px] text-[#475569] bg-[#E8EEF5] px-2.5 py-0.5 rounded-md mb-2">
                    {dealProduct.sku}
                  </span>
                )}
                <Link href={`/shop/${dealProduct.slug}`}>
                  <h3 className="font-heading text-sm font-bold text-[#0B1320] hover:text-[#C2002F] line-clamp-2 leading-snug mb-2 transition-colors">
                    {dealProduct.title}
                  </h3>
                </Link>

                <div className="flex items-center justify-center gap-2 mb-4">
                  <span className="font-heading text-lg font-bold text-[#0B1320]">
                    {convertPrice(dealProduct.price).formatted}
                  </span>
                  {dealProduct.compare_price && dealProduct.compare_price > dealProduct.price && (
                    <span className="text-sm text-slate-400 line-through">
                      {convertPrice(dealProduct.compare_price).formatted}
                    </span>
                  )}
                </div>

                {/* Genuine & Island-Wide Dispatch Guarantee */}
                <div className="w-full grid grid-cols-2 gap-2 mb-5 text-[11px]">
                  <div className="rounded-lg bg-[#EFF8E9] border border-[#5CAA2E]/35 text-[#2E6B12] font-semibold py-1.5 px-2">
                    ✓ 100% Genuine
                  </div>
                  <div className="rounded-lg bg-[#F4F7FB] border border-[#DCE3EC] text-[#0B1320] font-semibold py-1.5 px-2">
                    1–2 Day Courier
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAddDealToCart}
                  className="w-full bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] text-white font-heading font-bold px-6 py-2.5 rounded-lg text-xs uppercase tracking-wider transition-colors shadow-xs"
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
            <h2 className="font-heading text-xl md:text-2xl font-bold text-[#0B1320] tracking-tight">
              Fast-Moving Maintenance Essentials
            </h2>
            <Link
              href="/shop"
              className="text-xs font-bold uppercase tracking-wider text-[#C2002F] hover:text-[#0B1320] hover:underline transition-colors"
            >
              View All →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-5 flex-1">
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
