import React from 'react';
import Link from 'next/link';
import SafeImage from '@/components/UI/SafeImage';
import { getPublicImageUrl } from '@/helpers/media';
import { Product } from '@/types/types';

interface MegaMenuProductCardProps {
  product: Product;
}

const StarIcon = ({ filled }: { filled: boolean }) => (
  <svg
    className={`w-3.5 h-3.5 ${filled ? 'text-yellow-400' : 'text-gray-300'}`}
    fill="currentColor"
    viewBox="0 0 20 20"
  >
    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
  </svg>
);

const MegaMenuProductCard: React.FC<MegaMenuProductCardProps> = ({ product }) => {
  const rating = 4; // Mock rating since it might not be in the product type
  const reviewCount = Math.floor(Math.random() * 10) + 1; // Mock review count

  const price = typeof product.price === 'number' ? product.price : parseFloat(product.price as unknown as string);
  const salePrice = product.sale_price ? (typeof product.sale_price === 'number' ? product.sale_price : parseFloat(product.sale_price as unknown as string)) : undefined;

  return (
    <div className="flex flex-col bg-white border border-gray-100 p-4 relative group hover:shadow-lg transition-shadow duration-300 h-full">
      {/* Badge */}
      {salePrice !== undefined && salePrice < price && (
        <div className="absolute top-4 left-4 z-10 bg-red-500 text-white text-[11px] font-bold px-1.5 py-0.5 rounded-sm">
          -{Math.round(((price - salePrice) / price) * 100)}%
        </div>
      )}
      {(!product.stock_quantity || product.stock_quantity === 0) && (
        <div className="absolute top-4 left-4 z-10 bg-[#ff003eeb] text-white text-[11px] font-bold px-1.5 py-0.5 rounded-sm uppercase tracking-wider">
          Out of Stock
        </div>
      )}

      {/* Image */}
      <div className="w-full aspect-square relative mb-4">
        <Link href={`/shop/${product.slug}`} className="block w-full h-full">
          {product.images && product.images.length > 0 ? (
            <SafeImage
              images={[{ image_path: getPublicImageUrl('products', product.id, product.images[0].image_path) }]}
              alt={product.title}
              fill
              className="object-contain transform transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full bg-gray-50 flex items-center justify-center text-gray-300">No Image</div>
          )}
        </Link>
      </div>

      {/* Details */}
      <div className="flex flex-col flex-1 text-center">
        <Link href={`/shop/${product.slug}`}>
          <h4 className="text-[14px] font-medium text-gray-800 line-clamp-2 hover:text-[#C2002F] transition-colors h-[42px] leading-[21px]">
            {product.title}
          </h4>
        </Link>

        {/* Rating */}
        <div className="flex items-center justify-center mt-2 space-x-1">
          <div className="flex">
            {[...Array(5)].map((_, i) => (
              <StarIcon key={i} filled={i < rating} />
            ))}
          </div>
          <span className="text-xs text-gray-500">({reviewCount})</span>
        </div>

        {/* Price */}
        <div className="mt-2 mb-4 flex items-center justify-center space-x-2">
          {salePrice !== undefined && salePrice < price ? (
            <>
              <span className="text-[13px] text-gray-400 line-through">${price.toFixed(2)}</span>
              <span className="text-[15px] font-bold text-[#C2002F]">${salePrice.toFixed(2)}</span>
            </>
          ) : (
            <span className="text-[15px] font-bold text-[#C2002F]">${price.toFixed(2)}</span>
          )}
        </div>

        {/* Add to Cart Button */}
        <div className="mt-auto">
          <button 
            className="w-full py-[10px] bg-[#f5f5f5] hover:bg-[#ff003eeb] hover:text-white transition-colors text-[#111111] text-[12px] font-[700] uppercase tracking-[0.5px] rounded-[3px]"
            onClick={(e) => {
              e.preventDefault();
              // Add to cart logic
            }}
          >
            Add to Cart
          </button>
        </div>
      </div>
    </div>
  );
};

export default MegaMenuProductCard;
