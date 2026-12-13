'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Product } from '@/types/types';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import useToast from '@/hooks/useToast';
import dynamic from 'next/dynamic';
import ProductGallery from './ProductGallery';
import ProductShippingEstimator from './ProductShippingEstimator';
import ProductCardGrid from '@/components/PageComponents/ProductCardGrid';
import BreadcrumbsComponent from '@/components/Common/Breadcrumbs';
import { useSiteSettings } from '@/context/SiteSettingsContext';

const ReviewsSystem = dynamic(() => import('./Review'), {
  loading: () => <p className="text-gray-500 py-8 text-center">Loading reviews...</p>,
  ssr: false,
});

interface ProductDetailViewProps {
  product: Product | null;
  relatedProducts: Product[];
}

const ProductDetailView: React.FC<ProductDetailViewProps> = ({ product, relatedProducts }) => {
  const { dispatch } = useCart();
  const { showToast } = useToast();
  const { role } = useAuth();
  const { convertPrice } = useSiteSettings();
  const [quantity, setQuantity] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<'description' | 'specifications' | 'reviews'>('description');

  if (!product) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <h2 className="text-xl font-bold text-gray-900">Product not found.</h2>
        <Link href="/shop" className="text-orange-600 font-bold hover:underline mt-4 inline-block">
          Return to Shop
        </Link>
      </div>
    );
  }

  const handleIncrement = () => setQuantity((q) => q + 1);
  const handleDecrement = () => setQuantity((q) => (q > 1 ? q - 1 : 1));

  // Calculate discount percentage
  const discountPercent = product.compare_price 
    ? Math.round(((product.compare_price - product.price) / product.compare_price) * 100)
    : 0;

  return (
    <div className="w-full bg-[#f8f9fa] pb-16 pt-4 font-sans text-gray-900">
      <div className="container mx-auto px-4">
        
        {/* Breadcrumbs */}
        <div className="mb-6 bg-white py-3 px-6 rounded-2xl shadow-sm border border-gray-100">
          <BreadcrumbsComponent product={product} />
        </div>

        {/* Core Product Info Split Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-12">
          
          {/* Left Column: Product Gallery (5 columns) */}
          <div className="lg:col-span-6 bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex flex-col justify-between">
            <ProductGallery product={product} />
          </div>

          {/* Right Column: Product Buy Box (7 columns) */}
          <div className="lg:col-span-6 flex flex-col pt-2 bg-white rounded-lg p-0 md:p-4">
            
            <div className="flex flex-col mb-2">
              {product.categories && product.categories.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-2">
                  {product.categories
                    .filter((category) => !category.name.toLowerCase().replace(/\s+/g, '').includes('autopart'))
                    .map((category) => (
                    <Link
                      key={category.id}
                      href={`/shop/categories/${category.slug}`}
                      className="text-[11px] font-bold text-[#e05c0b] hover:text-white bg-orange-50 hover:bg-[#e05c0b] border border-orange-200 hover:border-[#e05c0b] px-2.5 py-1 rounded transition-colors uppercase tracking-wider"
                    >
                      {category.name}
                    </Link>
                  ))}
                </div>
              )}
              <div className="flex justify-between items-start">
                <h1 className="text-2xl font-bold text-gray-900 leading-tight pr-4">
                  {product.title}
                </h1>
              {role === 'admin' && (
                <Link
                  href={`/admin/products/add-product?slug=${product.slug}`}
                  className="text-sm font-medium text-[#e05c0b] hover:underline flex items-center gap-1 shrink-0 mt-1"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                  Edit Product
                </Link>
              )}
              </div>
            </div>
            
            {/* Ratings and Reviews Count */}
            <div className="flex items-center gap-2 mb-4">
              <div className="flex text-yellow-400">
                {[...Array(5)].map((_, i) => (
                  <svg
                    key={i}
                    className={`w-4 h-4 ${i < (product.rating || 5) ? 'fill-current' : 'text-gray-300'}`}
                    viewBox="0 0 20 20"
                  >
                    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                  </svg>
                ))}
              </div>
              <span className="text-sm text-gray-500 hover:text-[#e05c0b] cursor-pointer transition-colors" onClick={() => setActiveTab('reviews')}>
                Read reviews ({product.reviews_count || 0})
              </span>
              <span className="text-gray-300">|</span>
              <span className="text-sm text-gray-500 hover:text-[#e05c0b] cursor-pointer transition-colors" onClick={() => setActiveTab('reviews')}>
                Write a review
              </span>
            </div>
            
            {/* Short Description */}
            {product.short_description && (
              <div 
                className="text-sm text-gray-600 leading-relaxed mb-6 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:mb-1"
                dangerouslySetInnerHTML={{ __html: product.short_description }}
              />
            )}

            {/* Pricing Section */}
            <div className="flex flex-col mb-6">
              <div className="flex items-baseline gap-3">
                <span className="text-[28px] font-bold text-gray-900">
                  {convertPrice(product.price).formatted}
                </span>
                {product.compare_price && (
                  <>
                    <span className="text-base text-gray-500 line-through">
                      {convertPrice(product.compare_price).formatted}
                    </span>
                    <span className="bg-[#e05c0b] text-white text-xs px-2 py-0.5 font-semibold rounded-sm">
                      SAVE {discountPercent}%
                    </span>
                  </>
                )}
              </div>
              <span className="text-xs text-gray-500 mt-1">Tax included</span>
            </div>

            {/* Quantity Selector & Add to Cart */}
            <div className="flex flex-wrap items-center gap-4 mb-6">
              <span className="text-sm font-semibold text-gray-900 w-full sm:w-auto">Quantity</span>
              <div className="flex items-center border border-gray-300 w-24 h-12 bg-white rounded-sm overflow-hidden">
                <input 
                  type="text" 
                  value={quantity} 
                  readOnly 
                  className="w-14 text-center text-sm font-semibold text-gray-900 border-none outline-none h-full bg-transparent"
                />
                <div className="flex flex-col border-l border-gray-300 h-full w-10">
                  <button
                    type="button"
                    onClick={handleIncrement}
                    className="flex-1 flex items-center justify-center text-gray-600 hover:text-white hover:bg-[#e05c0b] border-b border-gray-300 text-xs transition-colors"
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    onClick={handleDecrement}
                    className="flex-1 flex items-center justify-center text-gray-600 hover:text-white hover:bg-[#e05c0b] text-xs transition-colors"
                  >
                    ▼
                  </button>
                </div>
              </div>
              <div className="flex-grow sm:flex-grow-0 flex items-center h-12 w-full sm:w-auto">
                 <button
                   type="button"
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
                   }}
                   className="w-full sm:w-[200px] bg-[#e05c0b] hover:bg-black hover:scale-105 text-white font-bold uppercase text-sm tracking-wider h-full rounded-sm flex items-center justify-center transition-all duration-300 ease-out shadow-md hover:shadow-lg"
                 >
                   ADD TO CART
                 </button>
              </div>
            </div>

            {/* Free Shipping (> Rs. 5,000) & Interactive Shipping Strategy Calculator */}
            <ProductShippingEstimator
              productId={product.id}
              unitPrice={Number(product.price) || 0}
              quantity={quantity}
              onSelectQuantity={(nextQty) => setQuantity(Math.max(1, nextQty))}
            />
            
            {/* Wishlist & Compare */}
            <div className="flex items-center gap-6 mb-8 text-sm">
              <button className="flex items-center gap-2 text-gray-600 hover:text-[#e05c0b] transition-colors font-medium">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"></path></svg>
                Add to Wishlist
              </button>
              <button className="flex items-center gap-2 text-gray-600 hover:text-[#e05c0b] transition-colors font-medium">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path></svg>
                Add to Compare
              </button>
            </div>
            
            {/* Social Share & Trust */}
            <div className="flex flex-col gap-4 border-t border-gray-200 pt-6">
              <div className="flex items-center gap-4">
                 <span className="text-sm font-semibold text-gray-900 uppercase">Share</span>
                 <div className="flex gap-2">
                   <a href="#" className="w-8 h-8 rounded-full border border-gray-300 hover:bg-[#e05c0b] hover:border-[#e05c0b] hover:text-white flex items-center justify-center text-gray-600 transition-colors">
                     <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><path d="M24 4.557c-.883.392-1.832.656-2.828.775 1.017-.609 1.798-1.574 2.165-2.724-.951.564-2.005.974-3.127 1.195-.897-.957-2.178-1.555-3.594-1.555-3.179 0-5.515 2.966-4.797 6.045-4.091-.205-7.719-2.165-10.148-5.144-1.29 2.213-.669 5.108 1.523 6.574-.806-.026-1.566-.247-2.229-.616-.054 2.281 1.581 4.415 3.949 4.89-.693.188-1.452.232-2.224.084.626 1.956 2.444 3.379 4.6 3.419-2.07 1.623-4.678 2.348-7.29 2.04 2.179 1.397 4.768 2.212 7.548 2.212 9.142 0 14.307-7.721 13.995-14.646.962-.695 1.797-1.562 2.457-2.549z"/></svg>
                   </a>
                   <a href="#" className="w-8 h-8 rounded-full border border-gray-300 hover:bg-[#e05c0b] hover:border-[#e05c0b] hover:text-white flex items-center justify-center text-gray-600 transition-colors">
                     <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><path d="M9 8h-3v4h3v12h5v-12h3.642l.358-4h-4v-1.667c0-.955.192-1.333 1.115-1.333h2.885v-5h-3.808c-3.596 0-5.192 1.583-5.192 4.615v3.385z"/></svg>
                   </a>
                   <a href="#" className="w-8 h-8 rounded-full border border-gray-300 hover:bg-[#e05c0b] hover:border-[#e05c0b] hover:text-white flex items-center justify-center text-gray-600 transition-colors">
                     <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><path d="M12 0c-6.627 0-12 5.373-12 12 0 5.084 3.163 9.426 7.627 11.174-.105-.949-.2-2.405.042-3.441.218-.937 1.407-5.965 1.407-5.965s-.359-.719-.359-1.782c0-1.668.969-2.915 2.175-2.915 1.027 0 1.522.769 1.522 1.69 0 1.032-.657 2.579-.997 4.013-.285 1.196.6 2.171 1.776 2.171 2.133 0 3.771-2.249 3.771-5.494 0-2.873-2.064-4.882-5.012-4.882-3.414 0-5.418 2.561-5.418 5.207 0 1.031.397 2.138.893 2.738.098.119.112.224.083.345l-.333 1.36c-.053.22-.174.267-.402.161-1.499-.698-2.436-2.889-2.436-4.649 0-3.785 2.75-7.262 7.929-7.262 4.163 0 7.398 2.967 7.398 6.923 0 4.136-2.607 7.464-6.227 7.464-1.216 0-2.359-.631-2.75-1.378l-.748 2.853c-.271 1.043-1.002 2.35-1.492 3.146 1.124.347 2.317.535 3.55.535 6.627 0 12-5.373 12-12 0-6.627-5.373-12-12-12z"/></svg>
                   </a>
                 </div>
              </div>
              <div className="flex items-center gap-4 mt-2">
                 <span className="text-sm font-semibold text-gray-900 uppercase">Guarantee</span>
                 <div className="flex items-center gap-2 text-sm text-gray-600">
                   <svg className="w-5 h-5 text-green-500" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"></path></svg>
                   Satisfaction Guaranteed
                 </div>
              </div>



              {/* Informational Blocks */}
              <div className="flex flex-col gap-3 mt-4 border-t border-gray-200 pt-6 text-sm">
                <div className="flex items-start gap-3">
                   <svg className="w-5 h-5 text-gray-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"></path></svg>
                   <div className="flex flex-col">
                     <span className="font-semibold text-gray-900">Free Shipping &amp; Returns :</span>
                     <span className="text-gray-600">
                       FREE island-wide standard courier on all orders over {convertPrice(5000).formatted} (dispatched from Kandy).
                     </span>
                   </div>
                </div>
                <div className="flex items-start gap-3">
                   <svg className="w-5 h-5 text-gray-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                   <div className="flex flex-col">
                     <span className="font-semibold text-gray-900">Estimated Delivery :</span>
                     <span className="text-gray-600">Orders are typically dispatched within 24 hours.</span>
                   </div>
                </div>
                <div className="flex items-start gap-3">
                   <svg className="w-5 h-5 text-gray-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path></svg>
                   <div className="flex flex-col">
                     <span className="font-semibold text-gray-900">Security Policy :</span>
                     <span className="text-gray-600">Ensuring top-level security for your data and transactions.</span>
                   </div>
                </div>
              </div>
            </div>
          </div>

        </div>

        {/* Tabbed Info section: Description, Product Details, Reviews */}
        <div className="bg-white rounded-3xl shadow-sm border border-gray-200/90 overflow-hidden mb-12 min-h-[540px] flex flex-col">
          {/* Enhanced Tab Navigation Header */}
          <div className="flex border-b border-gray-200 bg-gray-50/80 px-2 sm:px-6 pt-2 overflow-x-auto gap-2">
            <button
              onClick={() => setActiveTab('description')}
              className={`flex items-center gap-3 px-6 sm:px-9 py-5 text-sm sm:text-base font-bold uppercase tracking-wider transition-all rounded-t-2xl border-b-2 shrink-0 ${
                activeTab === 'description'
                  ? 'border-[#e05c0b] text-[#e05c0b] bg-white shadow-sm font-extrabold'
                  : 'border-transparent text-gray-500 hover:text-gray-900 hover:bg-white/60'
              }`}
            >
              <svg className="w-5 h-5 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h7" />
              </svg>
              <span>Description</span>
            </button>

            <button
              onClick={() => setActiveTab('specifications')}
              className={`flex items-center gap-3 px-6 sm:px-9 py-5 text-sm sm:text-base font-bold uppercase tracking-wider transition-all rounded-t-2xl border-b-2 shrink-0 ${
                activeTab === 'specifications'
                  ? 'border-[#e05c0b] text-[#e05c0b] bg-white shadow-sm font-extrabold'
                  : 'border-transparent text-gray-500 hover:text-gray-900 hover:bg-white/60'
              }`}
            >
              <svg className="w-5 h-5 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
              </svg>
              <span>Technical Specifications</span>
            </button>

            <button
              onClick={() => setActiveTab('reviews')}
              className={`flex items-center gap-3 px-6 sm:px-9 py-5 text-sm sm:text-base font-bold uppercase tracking-wider transition-all rounded-t-2xl border-b-2 shrink-0 ${
                activeTab === 'reviews'
                  ? 'border-[#e05c0b] text-[#e05c0b] bg-white shadow-sm font-extrabold'
                  : 'border-transparent text-gray-500 hover:text-gray-900 hover:bg-white/60'
              }`}
            >
              <svg className="w-5 h-5 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
              </svg>
              <span>Reviews</span>
              <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold transition-colors ${
                activeTab === 'reviews'
                  ? 'bg-[#e05c0b] text-white'
                  : 'bg-gray-200 text-gray-700'
              }`}>
                {product.reviews_count || 0}
              </span>
            </button>
          </div>

          {/* Tab Content Body with Generous Minimum Height & Premium Typography */}
          <div className="p-8 sm:p-12 md:p-14 flex-1 flex flex-col justify-start">
            {activeTab === 'description' && (
              <div className="space-y-10">
                {/* Dynamic Product Highlights Grid */}
                {product.highlights && product.highlights.length > 0 && (
                  <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-${Math.min(product.highlights.length, 4)} gap-4`}>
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
                        <div key={hIdx} className="p-5 rounded-2xl bg-slate-50/90 border border-slate-200/80 hover:border-orange-500/30 hover:bg-orange-50/20 transition-all duration-300 group shadow-sm">
                          <div className="w-10 h-10 rounded-xl bg-orange-100 text-[#e05c0b] flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
                <div className="relative pl-6 border-l-2 border-[#e05c0b]/40">
                  <div className="product-description-content max-w-none">
                    {product.description ? (
                      <div dangerouslySetInnerHTML={{ __html: product.description }} />
                    ) : (
                      <div className="py-12 text-center text-gray-400">
                        <p className="text-lg">No detailed description available for this product.</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Compatible Vehicles */}
                {product.compatible_vehicles_detail && product.compatible_vehicles_detail.length > 0 && (
                  <div className="pt-8 border-t border-gray-200/80">
                    <div className="bg-gradient-to-br from-slate-50 via-white to-slate-50 border border-slate-200/90 rounded-3xl p-6 sm:p-10 shadow-sm">
                      <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-200">
                        <div className="w-9 h-9 rounded-xl bg-orange-500/10 text-[#e05c0b] flex items-center justify-center shrink-0">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                          </svg>
                        </div>
                        <div>
                          <h4 className="text-base font-extrabold uppercase tracking-wider text-slate-900">
                            Compatible Vehicles
                          </h4>
                          <p className="text-xs text-slate-500">Supported makes, models, and specific variants for this product.</p>
                        </div>
                      </div>
                      
                      <div className="overflow-x-auto border border-gray-200 rounded-xl shadow-sm bg-white">
                        <table className="min-w-full text-sm">
                          <thead className="bg-gray-50 border-b border-gray-200">
                            <tr>
                              <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider w-1/4">Make</th>
                              <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider w-1/4">Model</th>
                              <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider w-1/2">Variants</th>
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
                                return models.map(([model, variants], modelIdx) => (
                                  <tr key={`${makeIdx}-${modelIdx}`} className="hover:bg-slate-50 transition-colors border-b border-gray-100 last:border-b-0">
                                    {modelIdx === 0 && (
                                      <td className="px-4 py-3.5 align-top whitespace-nowrap bg-white border-r border-gray-100" rowSpan={models.length}>
                                        <span className="text-gray-900 font-bold">{make}</span>
                                      </td>
                                    )}
                                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                                      <span className="text-gray-700 font-medium">{model}</span>
                                    </td>
                                    <td className="px-4 py-3.5">
                                      <div className="flex flex-wrap gap-1.5">
                                        {variants.map((v) => (
                                          <span key={v.id} className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                            {v.name}
                                          </span>
                                        ))}
                                      </div>
                                    </td>
                                  </tr>
                                ));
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
                  <div className="pt-8 border-t border-gray-200/80">
                    <div className="bg-gradient-to-br from-slate-50 via-white to-slate-50 border border-slate-200/90 rounded-3xl p-6 sm:p-10 shadow-sm">
                      <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-200">
                        <div className="w-9 h-9 rounded-xl bg-orange-500/10 text-[#e05c0b] flex items-center justify-center shrink-0">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </div>
                        <div>
                          <h4 className="text-base font-extrabold uppercase tracking-wider text-slate-900">
                            Installation & Maintenance Guidelines
                          </h4>
                          <p className="text-xs text-slate-500">Important manufacturer instructions and recommended service intervals</p>
                        </div>
                      </div>
                      <div className="prose max-w-none text-slate-700 leading-relaxed" dangerouslySetInnerHTML={{ __html: product.additional_info }} />
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'specifications' && (
              <div className="space-y-6 w-full">
                <div className="overflow-x-auto rounded-2xl border border-gray-200/90 shadow-sm bg-white">
                  <table className="w-full text-left text-sm md:text-base divide-y divide-gray-200">
                    <thead className="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-800 text-white text-xs uppercase tracking-wider">
                      <tr>
                        <th className="py-5 px-8 font-bold w-1/3 sm:w-2/5">Technical Specification Field</th>
                        <th className="py-5 px-8 font-bold">Standard Value / Parameter</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 text-gray-700">
                      {(() => {
                        const specs = product.specifications && product.specifications.length > 0 
                          ? product.specifications 
                          : [
                              product.brand_name ? { name: 'Brand / Manufacturer', value: product.brand_name } : null,
                              product.full_model_name || product.model_name ? { name: 'Model Compatibility', value: product.full_model_name || product.model_name } : null,
                              product.sku ? { name: 'Part Number / SKU', value: product.sku } : null,
                              product.categories && product.categories.length > 0 ? { name: 'Product Category', value: product.categories.map(c => c.name).join(', ') } : null,
                              { name: 'Stock Availability', value: product.in_stock !== false ? (product.stock_quantity ? `${product.stock_quantity} Units In Stock` : 'In Stock') : 'Out of Stock' },
                            ].filter(Boolean) as Array<{ name: string; value: string }>;

                        return specs.length > 0 ? specs.map((spec, idx) => (
                          <tr key={idx} className={`${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'} hover:bg-orange-50/40 transition-colors`}>
                            <td className="py-5 px-8 font-semibold text-gray-900 border-r border-gray-100 text-sm md:text-base">
                              <div className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-[#e05c0b]/70 shrink-0"></span>
                                <span>{spec.name}</span>
                              </div>
                            </td>
                            <td className="py-5 px-8 text-gray-700 font-medium text-sm md:text-base">
                              {spec.value}
                            </td>
                          </tr>
                        )) : (
                          <tr>
                            <td colSpan={2} className="py-8 px-8 text-center text-gray-500 italic">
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
              <div className="w-full py-2">
                <ReviewsSystem product={product} />
              </div>
            )}
          </div>
        </div>

        {/* Related Products Section */}
        {relatedProducts && relatedProducts.length > 0 && (
          <div className="w-full">
            <div className="flex items-center gap-2 mb-6">
              <h2 className="text-xl md:text-2xl font-black uppercase text-gray-900 tracking-tight">Related Products</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {relatedProducts.slice(0, 4).map((relatedProd, idx) => (
                <ProductCardGrid
                  key={relatedProd.id}
                  product={relatedProd}
                  imageHeight="aspect-square"
                  index={idx}
                />
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default ProductDetailView;
