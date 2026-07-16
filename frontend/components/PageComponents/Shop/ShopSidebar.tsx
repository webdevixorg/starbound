'use client';

import React from 'react';
import ProductListSidebar from '@/components/PageComponents/ProductListSidebar';
import CategoryFilter from './Filters/CategoryFilter';

import AvailabilityFilter from './Filters/AvailabilityFilter';
import BrandFilter from './Filters/BrandFilter';
import PriceFilter from './Filters/PriceFilter';
import {
  Category,
  SubCategory,
  Location,
  SubLocation,
  Filter,
} from '@/types/types';

interface ShopSidebarProps {
  categories: Category[];
  subCategories: SubCategory[];
  filters: Filter[];
  categoryOpen: boolean;
  priceOpen: boolean;
  minPrice: number;
  maxPrice: number;
  onCategoryToggle: React.Dispatch<React.SetStateAction<boolean>>;
  onPriceToggle: React.Dispatch<React.SetStateAction<boolean>>;
  onMinPriceChange: (price: number) => void;
  onMaxPriceChange: (price: number) => void;
  onFilterChange: (type: string, id: number) => void;
  onBack: (type: 'locations' | 'categories') => void;
  onPriceFilter: (min: number, max: number) => void;
}

const ShopSidebar: React.FC<ShopSidebarProps> = ({
  categories,
  subCategories,
  filters,
  categoryOpen,
  priceOpen,
  minPrice,
  maxPrice,
  onCategoryToggle,
  onPriceToggle,
  onMinPriceChange,
  onMaxPriceChange,
  onFilterChange,
  onBack,
  onPriceFilter,
}) => {
  return (
    <aside className="hidden lg:block">
      {/* Categories Block */}
      <div className="bg-white border border-gray-100 rounded-xl mb-6 overflow-hidden">
        <div className="bg-gray-100 px-5 py-3 font-bold text-gray-900 text-[14px] uppercase tracking-wider mb-2">
          Categories
        </div>
        <div className="px-5 pt-2">
          <CategoryFilter
            categories={categories}
            subCategories={subCategories}
            filters={filters}
            isOpen={categoryOpen}
            onToggle={onCategoryToggle}
            onFilterChange={onFilterChange}
            onBack={onBack}
          />
        </div>
      </div>

      {/* Filter By Block */}
      <div className="bg-white border border-gray-100 rounded-xl mb-6 overflow-hidden">
        <div className="bg-gray-100 px-5 py-3 font-bold text-gray-900 text-[14px] uppercase tracking-wider mb-2">
          Filter By
        </div>
        <div className="px-5 pt-4 pb-4 space-y-6">
          <AvailabilityFilter inStockCount={20} outOfStockCount={1} />
          <div className="border-t border-gray-100" />
          <BrandFilter
            brands={[
              { id: 'honda', name: 'Honda Genuine', count: 24 },
              { id: 'pilot', name: 'Pilot Automotive', count: 1 },
              { id: 'omp', name: 'OMP Racing', count: 1 },
            ]}
          />
          <div className="border-t border-gray-100" />
          <PriceFilter
            minPrice={minPrice}
            maxPrice={maxPrice}
            isOpen={priceOpen}
            onToggle={onPriceToggle}
            onMinPriceChange={onMinPriceChange}
            onMaxPriceChange={onMaxPriceChange}
            onApply={onPriceFilter}
          />
        </div>
      </div>

      <div className="product-sidebar-items mt-5">
        <ProductListSidebar filter="latest" count={4} />
      </div>
    </aside>
  );
};

export default ShopSidebar;
