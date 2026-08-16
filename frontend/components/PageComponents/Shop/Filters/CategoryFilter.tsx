'use client';

import React from 'react';
import { Category, SubCategory, Filter } from '@/types/types';

interface CategoryFilterProps {
  categories: Category[];
  subCategories: SubCategory[];
  filters: Filter[];
  isOpen: boolean;
  onToggle: React.Dispatch<React.SetStateAction<boolean>>;
  onFilterChange: (type: string, id: number) => void;
  onBack: (type: 'categories') => void;
}

const CategoryFilter: React.FC<CategoryFilterProps> = ({
  categories,
  subCategories,
  filters,
  isOpen: _isOpen,
  onFilterChange,
  onBack,
}) => {
  return (
    <div className="max-h-96 overflow-y-auto scrollbar-thin scrollbar-track-gray-50 scrollbar-thumb-gray-200">
      <ul className="space-y-3 pb-4">
        {filters.some((filter) => filter.type === 'categories') ? (
          <>
            <li>
              <button
                onClick={() => onBack('categories')}
                className="text-[13px] text-gray-500 hover:text-orange-600 transition-colors cursor-pointer flex items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7"></path></svg>
                Back to Categories
              </button>
            </li>

            {filters
              .filter((filter) => filter.type === 'categories')
              .map((filterCategory) => (
                <li key={filterCategory.id}>
                  <span
                    className="flex text-[14px] font-bold text-gray-900 cursor-pointer"
                    onClick={() =>
                      onFilterChange('categories', filterCategory.id)
                    }
                  >
                    {categories.find((cat) => cat.id === filterCategory.id)?.name}
                  </span>
                </li>
              ))}

            {filters.some((filter) => filter.type === 'subcategories') ? (
              <>
                {filters
                  .filter((filter) => filter.type === 'subcategories')
                  .map((filterSubCategory) => (
                    <li key={filterSubCategory.id}>
                      <span className="flex text-[14px] font-medium ml-6 p-2 text-orange-600 bg-orange-50 rounded-lg">
                        {subCategories.find((subcat) => subcat.id === filterSubCategory.id)?.name}
                      </span>
                    </li>
                  ))}
              </>
            ) : (
              subCategories.map((subCategory) => (
                <li
                  key={subCategory.id}
                  onClick={() => onFilterChange('subcategories', subCategory.id)}
                  className="group flex justify-between items-center cursor-pointer p-2 ml-4 rounded-lg hover:bg-orange-50 transition-colors duration-300"
                >
                  <span className="text-[14px] text-gray-600 group-hover:text-orange-600 font-medium transition-colors">
                    {subCategory.name}
                  </span>
                  <span className="text-orange-300 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path></svg>
                  </span>
                </li>
              ))
            )}
          </>
        ) : (
          categories.map((category) => (
            <li
              key={category.id}
              onClick={() => onFilterChange('categories', category.id)}
              className="group flex justify-between items-center cursor-pointer p-2.5 rounded-lg hover:bg-gray-50 border border-transparent hover:border-gray-100 transition-all duration-300"
            >
              <span className="text-[14px] font-medium text-gray-700 group-hover:text-orange-600 transition-colors">
                {category.name}
              </span>
              <span className="w-6 h-6 flex items-center justify-center rounded-full bg-white shadow-sm border border-gray-100 text-gray-400 group-hover:text-orange-500 group-hover:border-orange-100 transition-all duration-300">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path></svg>
              </span>
            </li>
          ))
        )}
      </ul>
    </div>
  );
};

export default CategoryFilter;

