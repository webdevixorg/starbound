'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Product } from '@/types/types';
import { formatCurrency } from '@/helpers/common';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import useToast from '@/hooks/useToast';
import dynamic from 'next/dynamic';
import ProductGallery from './ProductGallery';
import ProductCardGrid from '@/components/PageComponents/ProductCardGrid';
import BreadcrumbsComponent from '@/components/Common/Breadcrumbs';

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
            
            <div className="flex justify-between items-start mb-2">
              <h1 className="text-2xl font-bold text-gray-900">
                {product.title}
              </h1>
              {role === 'admin' && (
                <Link
                  href={`/admin/products/add-product?slug=${product.slug}`}
                  className="text-sm font-medium text-[#e05c0b] hover:underline flex items-center gap-1 shrink-0"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                  Edit Product
                </Link>
              )}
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
            <div className="text-sm text-gray-600 leading-relaxed mb-6">
              <ul className="list-disc pl-5 space-y-1">
                <li>Filters gases and reduces engine noise emissions.</li>
                <li>Form structure and outer appearance of vehicle.</li>
                <li>Improve driver comfort and interior design appeal.</li>
              </ul>
            </div>

            {/* Pricing Section */}
            <div className="flex flex-col mb-6">
              <div className="flex items-baseline gap-3">
                <span className="text-[28px] font-bold text-gray-900">
                  {formatCurrency(product.price)}
                </span>
                {product.compare_price && (
                  <>
                    <span className="text-base text-gray-500 line-through">
                      {formatCurrency(product.compare_price)}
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
                     <span className="font-semibold text-gray-900">Free Shipping & Returns :</span>
                     <span className="text-gray-600">Available on all orders over Rs.5000.</span>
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
        <div className="bg-white rounded-lg shadow-sm border border-gray-100 overflow-hidden mb-12">
          <div className="flex border-b border-gray-200">
            <button
              onClick={() => setActiveTab('description')}
              className={`px-6 py-4 text-sm font-semibold uppercase tracking-wider transition-all border-b-2 ${
                activeTab === 'description'
                  ? 'border-[#e05c0b] text-[#e05c0b] bg-white'
                  : 'border-transparent text-gray-700 hover:text-[#e05c0b]'
              }`}
            >
              Description
            </button>
            <button
              onClick={() => setActiveTab('specifications')}
              className={`px-6 py-4 text-sm font-semibold uppercase tracking-wider transition-all border-b-2 ${
                activeTab === 'specifications'
                  ? 'border-[#e05c0b] text-[#e05c0b] bg-white'
                  : 'border-transparent text-gray-700 hover:text-[#e05c0b]'
              }`}
            >
              Product Details
            </button>
            <button
              onClick={() => setActiveTab('reviews')}
              className={`px-6 py-4 text-sm font-semibold uppercase tracking-wider transition-all border-b-2 ${
                activeTab === 'reviews'
                  ? 'border-[#e05c0b] text-[#e05c0b] bg-white'
                  : 'border-transparent text-gray-700 hover:text-[#e05c0b]'
              }`}
            >
              Reviews ({product.reviews_count || 0})
            </button>
          </div>

          <div className="p-6 md:p-8">
            {activeTab === 'description' && (
              <div className="prose max-w-none text-sm text-gray-600 leading-relaxed">
                {product.description ? (
                  <div className="mb-4" dangerouslySetInnerHTML={{ __html: product.description }} />
                ) : (
                  <p className="mb-4">No detailed description available.</p>
                )}
                {product.additional_info && (
                  <div dangerouslySetInnerHTML={{ __html: product.additional_info }} />
                )}
              </div>
            )}

            {activeTab === 'specifications' && (
              <div className="overflow-x-auto text-sm">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Reference</h3>
                {product.specifications && product.specifications.length > 0 ? (
                  <table className="min-w-full divide-y divide-gray-200 border rounded-sm overflow-hidden">
                    <tbody className="divide-y divide-gray-200">
                      {product.specifications.map((spec, idx) => (
                        <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                          <td className="px-6 py-4 font-semibold text-gray-700 w-1/3 border-r border-gray-200">
                            {spec.name}
                          </td>
                          <td className="px-6 py-4 text-gray-600">{spec.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="text-gray-500">No specific product details available.</p>
                )}
              </div>
            )}

            {activeTab === 'reviews' && (
              <div>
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
