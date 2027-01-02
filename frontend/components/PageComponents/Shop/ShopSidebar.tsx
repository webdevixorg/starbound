'use client';

import React from 'react';
import ProductListSidebar from '@/components/PageComponents/ProductListSidebar';
import CategoryFilter from './Filters/CategoryFilter';
import AvailabilityFilter from './Filters/AvailabilityFilter';
import BrandFilter from './Filters/BrandFilter';
import PriceFilter from './Filters/PriceFilter';
import { GENUINE_PARTNER_BRANDS } from '@/config/brand';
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
  const [mobileDrawerOpen, setMobileDrawerOpen] = React.useState(false);
  const activeCategoryFilter = filters.find((f) => f.type === 'categories');

  const renderFilterSections = (onAfterSelect?: () => void) => (
    <>
      {/* Live DB Product Categories Block */}
      <div className="bg-white/90 backdrop-blur-md border border-[#DCE3EC] rounded-2xl mb-6 overflow-hidden shadow-glass">
        <div className="bg-gradient-to-r from-[#E8EEF5] to-[#F4F7FB] border-b border-[#DCE3EC] px-5 py-3.5 font-heading font-bold text-[#0B1320] text-xs uppercase tracking-wider flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[#ff003eeb]" />
          <span>Shop By Category</span>
        </div>
        <div className="px-4 py-3">
          {activeCategoryFilter ? (
            <CategoryFilter
              categories={categories}
              subCategories={subCategories}
              filters={filters}
              isOpen={categoryOpen}
              onToggle={onCategoryToggle}
              onFilterChange={(type, id) => {
                onFilterChange(type, id);
                onAfterSelect?.();
              }}
              onBack={onBack}
            />
          ) : (
            <ul className="space-y-1.5">
              {categories.length === 0 ? (
                <li className="text-xs text-[#64748B] px-2 py-2">Loading categories...</li>
              ) : (
                categories.map((cat) => {
                  const subHint =
                    (cat.description || '').trim() ||
                    (Array.isArray(cat.children) && cat.children.length > 0
                      ? cat.children.map((c) => c.name).join(', ')
                      : '');

                  return (
                    <li key={cat.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onFilterChange('categories', cat.id);
                          onAfterSelect?.();
                        }}
                        className="w-full text-left group flex items-center justify-between p-2.5 rounded-xl hover:bg-[#FFF0F3] border border-transparent hover:border-[#FF003E]/30 transition-all"
                      >
                        <div className="min-w-0 pr-2">
                          <span className="block text-[13px] font-semibold text-[#0B1320] group-hover:text-[#C2002F] transition-colors">
                            {cat.name}
                          </span>
                          {subHint ? (
                            <span className="block text-[11px] text-[#475569] truncate">
                              {subHint}
                            </span>
                          ) : null}
                        </div>
                        <span className="w-5 h-5 flex items-center justify-center rounded-full bg-[#E8EEF5] text-slate-500 group-hover:bg-[#ff003eeb] group-hover:text-white transition-colors shrink-0">
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                          </svg>
                        </span>
                      </button>
                    </li>
                  );
                })
              )}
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
    </>
  );

  return (
    <>
      {/* Mobile Filter Drawer Trigger */}
      <div className="lg:hidden mb-4">
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white border border-[#DCE3EC] shadow-xs text-sm font-heading font-bold text-[#0B1320] hover:border-[#FF003E]/50 transition-colors"
        >
          <svg className="w-4 h-4 text-[#C2002F]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
          </svg>
          <span>Filter &amp; Categories</span>
          {filters.length > 0 && (
            <span className="ml-1 px-2 py-0.5 text-[11px] rounded-full bg-[#ff003eeb] text-white">
              {filters.length}
            </span>
          )}
        </button>
      </div>

      {/* Animated Mobile Slide-Over Filter Drawer */}
      <div
        className={`fixed inset-0 z-50 lg:hidden transition-opacity duration-300 ${
          mobileDrawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!mobileDrawerOpen}
      >
        <div
          className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs"
          onClick={() => setMobileDrawerOpen(false)}
        />
        <div
          className={`absolute inset-y-0 left-0 w-[86%] max-w-sm bg-[#F4F7FB] shadow-2xl flex flex-col transform transition-transform duration-300 ease-out ${
            mobileDrawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-[#DCE3EC] shrink-0">
            <h2 className="font-heading font-bold text-sm uppercase tracking-wider text-[#0B1320]">
              Filters &amp; Categories
            </h2>
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label="Close filters"
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {renderFilterSections()}
          </div>

          {/* Sticky Footer */}
          <div className="p-4 bg-white border-t border-[#DCE3EC] flex items-center gap-3 shrink-0 shadow-[0_-4px_12px_rgba(15,23,42,0.06)]">
            <button
              type="button"
              onClick={() => {
                if (activeCategoryFilter) onBack('categories');
                onMinPriceChange(0);
                onMaxPriceChange(100000);
                onPriceFilter(0, 100000);
              }}
              className="flex-1 py-2.5 px-4 rounded-xl border border-[#DCE3EC] bg-white text-slate-700 font-heading font-bold text-xs uppercase tracking-wider hover:bg-slate-50 transition-colors"
            >
              Clear All
            </button>
            <button
              type="button"
              onClick={() => {
                onPriceFilter(minPrice, maxPrice);
                setMobileDrawerOpen(false);
              }}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] text-white font-heading font-bold text-xs uppercase tracking-wider shadow-sm transition-colors"
            >
              Apply Filters
            </button>
          </div>
        </div>
      </div>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:block">
        {renderFilterSections()}
        <div className="product-sidebar-items mt-5">
          <ProductListSidebar filter="latest" count={4} />
        </div>
      </aside>
    </>
  );
};

export default ShopSidebar;
