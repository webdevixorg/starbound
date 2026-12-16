import React from 'react';
import { Filter } from '@/types/types';
import CloseIcon from '@mui/icons-material/Close';

interface ShopHeaderProps {
  query: string;
  start: number;
  end: number;
  totalPosts: number;
  filters: Filter[];
  filterList: Array<{
    id: number;
    name: string;
    type: string;
    onClick: () => void;
  }>;
  orderBy: string;
  viewType: 'list' | 'grid';
  onClearAllFilters: () => void;
  onOrderChange: (event: React.ChangeEvent<HTMLSelectElement>) => void;
  onViewChange: (type: 'list' | 'grid') => void;
  onSearch: (searchQuery: string, categorySlug?: string) => void;
}

const ShopHeader: React.FC<ShopHeaderProps> = ({
  query,
  totalPosts,
  filters,
  filterList,
  orderBy,
  viewType,
  onClearAllFilters,
  onOrderChange,
  onViewChange,
}) => {
  return (
    <div className={filters.length > 0 ? 'mb-4 md:mb-6' : 'md:mb-6'}>
      {/* Active Filters Row (if any) */}
      {filters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <span className="text-[13px] font-bold text-gray-700">Active Filters:</span>
          {filterList.map((filter) => (
            <div
              key={`${filter.type}-${filter.id}`}
              onClick={filter.onClick}
              className="bg-white border border-gray-200 rounded-full text-[12px] font-medium text-gray-700 px-3 py-1 cursor-pointer inline-flex items-center gap-2 hover:border-[#ff003eeb] hover:text-[#C2002F] transition-colors shadow-sm"
            >
              <span>{filter.name}</span>
              <CloseIcon style={{ width: '12px', height: '12px' }} />
            </div>
          ))}
          <button
            onClick={onClearAllFilters}
            className="text-[12px] font-bold uppercase tracking-wider text-[#C2002F] hover:text-[#990025] ml-2"
          >
            Clear All
          </button>
        </div>
      )}

      {/* Desktop Toolbar (hidden on mobile: list view removed, sort & count moved to top breadcrumb rows) */}
      <div className="hidden md:flex bg-white border border-gray-100 rounded-xl px-5 py-3 flex-row justify-between items-center gap-4">
        {/* Left: View Controls (Desktop only) */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onViewChange('grid')}
            className={`w-9 h-9 flex items-center justify-center rounded-lg transition-colors ${
              viewType === 'grid'
                ? 'bg-[#ff003eeb] text-white'
                : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
            }`}
            title="Grid View"
            aria-label="Grid View"
            aria-pressed={viewType === 'grid'}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"></path></svg>
          </button>
          <button
            type="button"
            onClick={() => onViewChange('list')}
            className={`w-9 h-9 flex items-center justify-center rounded-lg transition-colors ${
              viewType === 'list'
                ? 'bg-[#ff003eeb] text-white'
                : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
            }`}
            title="List View"
            aria-label="List View"
            aria-pressed={viewType === 'list'}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16"></path></svg>
          </button>
        </div>

        {/* Middle: Product Count & Query Info */}
        <div className="text-[13px] text-gray-600 font-medium text-center">
          {query ? (
            <span>Search results for <strong>&quot;{query}&quot;</strong> ({totalPosts} products)</span>
          ) : (
            <span>There are {totalPosts} products.</span>
          )}
        </div>

        {/* Right: Sort Controls */}
        <div className="flex items-center gap-3">
          <span className="text-[13px] font-bold text-gray-700">Sort by:</span>
          <select
            value={orderBy}
            onChange={onOrderChange}
            aria-label="Sort products"
            className="border border-gray-200 rounded-lg px-3 py-1.5 text-[13px] text-gray-700 bg-gray-50 focus:outline-none focus:ring-1 focus:ring-[#ff003eeb] cursor-pointer min-w-[160px]"
          >
            <option value="-created_at">Newest First</option>
            <option value="created_at">Oldest First</option>
            <option value="price">Price: Low to High</option>
            <option value="-price">Price: High to Low</option>
            <option value="title">Name: A to Z</option>
            <option value="-title">Name: Z to A</option>
          </select>
        </div>
      </div>
    </div>
  );
};

export default ShopHeader;
