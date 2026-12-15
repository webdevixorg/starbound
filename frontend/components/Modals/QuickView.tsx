'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import ShareSection from '@/components/PageComponents/Share/ShareSection';
import HtmlContent from '@/helpers/content';
import CompareIcon from '@/components/UI/Icons/Compare';
import Rating from '@/components/Common/Rating';
import { formatCurrency } from '@/helpers/common';
import ProductGallery from '@/components/PageComponents/ProductGallery';
import AddToCartButton from '@/components/UI/Buttons/AddToCartButton';
import HeartIcon from '@/components/UI/Icons/Heart';
import PaymentMethods from '@/components/UI/Icons/PaymentMethods';
import TickSheildIcon from '@/components/UI/Icons/TickSheild';

import { Product } from '@/types/types';
import CloseIcon from '@/components/UI/Icons/Apple';

interface QuickViewModalProps {
  product: Product;
  isAuthenticated: boolean;
  onClose: () => void;
}

const QuickViewModal: React.FC<QuickViewModalProps> = ({
  product,
  isAuthenticated,
  onClose,
}) => {
  const [quantity, setQuantity] = useState<number>(1);

  const handleIncrement = () => setQuantity(quantity + 1);
  const handleDecrement = () => quantity > 1 && setQuantity(quantity - 1);

  return (
    <div className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white/95 backdrop-blur-xl border border-[#DCE4EE] shadow-2xl relative w-12/12 sm:w-3/4 md:w-2/3 lg:w-2/3 xl:w-1/2 rounded-2xl overflow-hidden">
        <button
          onClick={onClose}
          type="button"
          className="absolute top-0 right-0 z-2 p-4 border-none rounded-tr-md rounded-br-md bg-transparent fill-current transition duration-200 bg-white text-gray-400 hover:bg-gray-100 hover:text-gray-600"
        >
          <CloseIcon />
        </button>
        <div className="pt-10 p-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Product Gallery */}
            <div>
              <ProductGallery product={product} />
            </div>

            <div className="px-4">
              <div className="flex justify-between items-center mb-2">
                <h2 className="text-xl text-blue-600">{product.title}</h2>
                {isAuthenticated && (
                  <a
                    href={`/admin/products/add-product?slug=${product.slug}`}
                    className="text-blue-500 hover:underline"
                  >
                    Edit
                  </a>
                )}
              </div>
              <div className="mb-4">
                <Rating reviews={0}></Rating>
              </div>
              <div className="mb-4">
                <p className="text-secondary mb-2 pb-2 font-bold border-b">
                  {formatCurrency(product.price)}
                </p>
              </div>
              <div className="text-sm text-gray-500 mb-8 prose prose-sm max-w-none">
                {product.short_description ? (
                  <HtmlContent htmlContent={product.short_description} />
                ) : null}
              </div>
              <div className="cart flex items-center mb-1">
                <div className="quantity flex items-center border border-gray-300 mr-4">
                  <button
                    type="button"
                    className="minus bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold py-1 px-2"
                    onClick={handleDecrement}
                  >
                    -
                  </button>

                  <input
                    type="number"
                    id="quantity"
                    className="input-text qty bg-gray-200 text-center py-1 px-1 w-10"
                    name="quantity"
                    value={quantity}
                    aria-label="Product quantity"
                    min="1"
                    onChange={(e) => setQuantity(Number(e.target.value))}
                  />

                  <button
                    type="button"
                    className="plus bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold py-1 px-2"
                    onClick={handleIncrement}
                  >
                    +
                  </button>
                </div>
                <AddToCartButton product={product} />
              </div>
              <div className="flex justify-end">
                <a
                  onClick={() => (window.location.href = '/shop/cart')}
                  className="mt-4 text-blue-500 underline hover:text-blue-700 cursor-pointer"
                >
                  View Cart
                </a>
              </div>
              <div className="flex space-x-4 py-2 mb-4 border-b">
                <button className="flex items-center space-x-2 font-bold rounded border-r pr-4">
                  <span className="starbound-btn-icon starbound-icon-1">
                    <CompareIcon />
                  </span>
                  <span className="starbound-btn-text">Compare</span>
                </button>

                <button className="flex items-center space-x-2 font-bold rounded">
                  <span className="starbound-btn-icon starbound-icon-1">
                    <HeartIcon />
                  </span>
                  <span className="starbound-btn-text">Add to wishlist</span>
                </button>
              </div>

              <ul className="mb-4 list-none p-0">
                <li className="flex items-center mb-2">
                  <TickSheildIcon />
                  <p className="text-sm text-gray-600 ml-2">
                    Estimated Delivery: Up to 4 business days
                  </p>
                </li>
                <li className="flex items-center mb-2">
                  <TickSheildIcon />
                  <p className="text-sm text-gray-600 ml-2">
                    Shipping & Returns: Free courier on orders over Rs. 5,000
                  </p>
                </li>
              </ul>

              <PaymentMethods />
              <div className="product_meta mt-4 text-gray-600 text-sm">
                <span className="sku_wrapper block">
                  SKU: <span className="sku">{product.sku}</span>
                </span>

                <span className="posted_in block">
                  Categories:
                  {product.categories.map((category, index) => (
                    <React.Fragment key={category.slug}>
                      <Link
                        href={`/shop/categories/${category.slug}`}
                        className="text-gray-500 underline hover:text-primary-500 ml-1"
                      >
                        {category.name}
                      </Link>
                      {index < product.categories.length - 1 && ', '}
                    </React.Fragment>
                  ))}
                </span>
              </div>

              <ShareSection product={product} />
            </div>
          </div>
        </div>
        <a
          className="quickview__see-details block text-center text-gray-600 text-base h-13 leading-[50px] border-t border-gray-200 rounded-b-md transition duration-150"
          href={`/shop/${product.slug}`}
        >
          See full details
        </a>
      </div>
    </div>
  );
};

export default QuickViewModal;

