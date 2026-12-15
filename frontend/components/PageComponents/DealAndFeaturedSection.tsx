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
    <div className="flex h-full bg-white border border-[#E2E8F0] p-4 rounded-lg overflow-hidden hover:shadow-md hover:border-[#0F172A]/30 transition-all">
      {/* Image Side */}
      <Link href={`/shop/${product.slug}`} className="relative w-1/3 min-w-[96px] flex-shrink-0 bg-[#F8FAFC] rounded-md">
        <div className="relative aspect-square">
          <Image src={finalUrl} alt={product.title} fill className="object-contain p-1.5" sizes="(max-width: 768px) 33vw, 150px" />
        </div>
        {discountPercent > 0 && (
          <span className="absolute top-1 left-1 bg-[#DC2626] text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
            -{discountPercent}%
          </span>
        )}
        {product.stock_quantity === 0 && (
          <span className="absolute top-1 left-1 bg-slate-800 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
            OUT OF STOCK
          </span>
        )}
      </Link>

      {/* Content Side */}
      <div className="w-2/3 pl-4 flex flex-col justify-center min-w-0">
        <Link href={`/shop/${product.slug}`}>
          <h3 className="font-heading text-sm font-semibold text-[#0F172A] hover:text-[#DC2626] line-clamp-2 leading-snug mb-1 transition-colors">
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
            <span key={i} className={`text-xs ${i < (product.rating || 5) ? 'text-[#F59E0B]' : 'text-slate-300'}`}>
              ★
            </span>
          ))}
          <span className="text-xs text-[#475569] ml-1">({product.reviews_count || 0})</span>
        </div>
        <div className="flex items-center gap-2 mb-2">
          <span className="font-heading text-sm font-bold text-[#0F172A]">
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
          className="text-xs font-bold text-[#DC2626] hover:text-[#0F172A] uppercase tracking-wide text-left w-max transition-colors"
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
    <section className="container mx-auto px-4 py-10 font-sans">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Column: Featured Spotlight (No Artificial Countdown) */}
        <div className="lg:col-span-4 xl:col-span-3 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-heading text-xl md:text-2xl font-bold text-[#0F172A] tracking-tight">
              Specialist Pick
            </h2>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#059669] bg-emerald-50 border border-[#059669]/25 px-2 py-0.5 rounded">
              In Stock
            </span>
          </div>

          {dealProduct && (
            <div className="border-2 border-[#0F172A] bg-white p-6 relative flex flex-col flex-1 rounded-xl overflow-hidden shadow-sm">
              {dealDiscount > 0 && (
                <span className="absolute top-4 left-4 z-10 bg-[#DC2626] text-white text-xs font-bold px-2 py-0.5 rounded">
                  -{dealDiscount}%
                </span>
              )}

              <Link
                href={`/shop/${dealProduct.slug}`}
                className="block relative aspect-square w-full mb-4 bg-[#F8FAFC] rounded-lg flex-1 min-h-[150px]"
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
                  <span className="font-mono text-[11px] text-[#475569] bg-slate-100 px-2 py-0.5 rounded mb-2">
                    {dealProduct.sku}
                  </span>
                )}
                <Link href={`/shop/${dealProduct.slug}`}>
                  <h3 className="font-heading text-sm font-bold text-[#0F172A] hover:text-[#DC2626] line-clamp-2 leading-snug mb-2 transition-colors">
                    {dealProduct.title}
                  </h3>
                </Link>

                <div className="flex items-center justify-center gap-2 mb-4">
                  <span className="font-heading text-lg font-bold text-[#0F172A]">
                    {convertPrice(dealProduct.price).formatted}
                  </span>
                  {dealProduct.compare_price && dealProduct.compare_price > dealProduct.price && (
                    <span className="text-sm text-slate-400 line-through">
                      {convertPrice(dealProduct.compare_price).formatted}
                    </span>
                  )}
                </div>

                {/* Genuine & Kandy Dispatch Guarantee */}
                <div className="w-full grid grid-cols-2 gap-2 mb-5 text-[11px]">
                  <div className="rounded-md bg-emerald-50 border border-emerald-200 text-[#059669] font-semibold py-1.5 px-2">
                    ✓ 100% Genuine
                  </div>
                  <div className="rounded-md bg-slate-50 border border-[#E2E8F0] text-[#0F172A] font-semibold py-1.5 px-2">
                    1–2 Day Courier
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAddDealToCart}
                  className="w-full bg-[#DC2626] hover:bg-red-700 text-white font-heading font-bold px-6 py-2.5 rounded-md text-xs uppercase tracking-wider transition-colors shadow-sm"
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
            <h2 className="font-heading text-xl md:text-2xl font-bold text-[#0F172A] tracking-tight">
              Fast-Moving Maintenance Essentials
            </h2>
            <Link
              href="/shop"
              className="text-xs font-bold uppercase tracking-wider text-[#DC2626] hover:underline"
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
