'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Product } from '@/types/types';
import { formatCurrency } from '@/helpers/common';
import { useCart } from '@/context/CartContext';
import useToast from '@/hooks/useToast';
import ProductGallery from './ProductGallery';
import ReviewsSystem from './Review';
import ProductCardGrid from './ProdutctCardGrid';
import BreadcrumbsComponent from '@/components/Common/Breadcrumbs';

interface ProductDetailViewProps {
  product: Product | null;
  relatedProducts: Product[];
}

const ProductDetailView: React.FC<ProductDetailViewProps> = ({ product, relatedProducts }) => {
  const { dispatch } = useCart();
  const { showToast } = useToast();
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

  const handleAddToCart = () => {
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
  };

  // Calculate discount percentage
  const discountPercent = product.compare_price 
    ? Math.round(((product.compare_price - product.price) / product.compare_price) * 100)
    : 0;

  return (
    <div className="w-full bg-[#f8f9fa] pb-16 pt-4 font-sans text-gray-900">
      <div className="container mx-auto px-4">
        
        {/* Breadcrumbs */}
        <div className="mb-6 bg-white py-3 px-6 rounded-2xl shadow-sm border border-gray-100">
          <BreadcrumbsComponent />
        </div>

        {/* Core Product Info Split Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-12">
          
          {/* Left Column: Product Gallery (5 columns) */}
          <div className="lg:col-span-6 bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex flex-col justify-between">
            <ProductGallery product={product} />
          </div>

          {/* Right Column: Product Buy Box (7 columns) */}
          <div className="lg:col-span-6 bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-gray-100 flex flex-col">
            
            {/* Category / Brand metadata */}
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs uppercase font-extrabold tracking-wider text-orange-600">
                {product.categories?.[0]?.name || 'Auto Parts'}
              </span>
              {product.brand_name && (
                <span className="bg-gray-100 text-gray-800 text-[10px] font-black uppercase px-2.5 py-1 rounded-md">
                  {product.brand_name}
                </span>
              )}
            </div>

            {/* Product Title */}
            <h1 className="text-2xl md:text-3xl font-black uppercase text-gray-900 leading-tight mb-4">
              {product.title}
            </h1>

            {/* Ratings and Reviews Count */}
            <div className="flex items-center gap-2 mb-5">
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
              <span className="text-xs text-gray-500 font-bold">
                ({product.reviews_count || 0} reviews)
              </span>
            </div>

            {/* Pricing Section */}
            <div className="flex items-baseline gap-3 mb-6 p-4 bg-orange-50/50 rounded-2xl border border-orange-100/50">
              <span className="text-3xl font-black text-orange-600">
                {formatCurrency(product.price)}
              </span>
              {product.compare_price && (
                <>
                  <span className="text-base text-gray-400 line-through font-medium">
                    {formatCurrency(product.compare_price)}
                  </span>
                  <span className="bg-red-600 text-white text-[10px] font-black uppercase px-2 py-0.5 rounded-md shadow-sm">
                    -{discountPercent}% OFF
                  </span>
                </>
              )}
            </div>

            {/* Short Description */}
            <div className="text-sm text-gray-600 leading-relaxed mb-6">
              <p>{product.short_description || product.description || 'No description available for this item.'}</p>
            </div>

            {/* Quantity Selector & Add to Cart */}
            <div className="flex flex-col sm:flex-row gap-4 mb-6 pt-4 border-t border-gray-100">
              <div className="flex items-center justify-between border border-gray-200 rounded-xl px-4 py-2.5 w-full sm:w-36 bg-gray-50/50">
                <button
                  type="button"
                  onClick={handleDecrement}
                  className="text-gray-500 hover:text-orange-600 font-black text-lg p-1"
                >
                  -
                </button>
                <span className="font-extrabold text-sm text-gray-900 w-8 text-center">{quantity}</span>
                <button
                  type="button"
                  onClick={handleIncrement}
                  className="text-gray-500 hover:text-orange-600 font-black text-lg p-1"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                onClick={handleAddToCart}
                className="w-full bg-[#e05c0b] hover:bg-orange-700 text-white font-extrabold uppercase text-xs tracking-wider py-4 rounded-xl flex items-center justify-center gap-2.5 transition-colors shadow-lg hover:shadow-orange-600/20"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                </svg>
                ADD TO CART
              </button>
            </div>

            {/* Meta details list */}
            <div className="mt-auto space-y-3 pt-6 border-t border-gray-100 text-xs text-gray-600">
              {product.sku && (
                <div className="flex justify-between">
                  <span className="font-bold text-gray-400 uppercase tracking-wider">SKU:</span>
                  <span className="font-black text-gray-900">{product.sku}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="font-bold text-gray-400 uppercase tracking-wider">Availability:</span>
                <span className={`font-black uppercase ${product.stock_quantity > 0 ? 'text-[#4caf50]' : 'text-red-500'}`}>
                  {product.stock_quantity > 0 ? `In Stock (${product.stock_quantity})` : 'Out of Stock'}
                </span>
              </div>
              {product.location_name && (
                <div className="flex justify-between">
                  <span className="font-bold text-gray-400 uppercase tracking-wider">Store Location:</span>
                  <span className="font-black text-gray-900">
                    {product.location_name} {product.sublocation_name ? `(Aisle ${product.sublocation_name})` : ''}
                  </span>
                </div>
              )}
            </div>

          </div>

        </div>

        {/* Tabbed Info section: Description, Specifications, Reviews */}
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden mb-12">
          <div className="flex border-b border-gray-150 bg-gray-50/50">
            <button
              onClick={() => setActiveTab('description')}
              className={`px-6 py-4 text-xs font-black uppercase tracking-wider transition-all border-b-2 ${
                activeTab === 'description'
                  ? 'border-[#e05c0b] text-[#e05c0b] bg-white'
                  : 'border-transparent text-gray-500 hover:text-[#e05c0b]'
              }`}
            >
              Description
            </button>
            <button
              onClick={() => setActiveTab('specifications')}
              className={`px-6 py-4 text-xs font-black uppercase tracking-wider transition-all border-b-2 ${
                activeTab === 'specifications'
                  ? 'border-[#e05c0b] text-[#e05c0b] bg-white'
                  : 'border-transparent text-gray-500 hover:text-[#e05c0b]'
              }`}
            >
              Specifications
            </button>
            <button
              onClick={() => setActiveTab('reviews')}
              className={`px-6 py-4 text-xs font-black uppercase tracking-wider transition-all border-b-2 ${
                activeTab === 'reviews'
                  ? 'border-[#e05c0b] text-[#e05c0b] bg-white'
                  : 'border-transparent text-gray-500 hover:text-[#e05c0b]'
              }`}
            >
              Reviews ({product.reviews_count || 0})
            </button>
          </div>

          <div className="p-6 md:p-8">
            {activeTab === 'description' && (
              <div className="prose max-w-none text-sm text-gray-600 leading-relaxed">
                <p className="mb-4">{product.description || 'No detailed description available.'}</p>
                {product.additional_info && <p>{product.additional_info}</p>}
              </div>
            )}

            {activeTab === 'specifications' && (
              <div className="overflow-x-auto text-sm">
                {product.specifications && product.specifications.length > 0 ? (
                  <table className="min-w-full divide-y divide-gray-200 border rounded-2xl overflow-hidden">
                    <tbody className="divide-y divide-gray-200">
                      {product.specifications.map((spec, idx) => (
                        <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                          <td className="px-6 py-4 font-bold text-gray-500 uppercase tracking-wider text-xs w-1/3">
                            {spec.name}
                          </td>
                          <td className="px-6 py-4 font-black text-gray-900">{spec.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="text-gray-500">No specifications listed for this product.</p>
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
              <span className="w-2.5 h-6 bg-[#e05c0b] rounded-full"></span>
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
