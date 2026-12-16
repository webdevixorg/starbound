'use client';

import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
  Suspense,
} from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

import { fetchCategories } from '@/services/api';
import { Category } from '@/types/types';
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';

// Custom debounce function to replace lodash
function debounce<T extends unknown[]>(
  func: (...args: T) => void,
  wait: number
): (...args: T) => void {
  let timeout: NodeJS.Timeout;
  return (...args: T) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

interface SearchBarProps {
  className?: string;
  placeholder?: string;
  autoFocus?: boolean;
  onSearch?: (query: string, category?: string) => void;
  variant?: 'default' | 'compact' | 'mobile';
}

// Separate component to handle search params
function SearchBarContent({
  className = '',
  placeholder = 'Search product here...',
  autoFocus = false,
  onSearch,
  variant = 'default',
}: SearchBarProps) {
  const [query, setQuery] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedSubCategory, setSelectedSubCategory] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [error, setError] = useState('');
  const [justCleared, setJustCleared] = useState(false);

  const router = useRouter();
  const searchParams = useSearchParams();
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // Initialize from URL params
  useEffect(() => {
    if (!searchParams) return;

    const urlQuery = searchParams.get('query') || '';
    const urlCategory = searchParams.get('category') || '';
    const urlSubCategory = searchParams.get('subcategory') || '';

    setQuery(urlQuery.trim());
    setSelectedCategory(urlCategory.trim());
    setSelectedSubCategory(urlSubCategory.trim());
  }, [searchParams]);

  // Focus input if autoFocus is enabled
  useEffect(() => {
    if (autoFocus && inputRef.current) {
      inputRef.current.focus();
    }
  }, [autoFocus]);

  // Load search history from localStorage
  useEffect(() => {
    try {
      const history = JSON.parse(localStorage.getItem('searchHistory') || '[]');
      setSearchHistory(history.slice(0, 5)); // Keep only last 5 searches
    } catch (error) {
      console.warn('Failed to load search history:', error);
    }
  }, []);

  // Fetch categories with error handling
  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoading(true);
        setError('');
        const data = await fetchCategories(1, 20); // Fetch more categories
        setCategories(data || []);
      } catch (error) {
        console.error('Error fetching categories:', error);
        setError('Failed to load categories');
        setCategories([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        formRef.current &&
        !formRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Handle keyboard navigation
  useEffect(() => {
    const handleEscKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        setShowSuggestions(false);
        inputRef.current?.blur();
      }
    };

    document.addEventListener('keydown', handleEscKey);
    return () => document.removeEventListener('keydown', handleEscKey);
  }, []);

  // Debounced search suggestions
  const debouncedShowSuggestions = useMemo(
    () =>
      debounce((value: string) => {
        if (value.trim().length > 0) {
          setShowSuggestions(true);
        }
      }, 300),
    [] // No dependencies needed for this debounced function
  );

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;
      setQuery(value);
      debouncedShowSuggestions(value);
    },
    [debouncedShowSuggestions]
  );

  const saveToHistory = useCallback((searchQuery: string) => {
    if (!searchQuery.trim()) return;

    try {
      const currentHistory = JSON.parse(
        localStorage.getItem('searchHistory') || '[]'
      );
      const newHistory = [
        searchQuery.trim(),
        ...currentHistory.filter((item: string) => item !== searchQuery.trim()),
      ].slice(0, 5);

      localStorage.setItem('searchHistory', JSON.stringify(newHistory));
      setSearchHistory(newHistory);
    } catch (error) {
      console.warn('Failed to save search history:', error);
    }
  }, []);

  const handleSearch = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();

      const trimmedQuery = query.trim();
      const trimmedCategory = selectedCategory.trim();
      const trimmedSubCategory = selectedSubCategory.trim();

      if (!trimmedQuery) {
        inputRef.current?.focus();
        return;
      }

      // Save to history
      saveToHistory(trimmedQuery);

      // Close dropdowns
      setMenuOpen(false);
      setShowSuggestions(false);

      // Custom onSearch callback
      if (onSearch) {
        onSearch(trimmedQuery, trimmedCategory || undefined);
        return;
      }

      // Default navigation
      const params = new URLSearchParams({ query: trimmedQuery });
      if (trimmedCategory) {
        params.set('category', trimmedCategory);
      }
      if (trimmedSubCategory) {
        params.set('subcategory', trimmedSubCategory);
      }

      router.push(`/shop?${params.toString()}`);
    },
    [
      query,
      selectedCategory,
      selectedSubCategory,
      onSearch,
      router,
      saveToHistory,
    ]
  );

  const handleCategorySelect = useCallback((categorySlug: string) => {
    setSelectedCategory(categorySlug);
    setSelectedSubCategory(''); // Clear subcategory when main category is selected
    setMenuOpen(false);
    inputRef.current?.focus();
  }, []);

  const handleSubCategorySelect = useCallback(
    (categorySlug: string, subcategorySlug: string) => {
      setSelectedCategory(categorySlug); // Keep the main category for URL
      setSelectedSubCategory(subcategorySlug);
      setMenuOpen(false);
      inputRef.current?.focus();
    },
    []
  );

  const handleSuggestionClick = useCallback(
    (suggestion: string) => {
      setQuery(suggestion);
      setShowSuggestions(false);

      // Trigger search immediately
      const trimmedCategory = selectedCategory.trim();
      const trimmedSubCategory = selectedSubCategory.trim();

      saveToHistory(suggestion);

      if (onSearch) {
        onSearch(suggestion, trimmedCategory || undefined);
        return;
      }

      const params = new URLSearchParams({ query: suggestion });
      if (trimmedCategory) {
        params.set('category', trimmedCategory);
      }

      if (trimmedSubCategory) {
        params.set('subcategory', trimmedSubCategory);
      }

      router.push(`/shop?${params.toString()}`);
    },
    [selectedCategory, selectedSubCategory, onSearch, router, saveToHistory]
  );

  const selectedCategoryName = useMemo(() => {
    // If a subcategory is selected, show the subcategory name
    if (selectedSubCategory) {
      // Find the category that contains this subcategory
      for (const category of categories) {
        if (category.children) {
          const subcategory = category.children.find(
            (sub) => sub.slug.trim() === selectedSubCategory
          );
          if (subcategory) {
            return subcategory.name;
          }
        }
      }
      return 'Unknown Subcategory';
    }

    // If a main category is selected, show the category name
    if (selectedCategory) {
      const category = categories.find(
        (c) => c.slug.trim() === selectedCategory
      );
      return category?.name || 'Unknown Category';
    }

    // Default to "All Categories"
    return 'All Categories';
  }, [selectedCategory, selectedSubCategory, categories]);

  const POPULAR_SL_SEARCHES = useMemo(
    () => [
      'Toyota Premio 260',
      'Honda Vezel RU3 Cabin Filter',
      'Suzuki Wagon R Stingray',
      'Toyota Aqua Hybrid Oil Filter',
      'Honda Fit GP5',
      'Nissan Leaf EV',
      'BMW 120d Coupe E82',
      'Toyota Land Cruiser Prado',
      'Suzuki Alto / Japanese',
      'Toyota Corolla Axio',
      'Mitsubishi Montero / Outlander',
      'Honda Grace Hybrid Filter',
    ],
    []
  );

  const filteredSuggestions = useMemo(() => {
    if (!query.trim()) {
      return searchHistory.length > 0 ? searchHistory : POPULAR_SL_SEARCHES.slice(0, 5);
    }
    const historyMatches = searchHistory.filter((item) =>
      item.toLowerCase().includes(query.toLowerCase())
    );
    const vehicleMatches = POPULAR_SL_SEARCHES.filter((item) =>
      item.toLowerCase().includes(query.toLowerCase())
    );
    return Array.from(new Set([...historyMatches, ...vehicleMatches])).slice(0, 8);
  }, [query, searchHistory, POPULAR_SL_SEARCHES]);

  // Responsive classes based on variant
  const containerClasses = useMemo(() => {
    const base = 'w-full relative';
    switch (variant) {
      case 'compact':
        return `${base} h-10`;
      case 'mobile':
        return `${base} h-12`;
      default:
        return `${base} h-[48px] max-w-[700px]`;
    }
  }, [variant]);

  const inputClasses = useMemo(() => {
    const base =
      'w-full h-full flex items-center bg-[#F4F7FB]/90 border border-slate-300/90 rounded-xl transition-all duration-300 focus-within:bg-white focus-within:shadow-[0_0_0_4px_rgba(255,0,62,0.14)] focus-within:border-[#ff003eeb] overflow-hidden';
    return `${base} ${className}`;
  }, [className]);

  return (
    <div className={containerClasses}>
      <form ref={formRef} onSubmit={handleSearch} className="w-full h-full">
        <div className={inputClasses}>
          {/* Categories Dropdown */}
          {variant !== 'mobile' && (
            <>
              <div className="relative flex items-center pl-[15px] pr-[15px] min-w-[170px] flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  className="flex w-full items-center justify-between text-[14px] font-medium text-[#0B1320] hover:text-[#C2002F] transition-colors min-w-0"
                  aria-label="Select category"
                  aria-expanded={menuOpen}
                  aria-haspopup="listbox"
                >
                  <span className="truncate">
                    {selectedCategoryName}
                  </span>
                  <svg
                    className={`ml-1 lg:ml-2 w-[18px] h-[18px] transition-transform duration-200 flex-shrink-0 ${
                      menuOpen ? 'rotate-180' : ''
                    }`}
                    fill="none"
                    strokeWidth="2"
                    stroke="#64748B"
                    viewBox="0 0 25 25"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M6 9l6 6 6-6"
                    />
                  </svg>
                </button>

                {/* Category Dropdown */}
                {menuOpen && (
                  <div
                    ref={dropdownRef}
                    className="absolute top-full left-0 z-50 w-52 lg:w-60 mt-2 bg-white/95 backdrop-blur-xl border border-[#DCE3EC] rounded-xl shadow-glass max-h-64 overflow-y-auto"
                    role="listbox"
                  >
                    {isLoading ? (
                      <div className="px-4 py-3 text-sm text-slate-500">
                        Loading...
                      </div>
                    ) : error ? (
                      <div className="px-4 py-3 text-sm text-red-600">
                        {error}
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            handleCategorySelect('');
                            setSelectedSubCategory(''); // Clear subcategory as well
                          }}
                          className="w-full text-left px-4 py-2 text-sm text-[#0B1320] hover:bg-[#FFF0F3] focus:bg-[#FFF0F3] focus:outline-none"
                          role="option"
                          aria-selected={
                            !selectedCategory && !selectedSubCategory
                          }
                        >
                          All Categories
                        </button>
                        {categories.map((category) => (
                          <div
                            key={category.id}
                            className="border-b border-slate-100 last:border-b-0"
                          >
                            {/* Main Category */}
                            <button
                              type="button"
                              onClick={() =>
                                handleCategorySelect(category.slug.trim())
                              }
                              className="w-full text-left px-4 py-2.5 text-sm font-semibold text-[#0B1320] hover:bg-[#FFF0F3] focus:bg-[#FFF0F3] focus:outline-none flex items-center justify-between group"
                              role="option"
                              aria-selected={
                                selectedCategory === category.slug.trim() &&
                                !selectedSubCategory
                              }
                            >
                              <span className="flex items-center">
                                {category.name}
                              </span>
                              {category.children &&
                                category.children.length > 0 && (
                                  <div className="flex items-center">
                                    <span className="text-xs text-[#475569] bg-[#E8EEF5] px-2 py-0.5 rounded-full">
                                      {category.children.length}
                                    </span>
                                  </div>
                                )}
                            </button>

                            {/* Subcategories */}
                            {category.children &&
                              category.children.length > 0 && (
                                <div className="bg-[#F4F7FB]/80 border-l-2 border-[#FF003E]/35 ml-4">
                                  {category.children.map((subcategory) => (
                                    <button
                                      key={`${category.id}-${subcategory.id}`}
                                      type="button"
                                      onClick={() =>
                                        handleSubCategorySelect(
                                          `${category.slug.trim()}`,
                                          `${subcategory.slug.trim()}`
                                        )
                                      }
                                      className="w-full text-left pl-6 pr-4 py-2 text-sm text-[#334155] hover:bg-[#FFF0F3] focus:bg-[#FFF0F3] focus:outline-none relative border-b border-slate-100 last:border-b-0 group"
                                      role="option"
                                      aria-selected={
                                        selectedCategory ===
                                          category.slug.trim() &&
                                        selectedSubCategory ===
                                          subcategory.slug.trim()
                                      }
                                    >
                                      <div className="flex items-center">
                                        <span className="group-hover:text-[#C2002F]">
                                          {subcategory.name}
                                        </span>
                                      </div>
                                      {/* Connection line */}
                                      <div className="absolute left-2 top-0 w-4 h-full flex items-center">
                                        <div className="w-2 h-px bg-slate-300"></div>
                                      </div>
                                    </button>
                                  ))}
                                </div>
                              )}
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Divider */}
              <div className="w-[1px] h-[24px] bg-slate-300"></div>
            </>
          )}

          {/* Search Input */}
          <div className="flex-1 px-[16px] relative h-full flex items-center">
            <input
              ref={inputRef}
              type="text"
              className="w-full h-full border-none outline-none ring-0 shadow-none focus:ring-0 focus:ring-offset-0 focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:outline-none bg-transparent text-[14px] font-medium text-[#0B1320] placeholder:text-[#64748B] placeholder:text-[14px] placeholder:font-normal pr-8"
              placeholder={placeholder}
              value={query}
              onChange={handleInputChange}
              onFocus={() => {
                if (
                  !justCleared &&
                  (query.trim() || searchHistory.length > 0)
                ) {
                  setShowSuggestions(true);
                }
              }}
              autoComplete="off"
              spellCheck="false"
              aria-label="Search input"
            />

            {/* Clear Button */}
            {query.trim() && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setShowSuggestions(false);
                  setJustCleared(true);

                  // Trigger search with empty query
                  const params = new URLSearchParams();
                  if (selectedCategory.trim()) {
                    params.set('category', selectedCategory.trim());
                  }
                  if (selectedSubCategory.trim()) {
                    params.set('subcategory', selectedSubCategory.trim());
                  }

                  if (onSearch) {
                    onSearch('', selectedCategory.trim() || undefined);
                  } else {
                    router.push(
                      `/shop${params.toString() ? '?' + params.toString() : ''}`
                    );
                  }

                  // Focus back to input after a brief delay to prevent onFocus from showing suggestions
                  setTimeout(() => {
                    if (inputRef.current) {
                      inputRef.current.focus();
                    }
                    // Reset the flag after focus
                    setTimeout(() => setJustCleared(false), 50);
                  }, 100);
                }}
                className="absolute right-2 top-1/2 transform -translate-y-1/2 w-5 h-5 flex items-center justify-center text-slate-400 hover:text-[#0B1320] transition-colors"
                aria-label="Clear search"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            )}

            {/* Search Suggestions */}
            {showSuggestions && (query.trim() || searchHistory.length > 0) && (
              <div className="absolute top-full left-0 right-0 z-50 mt-2 bg-white/95 backdrop-blur-xl border border-[#DCE3EC] rounded-xl shadow-glass max-h-64 overflow-y-auto">
                {query.trim() && (
                  <div className="px-4 py-2 text-xs text-slate-500 border-b border-slate-100">
                    Search for `&quot;{query}&quot;`
                  </div>
                )}

                {filteredSuggestions.length > 0 && (
                  <>
                    {!query.trim() && (
                      <div className="px-4 py-2 text-xs text-slate-500 border-b border-slate-100">
                        Recent searches
                      </div>
                    )}
                    {filteredSuggestions.map((suggestion, index) => (
                      <button
                        key={index}
                        type="button"
                        onClick={() => handleSuggestionClick(suggestion)}
                        className="w-full text-left px-4 py-2 text-sm text-[#0B1320] hover:bg-[#FFF0F3] focus:bg-[#FFF0F3] focus:outline-none flex items-center"
                      >
                        <svg
                          className="w-4 h-4 mr-3 text-[#ff003eeb]"
                          fill="currentColor"
                          viewBox="0 0 20 20"
                        >
                          <path
                            fillRule="evenodd"
                            d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
                            clipRule="evenodd"
                          />
                        </svg>
                        {suggestion}
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Search Button */}
          <button
            type="submit"
            className="flex items-center justify-center px-[22px] h-full bg-[#ff003eeb] hover:bg-[#ff003eeb] hover:brightness-95 active:bg-[#ff003eeb] active:brightness-90 active:scale-[0.96] focus-visible:ring-inset focus-visible:ring-offset-0 focus-visible:ring-white/70 disabled:bg-[#ff003eeb] disabled:text-white disabled:opacity-80 disabled:cursor-not-allowed text-white font-heading font-bold text-[13px] uppercase tracking-[0.6px] transition-all duration-150"
            aria-label="Search"
            disabled={!query.trim()}
          >
            SEARCH
          </button>
        </div>
      </form>
    </div>
  );
}

// Main component with Suspense wrapper
const SearchBar: React.FC<SearchBarProps> = (props) => {
  return (
    <Suspense fallback={<Skeleton height="100%" />}>
      <SearchBarContent {...props} />
    </Suspense>
  );
};

export default SearchBar;
