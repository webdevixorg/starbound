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
      <p className="text-[15px] font-semibold text-[#111111] mb-2">Price</p>
      
      <p className="text-[15px] font-medium text-[#111111] mb-4">
        ${minPrice.toFixed(2)} - ${maxPrice.toFixed(2)}
      </p>

      <div className="pt-2">
        <div className="relative pt-1 pb-6">
          <div className="relative h-[3px] bg-white border border-[#aaaaaa] rounded-[4px] w-full">
            <div
              className="absolute h-[3px] bg-[#555555] rounded-[4px] top-[-1px] bottom-[-1px]"
              style={{
                left: `${(minPrice / 5000) * 100}%`,
                right: `${100 - (maxPrice / 5000) * 100}%`,
              }}
            ></div>
          </div>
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
            className="absolute top-[1px] w-full h-[3px] bg-transparent appearance-none pointer-events-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-[#555555] [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:cursor-pointer z-20"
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
            className="absolute top-[1px] w-full h-[3px] bg-transparent appearance-none pointer-events-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-[#555555] [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:cursor-pointer z-20"
          />
        </div>

        {/* Clear price filter button */}
        <button
          onClick={() => {
            onMinPriceChange(0);
            onMaxPriceChange(5000);
            onApply(0, 5000);
          }}
          className="text-[12px] text-gray-400 hover:text-orange-600 font-medium mt-3 w-full transition-colors"
        >
          Reset Range
        </button>
      </div>
    </div>
  );
};

export default PriceFilter;
