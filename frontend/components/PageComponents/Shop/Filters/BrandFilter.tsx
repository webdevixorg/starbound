'use client';

import React from 'react';

export interface BrandOption {
  id: string;
  name: string;
  count: number;
}

interface BrandFilterProps {
  brands: BrandOption[];
  onFilterChange?: (brandId: string) => void;
}

const BrandFilter: React.FC<BrandFilterProps> = ({ brands, onFilterChange }) => {
  return (
    <div>
      <p className="text-[15px] font-semibold text-[#111111] mb-2">
        Brand
      </p>
      <div className="max-h-48 overflow-y-auto scrollbar-thin scrollbar-track-gray-50 scrollbar-thumb-gray-200">
        <ul className="space-y-3 pb-2">
          {brands.map((brand) => (
            <li key={brand.id} className="flex items-center gap-3">
              <input
                type="checkbox"
                id={`brand_${brand.id}`}
                className="w-4 h-4 border-gray-300 rounded text-orange-600 focus:ring-orange-500 cursor-pointer"
                onChange={() => onFilterChange && onFilterChange(brand.id)}
              />
              <label
                htmlFor={`brand_${brand.id}`}
                className="text-[14px] text-gray-600 cursor-pointer flex-grow flex justify-between hover:text-orange-600 transition-colors pr-2"
              >
                <span>{brand.name}</span>
                <span className="text-gray-400">({brand.count})</span>
              </label>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default BrandFilter;
