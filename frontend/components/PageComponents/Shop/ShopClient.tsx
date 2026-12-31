'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { fetchCategories } from '@/services/api';
import { fetchLocations } from '@/services/apiProducts';
import {
  Category,
  SubCategory,
  SubLocation,
  Location,
  Product,
} from '@/types/types';

import ShopHeader from '@/components/PageComponents/Shop/ShopHeader';
import ShopSidebar from '@/components/PageComponents/Shop/ShopSidebar';
import ProductsGrid from '@/components/PageComponents/Shop/ProductsGrid';
import { useProducts } from '@/hooks/useProducts';
import useFilters from '@/hooks/useFilters';
import ShopPageSkeleton, {
  SHOP_VIEW_MODE_STORAGE_KEY,
  getSavedShopViewMode,
} from '@/components/PageComponents/Shop/ShopPageSkeleton';
import { siteConfig } from '@/config/site';
import { useSelectedVehicle } from '@/context/VehicleContext';

// Content type id used by product categories (matches the home page)
const PRODUCT_CATEGORY_CONTENT_TYPE_ID = 19;
const SHOP_PAGINATION_STORAGE_KEY = 'shop_pagination_state';
const DEFAULT_SHOP_ORDER_BY = '-created_at';

interface SavedPaginationState {
  page: number;
  filterKey: string;
}

const parsePositivePage = (raw: string | null | undefined): number | null => {
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : null;
};

const getFilterKeyFromParams = (
  params: URLSearchParams | { toString(): string } | null
): string => {
  if (!params) return '';
  const clone = new URLSearchParams(params.toString());
  clone.delete('page');
  clone.sort();
  return clone.toString();
};

const readSavedPagination = (): SavedPaginationState | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SHOP_PAGINATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.page === 'number' &&
      Number.isInteger(parsed.page) &&
      parsed.page >= 1 &&
      typeof parsed.filterKey === 'string'
    ) {
      return parsed;
    }
  } catch {
    // Ignore storage errors (e.g. private browsing / corrupted JSON)
  }
  return null;
};

const writeSavedPagination = (pageNum: number, filterKey: string) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      SHOP_PAGINATION_STORAGE_KEY,
      JSON.stringify({ page: Math.max(1, pageNum), filterKey })
    );
  } catch {
    // Ignore storage errors (e.g. private browsing / quota exceeded)
  }
};

/** Flatten parent + child categories and normalise slugs (some DB slugs have trailing spaces). */
const flattenCategories = (cats: Category[]): Category[] => {
  const result: Category[] = [];
  const walk = (list: Category[]) => {
    list.forEach((cat) => {
      result.push({ ...cat, slug: (cat.slug || '').trim() });
      if (Array.isArray(cat.children) && cat.children.length > 0) {
        walk(cat.children);
      }
    });
  };
  walk(cats);
  return result;
};

