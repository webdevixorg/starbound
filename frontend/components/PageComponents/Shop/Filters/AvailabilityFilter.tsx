'use client';

import React from 'react';

interface AvailabilityFilterProps {
  inStockCount?: number;
  outOfStockCount?: number;
  onFilterChange?: (status: 'in_stock' | 'out_of_stock') => void;
}

const AvailabilityFilter: React.FC<AvailabilityFilterProps> = ({
  inStockCount = 20,
  outOfStockCount = 1,
  onFilterChange,
}) => {
  return (
    <div>
      <p className="text-[15px] font-semibold text-[#111111] mb-2">
        Availability
      </p>
      <ul className="space-y-3">
        <li className="flex items-center gap-3">
          <input
            type="checkbox"
            id="in_stock"
            className="w-4 h-4 border-gray-300 rounded text-orange-600 focus:ring-orange-500 cursor-pointer"
            onChange={() => onFilterChange && onFilterChange('in_stock')}
          />
          <label
            htmlFor="in_stock"
            className="text-[14px] text-gray-600 cursor-pointer flex-grow flex justify-between hover:text-orange-600 transition-colors"
          >
            <span>In stock</span>
            <span className="text-gray-400">({inStockCount})</span>
          </label>
        </li>
        <li className="flex items-center gap-3">
          <input
            type="checkbox"
            id="out_of_stock"
            className="w-4 h-4 border-gray-300 rounded text-orange-600 focus:ring-orange-500 cursor-pointer"
            onChange={() => onFilterChange && onFilterChange('out_of_stock')}
          />
          <label
            htmlFor="out_of_stock"
            className="text-[14px] text-gray-600 cursor-pointer flex-grow flex justify-between hover:text-orange-600 transition-colors"
          >
            <span>Not available</span>
            <span className="text-gray-400">({outOfStockCount})</span>
          </label>
        </li>
      </ul>
    </div>
  );
};

export default AvailabilityFilter;
