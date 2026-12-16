'use client';

import React from 'react';
import Link from 'next/link';
import ProductListSidebar from '@/components/PageComponents/ProductListSidebar';
import CategoryFilter from './Filters/CategoryFilter';
import AvailabilityFilter from './Filters/AvailabilityFilter';
import BrandFilter from './Filters/BrandFilter';
import PriceFilter from './Filters/PriceFilter';
import {
  ACTIVE_CATEGORY_PILLARS,
  GENUINE_PARTNER_BRANDS,
  resolveCategoryForPillar,
} from '@/config/brand';
import { Category, SubCategory, Filter } from '@/types/types';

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
  const activeCategoryFilter = filters.find((f) => f.type === 'categories');

  return (
    <aside className="hidden lg:block">
      {/* 6 Active Inventory Pillars Block */}
      <div className="bg-white/90 backdrop-blur-md border border-[#DCE3EC] rounded-2xl mb-6 overflow-hidden shadow-glass">
        <div className="bg-gradient-to-r from-[#E8EEF5] to-[#F4F7FB] border-b border-[#DCE3EC] px-5 py-3.5 font-heading font-bold text-[#0B1320] text-xs uppercase tracking-wider flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[#ff003eeb]" />
          <span>6 Active Inventory Pillars</span>
        </div>
        <div className="px-4 py-3">
          {activeCategoryFilter ? (
            <CategoryFilter
              categories={categories}
              subCategories={subCategories}
              filters={filters}
              isOpen={categoryOpen}
              onToggle={onCategoryToggle}
              onFilterChange={onFilterChange}
              onBack={onBack}
            />
          ) : (
            <ul className="space-y-1.5">
              {ACTIVE_CATEGORY_PILLARS.map((pillar) => {
                const matchedCat = resolveCategoryForPillar(pillar, categories);
                if (matchedCat) {
                  return (
                    <li key={pillar.id}>
                      <button
                        type="button"
                        onClick={() => onFilterChange('categories', matchedCat.id)}
                        className="w-full text-left group flex items-center justify-between p-2.5 rounded-xl hover:bg-[#FFF0F3] border border-transparent hover:border-[#FF003E]/30 transition-all"
                      >
                        <div className="min-w-0 pr-2">
                          <span className="block text-[13px] font-semibold text-[#0B1320] group-hover:text-[#C2002F] transition-colors">
                            {pillar.name}
                          </span>
                          <span className="block text-[11px] text-[#475569] truncate">
                            {pillar.shortDesc}
                          </span>
                        </div>
                        <span className="w-5 h-5 flex items-center justify-center rounded-full bg-[#E8EEF5] text-slate-500 group-hover:bg-[#ff003eeb] group-hover:text-white transition-colors shrink-0">
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                          </svg>
                        </span>
                      </button>
                    </li>
                  );
                }

                return (
                  <li key={pillar.id}>
                    <Link
                      href={`/shop?query=${encodeURIComponent(pillar.searchQuery)}`}
                      className="w-full text-left group flex items-center justify-between p-2.5 rounded-xl hover:bg-[#FFF0F3] border border-transparent hover:border-[#FF003E]/30 transition-all"
                    >
                      <div className="min-w-0 pr-2">
                        <span className="block text-[13px] font-semibold text-[#0B1320] group-hover:text-[#C2002F] transition-colors">
                          {pillar.name}
                        </span>
                        <span className="block text-[11px] text-[#475569] truncate">
                          {pillar.shortDesc}
                        </span>
                      </div>
                      <span className="w-5 h-5 flex items-center justify-center rounded-full bg-[#E8EEF5] text-slate-500 group-hover:bg-[#ff003eeb] group-hover:text-white transition-colors shrink-0">
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                        </svg>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Filter By Block */}
      <div className="bg-white/90 backdrop-blur-md border border-[#DCE3EC] rounded-2xl mb-6 overflow-hidden shadow-glass">
        <div className="bg-gradient-to-r from-[#E8EEF5] to-[#F4F7FB] border-b border-[#DCE3EC] px-5 py-3.5 font-heading font-bold text-[#0B1320] text-xs uppercase tracking-wider flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[#00D4FF]" />
          <span>Filter Catalog</span>
        </div>
        <div className="px-5 pt-4 pb-4 space-y-6">
          <AvailabilityFilter inStockCount={74} outOfStockCount={0} />
          <div className="border-t border-[#E8EEF5]" />
          <BrandFilter
            brands={GENUINE_PARTNER_BRANDS.map((b) => ({
              id: b.id,
              name: b.name,
              count: 0,
            }))}
          />
          <div className="border-t border-[#E8EEF5]" />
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
