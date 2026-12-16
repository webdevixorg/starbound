import React from 'react';
import Link from 'next/link';
import SafeImage from '@/components/UI/SafeImage';
import { getPublicImageUrl } from '@/helpers/media';
import { Product } from '@/types/types';

interface HorizontalProductCardProps {
  product: Product;
  badgeType?: 'discount' | 'pack' | 'none'; // Optional to force a badge style
}

const HorizontalProductCard: React.FC<HorizontalProductCardProps> = ({ product, badgeType = 'discount' }) => {
  const price = typeof product.price === 'number' ? product.price : parseFloat(product.price as unknown as string);
  const salePrice = product.sale_price ? (typeof product.sale_price === 'number' ? product.sale_price : parseFloat(product.sale_price as unknown as string)) : undefined;

  const hasDiscount = salePrice !== undefined && salePrice < price;

  return (
    <Link href={`/shop/${product.slug}`} className="flex items-stretch bg-white rounded-[4px] overflow-hidden group transition-shadow duration-300 hover:shadow-md">
      {/* Left: Image & Badge */}
      <div className="relative w-24 min-h-24 flex-shrink-0 flex items-center justify-center bg-white overflow-hidden">
        {/* Badges */}
        {hasDiscount && badgeType === 'discount' && (
          <div className="absolute top-0 left-0 z-10 bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-[2px]">
            -{Math.round(((price - salePrice) / price) * 100)}%
          </div>
        )}
        {badgeType === 'pack' && (
          <div className="absolute top-0 left-0 z-10 bg-[#73c04d] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] uppercase">
            Pack
          </div>
        )}

        {/* Image */}
        {product.images && product.images.length > 0 ? (
          <SafeImage
            images={[{ image_path: getPublicImageUrl('products', product.id, product.images[0].image_path) }]}
            alt={product.title}
            fill
            className="object-cover transform transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full bg-gray-50 flex items-center justify-center text-gray-300 text-xs">No Image</div>
        )}
      </div>

      {/* Right: Details */}
      <div className="flex flex-col justify-center overflow-hidden p-3 md:p-4">
        <h4 className="text-[13px] font-medium text-gray-800 line-clamp-2 hover:text-[#C2002F] transition-colors mb-2 leading-[1.3]">
          {product.title}
        </h4>

        {/* Pricing */}
        <div className="flex items-center space-x-2">
          {hasDiscount ? (
            <>
              <span className="text-[13px] text-gray-400 line-through">${price.toFixed(2)}</span>
              <span className="text-[14px] font-bold text-[#C2002F]">${salePrice.toFixed(2)}</span>
            </>
          ) : (
            <span className="text-[14px] font-bold text-[#C2002F]">${price.toFixed(2)}</span>
          )}
        </div>
      </div>
    </Link>
  );
};

export default HorizontalProductCard;
