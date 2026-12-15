'use client';

import React from 'react';
import { formatCurrency } from '@/helpers/common';

interface PriceFilterProps {
  minPrice: number;
  maxPrice: number;
  isOpen: boolean;
  onToggle: React.Dispatch<React.SetStateAction<boolean>>;
  onMinPriceChange: (price: number) => void;
  onMaxPriceChange: (price: number) => void;
  onApply: (min: number, max: number) => void;
}

const MAX_SLIDER_PRICE_LKR = 100000;
const STEP_LKR = 500;

const PriceFilter = ({
  minPrice,
  maxPrice,
  isOpen: _isOpen,
  onMinPriceChange,
  onMaxPriceChange,
  onApply,
}: PriceFilterProps) => {
  const clampedMin = Math.max(0, Math.min(minPrice, MAX_SLIDER_PRICE_LKR));
  const clampedMax = Math.max(clampedMin, Math.min(maxPrice, MAX_SLIDER_PRICE_LKR));

  return (
    <div className="mb-4">
      <p className="font-heading text-xs font-bold uppercase tracking-wider text-[#0F172A] mb-1.5">
        Price Range (LKR)
      </p>

      <p className="font-mono text-xs font-semibold text-[#475569] mb-4">
        {formatCurrency(clampedMin)} &ndash; {formatCurrency(clampedMax)}
      </p>

      <div className="pt-2">
        <div className="relative pt-1 pb-6">
          <div className="relative h-[3px] bg-slate-200 rounded-full w-full">
            <div
              className="absolute h-[3px] bg-[#DC2626] rounded-full top-0"
              style={{
                left: `${(clampedMin / MAX_SLIDER_PRICE_LKR) * 100}%`,
                right: `${100 - (clampedMax / MAX_SLIDER_PRICE_LKR) * 100}%`,
              }}
            ></div>
          </div>
          <style
            dangerouslySetInnerHTML={{
              __html: `
            .custom-price-slider::-webkit-slider-thumb {
              -webkit-appearance: none;
              appearance: none;
              width: 16px;
              height: 16px;
              border-radius: 50%;
              background: #ffffff;
              border: 2px solid #0F172A;
              cursor: pointer;
              pointer-events: auto;
              margin-top: 4px;
              box-shadow: 0 1px 3px rgba(15, 23, 42, 0.2);
            }
            .custom-price-slider::-moz-range-thumb {
              width: 16px;
              height: 16px;
              border-radius: 50%;
              background: #ffffff;
              border: 2px solid #0F172A;
              cursor: pointer;
              pointer-events: auto;
              box-shadow: 0 1px 3px rgba(15, 23, 42, 0.2);
            }
          `,
            }}
          />
          <input
            type="range"
            aria-label="Minimum price in LKR"
            min="0"
            max={MAX_SLIDER_PRICE_LKR}
            step={STEP_LKR}
            value={clampedMin}
            onChange={(e) => {
              const value = Math.min(Number(e.target.value), clampedMax - STEP_LKR);
              onMinPriceChange(Math.max(0, value));
            }}
            onMouseUp={() => onApply(clampedMin, clampedMax)}
            onTouchEnd={() => onApply(clampedMin, clampedMax)}
            className="custom-price-slider absolute top-[0px] w-full h-[3px] bg-transparent appearance-none pointer-events-none z-20 outline-none"
          />
          <input
            type="range"
            aria-label="Maximum price in LKR"
            min="0"
            max={MAX_SLIDER_PRICE_LKR}
            step={STEP_LKR}
            value={clampedMax}
            onChange={(e) => {
              const value = Math.max(Number(e.target.value), clampedMin + STEP_LKR);
              onMaxPriceChange(Math.min(MAX_SLIDER_PRICE_LKR, value));
            }}
            onMouseUp={() => onApply(clampedMin, clampedMax)}
            onTouchEnd={() => onApply(clampedMin, clampedMax)}
            className="custom-price-slider absolute top-[0px] w-full h-[3px] bg-transparent appearance-none pointer-events-none z-20 outline-none"
          />
        </div>
      </div>
    </div>
  );
};

export default PriceFilter;