const ShopClient: React.FC = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [showSkeleton, setShowSkeleton] = useState(true);
  const [initialLoaded, setInitialLoaded] = useState(false);
  const loadingStartTime = React.useRef<number | null>(null);

  const [viewType, setViewType] = useState<'list' | 'grid'>('grid');
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [orderBy, setOrderBy] = useState(DEFAULT_SHOP_ORDER_BY);

  // Restore saved view mode (tile/grid vs list) from localStorage on mount & force grid on mobile
  useEffect(() => {
    setViewType(getSavedShopViewMode());
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const syncViewport = () => setIsMobileViewport(mq.matches);
    syncViewport();
    mq.addEventListener('change', syncViewport);
    return () => mq.removeEventListener('change', syncViewport);
  }, []);
  const effectiveViewType: 'list' | 'grid' = isMobileViewport ? 'grid' : viewType;
  const [page, setPage] = useState<number>(
    () => parsePositivePage(searchParams?.get('page')) || 1
  );
  const hasInitializedPageRef = useRef(false);
  const lastFilterKeyRef = useRef<string | null>(null);
  const [totalPosts, setTotalPosts] = useState(0);
  const [products, setProducts] = useState<Product[]>([]);
  const pageSize = 12;

  const [query, setQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [locations, setLocations] = useState<Location[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subLocations, setSubLocations] = useState<SubLocation[]>([]);
  const [subCategories, setSubCategories] = useState<SubCategory[]>([]);
  const [minPrice, setMinPrice] = useState(0);
  const [maxPrice, setMaxPrice] = useState(100000);

  const [categoryOpen, setCategoryOpen] = useState(true);
  const [priceOpen, setPriceOpen] = useState(true);

  // All categories (parents + children) for slug lookups from the URL
  const allCategories = useMemo(() => flattenCategories(categories), [categories]);
  const urlCategorySlug = searchParams?.get('category')?.trim() || '';
  const urlSubCategorySlug = searchParams?.get('subcategory')?.trim() || '';
  const urlFilter = searchParams?.get('filter')?.trim() || '';
  const activeFilterLabel = useMemo(() => {
    switch (urlFilter.toLowerCase()) {
      case 'on_sale':
      case 'sale':
        return 'On Sale';
      case 'featured':
        return 'Featured';
      case 'new_arrival':
      case 'new_arrivals':
      case 'new':
        return 'New Arrivals';
      default:
        return urlFilter ? urlFilter.replace(/[_-]+/g, ' ') : '';
    }
  }, [urlFilter]);
  const activeCategory = useMemo(() => {
    if (!urlCategorySlug) return undefined;
    const needle = urlCategorySlug.toLowerCase();
    return allCategories.find(
      (cat) =>
        cat.slug.toLowerCase() === needle ||
        cat.name?.trim().toLowerCase() === needle
    );
  }, [allCategories, urlCategorySlug]);
  const { activeParentCategory, activeSubCategory } = useMemo(() => {
    if (!activeCategory) {
      return { activeParentCategory: undefined, activeSubCategory: undefined };
    }
    if (activeCategory.parent) {
      const parent = allCategories.find((c) => c.id === activeCategory.parent);
      return {
        activeParentCategory: parent || activeCategory,
        activeSubCategory: parent ? activeCategory : undefined,
      };
    }
    let matchedSub: Category | undefined;
    if (urlSubCategorySlug && Array.isArray(activeCategory.children)) {
      const subNeedle = urlSubCategorySlug.toLowerCase();
      matchedSub = activeCategory.children.find((ch) => {
        const chSlug = (ch.slug || '').trim().toLowerCase();
        const chName = (ch.name || '').trim().toLowerCase();
        const chNameSlug = chName.replace(/\s+/g, '-');
        return chSlug === subNeedle || chName === subNeedle || chNameSlug === subNeedle;
      });
    }
    return {
      activeParentCategory: activeCategory,
      activeSubCategory: matchedSub,
    };
  }, [activeCategory, allCategories, urlSubCategorySlug]);
  const categoryNotFound =
    Boolean(urlCategorySlug) && categories.length > 0 && !activeCategory;

  const {
    filters,
    setFilters,
    handleFilterChange,
    handleBack,
    handleClearAllFilters,
    filterList,
  } = useFilters({
    categories: allCategories,
    subCategories,
    locations,
    subLocations,
    setSubCategories,
    setSubLocations,
  });
  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  const { loading, error, debouncedFetchData, refetch } = useProducts({
    pageSize,
    query,
    selectedCategory,
    activeFilter: urlFilter,
    categories: allCategories,
    setProducts,
    setTotalPosts,
  });

  useEffect(() => {
    if (loading) {
      loadingStartTime.current = Date.now();
      setShowSkeleton(true);
    } else {
      const loadedTime = Date.now();
      const timeSpentLoading =
        loadedTime - (loadingStartTime.current || loadedTime);
      const minDisplayTime = siteConfig.skeletonMinTime; // ms

      if (timeSpentLoading < minDisplayTime) {
        const remainingTime = minDisplayTime - timeSpentLoading;
        setTimeout(() => {
          setShowSkeleton(false);
        }, remainingTime);
      } else {
        setShowSkeleton(false);
      }
    }
  }, [loading]);

  const syncPageToUrl = useCallback(
    (targetPage: number, mode: 'push' | 'replace' = 'push') => {
      if (typeof window === 'undefined') return;
      const safePage = Math.max(1, targetPage);
      const params = new URLSearchParams(window.location.search);
      if (safePage > 1) {
        params.set('page', String(safePage));
      } else {
        params.delete('page');
      }
      const filterKey = getFilterKeyFromParams(params);
      writeSavedPagination(safePage, filterKey);

      const nextQuery = params.toString();
      const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}`;
      const currentUrl = `${window.location.pathname}${window.location.search}`;
      if (nextUrl !== currentUrl) {
        if (mode === 'replace') {
          window.history.replaceState(null, '', nextUrl);
        } else {
          window.history.pushState(null, '', nextUrl);
        }
      }
    },
    []
  );

  // Handle URL search parameters synchronization (including persisted pagination)
  useEffect(() => {
    if (!searchParams) return;

    const urlQuery = searchParams.get('query')?.trim() || '';
    const urlCategory = searchParams.get('category')?.trim() || '';
    const urlPage = parsePositivePage(searchParams.get('page'));
    const currentFilterKey = getFilterKeyFromParams(searchParams);

    // Update local state from URL
    setQuery(urlQuery);
    setSelectedCategory(
      activeSubCategory?.slug || activeParentCategory?.slug || urlCategory
    );

    if (urlPage !== null) {
      // Explicit ?page=N in URL (reload, shared link, or browser back/forward)
      setPage(urlPage);
      writeSavedPagination(urlPage, currentFilterKey);
    } else if (!hasInitializedPageRef.current) {
      // Initial mount with no ?page= in URL: resume saved page for this filter view if available
      const saved = readSavedPagination();
      if (saved && saved.filterKey === currentFilterKey && saved.page > 1) {
        setPage(saved.page);
        syncPageToUrl(saved.page, 'replace');
      } else {
        setPage(1);
        writeSavedPagination(1, currentFilterKey);
      }
    } else if (lastFilterKeyRef.current !== currentFilterKey) {
      // Active filter/category/search changed: reset to page 1
      setPage(1);
      writeSavedPagination(1, currentFilterKey);
    } else {
      // Navigated back to page 1 (no ?page param)
      setPage(1);
      writeSavedPagination(1, currentFilterKey);
    }

    hasInitializedPageRef.current = true;
    lastFilterKeyRef.current = currentFilterKey;

    if (!urlCategory) {
      // URL has no category: clear any active category/subcategory filter
      if (
        filtersRef.current.some(
          (f) => f.type === 'categories' || f.type === 'subcategories'
        )
      ) {
        setFilters((prev) =>
          prev.filter(
            (f) => f.type !== 'categories' && f.type !== 'subcategories'
          )
        );
        setSubCategories([]);
      }
      return;
    }

    if (!activeParentCategory) return;

    // Populate subcategories list for the active parent category
    if (
      Array.isArray(activeParentCategory.children) &&
      activeParentCategory.children.length > 0
    ) {
      setSubCategories(
        activeParentCategory.children.map((ch) => ({
          id: ch.id,
          name: ch.name,
          slug: ch.slug,
          parent_id: activeParentCategory.id,
        }))
      );
    }

    // Sync filters state to match URL (parent category + optional subcategory)
    const curCat = filtersRef.current.find((f) => f.type === 'categories');
    const curSub = filtersRef.current.find((f) => f.type === 'subcategories');
    const targetSubId = activeSubCategory?.id;

    if (curCat?.id !== activeParentCategory.id || curSub?.id !== targetSubId) {
      setFilters((prev) => {
        const base = prev.filter(
          (f) => f.type !== 'categories' && f.type !== 'subcategories'
        );
        base.push({
          type: 'categories',
          id: activeParentCategory.id,
          name: activeParentCategory.name,
        });
        if (activeSubCategory) {
          base.push({
            type: 'subcategories',
            id: activeSubCategory.id,
            name: activeSubCategory.name,
          });
        }
        return base;
      });
    }
  }, [searchParams, activeParentCategory, activeSubCategory, setFilters, syncPageToUrl]);

  // Fetch initial data
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const [locationsData, categoriesData] = await Promise.all([
          fetchLocations(),
          fetchCategories(0, 0, PRODUCT_CATEGORY_CONTENT_TYPE_ID),
        ]);

        setLocations(locationsData.results || []);
        setCategories(categoriesData || []);
      } catch (error) {
        console.error('❌ Error fetching initial data:', error);
      } finally {
        setInitialLoaded(true);
      }
    };

    fetchInitialData();
  }, []);

  const { selectedVehicle } = useSelectedVehicle();
  const urlBrand = searchParams?.get('brand')?.trim() || '';
  const urlModel = searchParams?.get('model')?.trim() || '';

  // Trigger fetch when filters, orderBy, page, or vehicle selection changes
  useEffect(() => {
    const allFilters = [...filters];
    const effectiveBrand = selectedVehicle?.brand || urlBrand;
    const effectiveModel = selectedVehicle?.model || urlModel;
    if (effectiveBrand) {
      allFilters.push({ type: 'brand', id: 0, name: effectiveBrand });
    }
    if (effectiveModel) {
      allFilters.push({ type: 'model', id: 0, name: effectiveModel });
    }
    debouncedFetchData(orderBy, page, allFilters);
  }, [
    orderBy,
    page,
    filters,
    selectedVehicle?.brand,
    selectedVehicle?.model,
    urlBrand,
    urlModel,
    debouncedFetchData,
  ]);

  // Handle URL pathname for category routing
  useEffect(() => {
    if (categories.length === 0) return;

    if (typeof window === 'undefined') return;

    const pathParts = window.location.pathname.split('/');
    const categorySlugIndex = pathParts.indexOf('categories');

    if (categorySlugIndex !== -1 && pathParts[categorySlugIndex + 1]) {
      const categorySlug = pathParts[categorySlugIndex + 1];
      const category = categories.find((cat) => cat.slug === categorySlug);

      if (category) {
        console.log('🔗 Category from pathname:', category);
        setSelectedCategory(category.slug);
        handleFilterChange('categories', category.id);
      }
    }
  }, [categories, handleFilterChange]);

  // Clamp page if saved/URL page exceeds total available pages for current results
  useEffect(() => {
    if (
      loading ||
      totalPosts <= 0 ||
      (Boolean(urlCategorySlug) && categories.length === 0)
    ) {
      return;
    }
    const maxPage = Math.max(1, Math.ceil(totalPosts / pageSize));
    if (page > maxPage) {
      setPage(maxPage);
      syncPageToUrl(maxPage, 'replace');
    }
  }, [loading, totalPosts, pageSize, page, urlCategorySlug, categories.length, syncPageToUrl]);

  // Event handlers
  const handleViewChange = useCallback((type: 'list' | 'grid') => {
    setViewType(type);
    try {
      window.localStorage.setItem(SHOP_VIEW_MODE_STORAGE_KEY, type);
    } catch {
      // Ignore storage errors (e.g. private browsing / quota exceeded)
    }
  }, []);

  const handleOrderChange = useCallback(
    (event: React.ChangeEvent<HTMLSelectElement>) => {
      setOrderBy(event.target.value);
      setPage(1); // Reset to first page when changing order
      syncPageToUrl(1, 'replace');
    },
    [syncPageToUrl]
  );

  const handlePageChange = useCallback(
    (newPage: number) => {
      const safePage = Math.max(1, newPage);
      setPage(safePage);
      syncPageToUrl(safePage, 'push');
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [syncPageToUrl]
  );

  // Update URL when search/filters change
  const updateURL = useCallback(
    (searchQuery: string, categorySlug: string) => {
      const params = new URLSearchParams();

      if (searchQuery.trim()) {
        params.set('query', searchQuery.trim());
      }

      if (categorySlug.trim()) {
        params.set('category', categorySlug.trim());
      }

      const newURL = params.toString() ? `/shop?${params.toString()}` : '/shop';

      // Only update URL if it's different from current
      const currentURL = `${window.location.pathname}${window.location.search}`;
      if (newURL !== currentURL) {
        router.push(newURL, { scroll: false });
      }
    },
    [router]
  );

  // Handle search from SearchBar component
  const handleSearch = useCallback(
    (searchQuery: string, categorySlug?: string) => {
      console.log('🔍 Search triggered:', { searchQuery, categorySlug });

      setQuery(searchQuery);
      setSelectedCategory(categorySlug || '');
      setPage(1); // Reset to first page

      // Update URL
      updateURL(searchQuery, categorySlug || '');
    },
    [updateURL]
  );

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalPosts);

  // Only show full-page skeleton on initial mount before sidebar/categories are ready.
  // Subsequent filter/category changes keep filters mounted and only show loading in ProductsGrid.
  if (!initialLoaded && showSkeleton && products.length === 0 && !query && !selectedCategory) {
    return <ShopPageSkeleton viewType={effectiveViewType} count={pageSize} />;
  }

  if (error) {
    return (
      <div className="shop-section container mx-auto my-5 px-4 sm:px-6 lg:px-8">
        <div className="text-center py-12">
          <div className="text-red-600 mb-4">
            <svg
              className="mx-auto h-12 w-12"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z"
              />
            </svg>
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Error Loading Products
          </h3>
          <p className="text-gray-500 mb-4">{error}</p>
          <button
            onClick={refetch}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="bg-white min-h-screen pb-12">
      {/* 1. Top Breadcrumbs (+ Mobile Sort By left of Breadcrumb & Product Count Row) */}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 pt-4 md:pt-6 mb-4 md:mb-8">
        <div className="flex items-center justify-between md:justify-start gap-2.5">
          {/* Mobile Sort By (Left of Breadcrumb Row) */}
          <div className="flex md:hidden items-center gap-1.5 shrink-0">
            <label htmlFor="mobile-shop-sort" className="text-[12px] font-bold text-gray-700 whitespace-nowrap">
              Sort by:
            </label>
            <select
              id="mobile-shop-sort"
              value={orderBy}
              onChange={handleOrderChange}
              aria-label="Sort products"
              className="border border-gray-200 rounded-lg px-2 py-1 text-[12px] text-gray-700 bg-gray-50 focus:outline-none focus:ring-1 focus:ring-[#ff003eeb] cursor-pointer max-w-[145px]"
            >
              <option value="-created_at">Newest First</option>
              <option value="created_at">Oldest First</option>
              <option value="price">Price: Low to High</option>
              <option value="-price">Price: High to Low</option>
              <option value="title">Name: A to Z</option>
              <option value="-title">Name: Z to A</option>
            </select>
          </div>

          {/* Breadcrumb Trail */}
          <div className="flex items-center gap-1.5 sm:gap-2 text-[12px] sm:text-[14px] text-gray-500 font-medium min-w-0 justify-end md:justify-start overflow-x-auto whitespace-nowrap">
            <Link href="/" className="hover:text-[#C2002F] transition-colors shrink-0">Home</Link>
            <span className="text-gray-400 shrink-0">/</span>
            {activeParentCategory ? (
              <>
                <Link href="/shop" className="hover:text-[#C2002F] transition-colors shrink-0">Shop</Link>
                <span className="text-gray-400 shrink-0">/</span>
                {activeSubCategory ? (
                  <>
                    <Link
                      href={`/shop?category=${encodeURIComponent(activeParentCategory.slug)}`}
                      className="hover:text-[#C2002F] transition-colors truncate"
                    >
                      {activeParentCategory.name}
                    </Link>
                    <span className="text-gray-400 shrink-0">/</span>
                    <span className="text-gray-900 truncate">{activeSubCategory.name}</span>
                  </>
                ) : (
                  <span className="text-gray-900 truncate">{activeParentCategory.name}</span>
                )}
              </>
            ) : activeFilterLabel ? (
              <>
                <Link href="/shop" className="hover:text-[#C2002F] transition-colors shrink-0">Shop</Link>
                <span className="text-gray-400 shrink-0">/</span>
                <span className="text-gray-900 truncate">{activeFilterLabel}</span>
              </>
            ) : (
              <span className="text-gray-900 shrink-0">Shop</span>
            )}
          </div>
        </div>

        {/* Mobile Product Count Row */}
        <div className="md:hidden mt-2 pt-2 border-t border-gray-100 text-[12px] text-gray-600 font-medium">
          {query ? (
            <span>Search results for <strong>&quot;{query}&quot;</strong> ({totalPosts} products)</span>
          ) : (
            <span>There are {totalPosts} products.</span>
          )}
        </div>
      </div>

      <div className="container mx-auto px-4 sm:px-6 lg:px-8">

        {/* Main Grid with Sidebar */}
        <div className="grid grid-cols-12 gap-6 lg:gap-8">
          {/* Sidebar */}
          <div className="hidden lg:block lg:col-span-3">
            <ShopSidebar
              categories={categories}
              subCategories={subCategories}
              filters={filters}
              categoryOpen={categoryOpen}
              priceOpen={priceOpen}
              minPrice={minPrice}
              maxPrice={maxPrice}
              onCategoryToggle={setCategoryOpen}
              onPriceToggle={setPriceOpen}
              onMinPriceChange={setMinPrice}
              onMaxPriceChange={setMaxPrice}
              onFilterChange={(type: string, id: number) => {
                setPage(1);
                void handleFilterChange(
                  type as 'categories' | 'locations' | 'subcategories' | 'sublocations',
                  id
                );
              }}
              onBack={(type) => {
                setPage(1);
                handleBack(type);
              }}
              onPriceFilter={(min, max) => {
                setPage(1);
                syncPageToUrl(1, 'replace');
                setFilters((prev) => [
                  ...prev.filter((f) => f.type !== 'price'),
                  { type: 'price', id: 0, name: `${min}-${max}`, min, max },
                ]);
              }}
            />
          </div>

          {/* Main Grid Area */}
          <div className="col-span-12 lg:col-span-9">
            <ShopHeader
              query={query}
              start={start}
              end={end}
              totalPosts={totalPosts}
              filters={filters}
              filterList={filterList}
              orderBy={orderBy}
              viewType={effectiveViewType}
              onClearAllFilters={() => {
                setPage(1);
                writeSavedPagination(1, '');
                handleClearAllFilters();
              }}
              onOrderChange={handleOrderChange}
              onViewChange={handleViewChange}
              onSearch={handleSearch}
            />
            <ProductsGrid
              products={categoryNotFound ? [] : products}
              viewType={effectiveViewType}
              page={page}
              totalPosts={categoryNotFound ? 0 : totalPosts}
              pageSize={pageSize}
              loading={loading || (Boolean(urlCategorySlug) && categories.length === 0)}
              onPageChange={handlePageChange}
              emptyTitle={
                categoryNotFound
                  ? 'Category not found'
                  : activeCategory
                    ? `No products in ${activeCategory.name} yet`
                    : query
                      ? `No results for "${query}"`
                      : 'No products found'
              }
              emptyDescription={
                categoryNotFound
                  ? `We couldn't find a category called "${urlCategorySlug}". It may have been renamed or removed.`
                  : activeCategory
                    ? "We're restocking this category. Browse our full catalogue or check back soon."
                    : 'Try adjusting your filters or search terms.'
              }
              onClearFilters={() => {
                setPage(1);
                writeSavedPagination(1, '');
                handleClearAllFilters();
                setQuery('');
                setSelectedCategory('');
                router.push('/shop', { scroll: false });
              }}
            />
          </div>
        </div>

        {/* 5. Bottom Catalog & Fulfillment Overview */}
        <div className="mt-16 border-t border-[#DCE4EE] pt-10">
          <div className="glass-panel rounded-2xl p-6 sm:p-8">
            <h2 className="font-heading text-lg font-bold text-[#0F172A] mb-3">
              Curated Fast-Moving Maintenance Parts &amp; Tier-1 Car Care — Island-Wide Across Sri Lanka
            </h2>
            <p className="text-[#475569] text-sm leading-relaxed mb-4">
              Logivis Automotive specializes in 82 curated, courier-friendly (&lt; 2.00 kg) genuine
              replacement components and detailing essentials tailored for Sri Lanka&apos;s primary
              vehicle fleet: Toyota (Aqua, Prius, Axio, Premio, Vitz), Honda (Vezel, Fit, Civic,
              Grace), Nissan (Leaf, X-Trail, Dayz), and Suzuki (Wagon R, Alto, Swift, Spacia) —
              serving vehicle owners and workshops island-wide.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-[#475569]">
              <div className="bg-white/90 border border-[#DCE4EE] rounded-xl p-4 shadow-2xs">
                <strong className="block text-[#0F172A] font-heading mb-1">
                  100% Genuine Authenticity
                </strong>
                Direct-sourced OEM filters, spark plugs, brake pads, hybrid wipers, and synthetic
                fluids with zero counterfeit risk.
              </div>
              <div className="bg-white/90 border border-[#DCE4EE] rounded-xl p-4 shadow-2xs">
                <strong className="block text-[#0F172A] font-heading mb-1">
                  1–2 Business Day Island-Wide Courier
                </strong>
                Fast, reliable courier delivery across Sri Lanka with free standard shipping on orders over Rs. 5,000.
              </div>
              <div className="bg-white/90 border border-[#DCE4EE] rounded-xl p-4 shadow-2xs">
                <strong className="block text-[#0F172A] font-heading mb-1">
                  Chassis-Verified Fitment Help
                </strong>
                Not sure about your chassis code? Reach our island-wide fitment desk on{' '}
                <span className="font-mono font-semibold text-[#C2002F]">077 3700 121</span>.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ShopClient;
