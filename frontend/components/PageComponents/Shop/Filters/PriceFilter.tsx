'use client';

import React from 'react';
import CollapsibleSection from '@/components/PageComponents/Sidebar/ProfileSidebar/CollapsibleSection';

interface PriceFilterProps {
  minPrice: number;
  maxPrice: number;
  isOpen: boolean;
  onToggle: React.Dispatch<React.SetStateAction<boolean>>;
  onMinPriceChange: (price: number) => void;
  onMaxPriceChange: (price: number) => void;
  onApply: (min: number, max: number) => void;
}

const PriceFilter = ({
  minPrice,
  maxPrice,
  isOpen, // We can ignore isOpen since it's just a block now
  onMinPriceChange,
  onMaxPriceChange,
  onApply,
}: PriceFilterProps) => {
  return (
    <div className="mb-6">
      <p className="text-[15px] font-[400] text-[#222222] mb-1">Price</p>
      
      <p className="text-[14px] font-[400] text-[#222222] mb-5">
        ${minPrice.toFixed(2)} - ${maxPrice.toFixed(2)}
      </p>

      <div className="pt-2">
        <div className="relative pt-1 pb-6">
          <div className="relative h-[2px] bg-white border border-[#cccccc] w-full">
            <div
              className="absolute h-[2px] bg-[#666666] top-[-1px] bottom-[-1px]"
              style={{
                left: `${(minPrice / 5000) * 100}%`,
                right: `${100 - (maxPrice / 5000) * 100}%`,
              }}
            ></div>
          </div>
          <style dangerouslySetInnerHTML={{
            __html: `
            .custom-price-slider::-webkit-slider-thumb {
              -webkit-appearance: none;
              appearance: none;
              width: 15px;
              height: 15px;
              border-radius: 50%;
              background: #ffffff;
              border: 1px solid #000000;
              cursor: pointer;
              pointer-events: auto;
              margin-top: 5px;
            }
            .custom-price-slider::-moz-range-thumb {
              width: 15px;
              height: 15px;
              border-radius: 50%;
              background: #ffffff;
              border: 1px solid #000000;
              cursor: pointer;
              pointer-events: auto;
            }
          `}} />
          <input
            type="range"
            min="0"
            max="5000"
            step="1"
            value={minPrice}
            onChange={(e) => {
              const value = Math.min(Number(e.target.value), maxPrice - 1);
              onMinPriceChange(value);
            }}
            onMouseUp={() => onApply(minPrice, maxPrice)}
            onTouchEnd={() => onApply(minPrice, maxPrice)}
            className="custom-price-slider absolute top-[0px] w-full h-[2px] bg-transparent appearance-none pointer-events-none z-20 outline-none"
          />
          <input
            type="range"
            min="0"
            max="5000"
            step="1"
            value={maxPrice}
            onChange={(e) => {
              const value = Math.max(Number(e.target.value), minPrice + 1);
              onMaxPriceChange(value);
            }}
            onMouseUp={() => onApply(minPrice, maxPrice)}
            onTouchEnd={() => onApply(minPrice, maxPrice)}
            className="custom-price-slider absolute top-[0px] w-full h-[2px] bg-transparent appearance-none pointer-events-none z-20 outline-none"
          />
        </div>
      </div>
    </div>
  );
};

export default PriceFilter;
