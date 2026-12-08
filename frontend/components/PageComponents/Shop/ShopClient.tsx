'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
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
  const [orderBy, setOrderBy] = useState(DEFAULT_SHOP_ORDER_BY);

  // Restore saved view mode (tile/grid vs list) from localStorage on mount
  useEffect(() => {
    setViewType(getSavedShopViewMode());
  }, []);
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

  // Trigger fetch when filters, orderBy, page, or vehicle selection changes
  useEffect(() => {
    const allFilters = [...filters];
    if (selectedVehicle?.brand) {
      allFilters.push({ type: 'brand', id: 0, name: selectedVehicle.brand });
    }
    if (selectedVehicle?.model) {
      allFilters.push({ type: 'model', id: 0, name: selectedVehicle.model });
    }
    debouncedFetchData(orderBy, page, allFilters);
  }, [orderBy, page, filters, selectedVehicle?.brand, selectedVehicle?.model, debouncedFetchData]);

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
    return <ShopPageSkeleton viewType={viewType} count={pageSize} />;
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
      {/* 1. Top Breadcrumbs */}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 pt-6 mb-8">
        <div className="flex items-center gap-2 text-[14px] text-gray-500 font-medium">
          <Link href="/" className="hover:text-[#e05c0b] transition-colors">Home</Link>
          <span className="text-gray-400">/</span>
          {activeParentCategory ? (
            <>
              <Link href="/shop" className="hover:text-[#e05c0b] transition-colors">Shop</Link>
              <span className="text-gray-400">/</span>
              {activeSubCategory ? (
                <>
                  <Link
                    href={`/shop?category=${encodeURIComponent(activeParentCategory.slug)}`}
                    className="hover:text-[#e05c0b] transition-colors"
                  >
                    {activeParentCategory.name}
                  </Link>
                  <span className="text-gray-400">/</span>
                  <span className="text-gray-900">{activeSubCategory.name}</span>
                </>
              ) : (
                <span className="text-gray-900">{activeParentCategory.name}</span>
              )}
            </>
          ) : activeFilterLabel ? (
            <>
              <Link href="/shop" className="hover:text-[#e05c0b] transition-colors">Shop</Link>
              <span className="text-gray-400">/</span>
              <span className="text-gray-900">{activeFilterLabel}</span>
            </>
          ) : (
            <span className="text-gray-900">Shop</span>
          )}
        </div>
      </div>

      <div className="container mx-auto px-4 sm:px-6 lg:px-8">

        {/* Main Grid with Sidebar */}
        <div className="grid grid-cols-12 gap-8">
          {/* Sidebar */}
          <div className="col-span-12 lg:col-span-3">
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
              viewType={viewType}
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
              viewType={viewType}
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

        {/* 5. Bottom Description Block */}
        <div className="mt-20 border-t border-gray-100 pt-16">
          <p className="text-gray-500 text-[14px] leading-relaxed mb-8">
            The transmission and drivetrain are responsible for transferring power from the engine to the wheels, enabling movement and gear control. This category includes automatic and manual transmissions, clutches, axles, driveshafts, differentials, and CV joints. These components ensure that the vehicle responds smoothly to acceleration and gear changes while maintaining fuel efficiency and torque delivery. A well-maintained drivetrain is key to seamless driving performance and handling.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10">
            <div className="relative w-full h-[280px] rounded-2xl overflow-hidden bg-gray-100 group">
               <Image src="/img/banners/mechanic1.jpg" alt="Mechanic" fill className="object-cover opacity-80 group-hover:scale-105 transition-transform duration-700" />
            </div>
            <div className="relative w-full h-[280px] rounded-2xl overflow-hidden bg-gray-100 group">
               <Image src="/img/banners/mechanic2.jpg" alt="Mechanic" fill className="object-cover opacity-80 group-hover:scale-105 transition-transform duration-700" />
            </div>
          </div>
          <p className="text-gray-500 text-[14px] leading-relaxed mb-5">
            The braking system is essential for vehicle safety, allowing the driver to slow down, stop, or maintain control under various driving conditions. It includes brake pads, rotors, calipers, drums, master cylinders, and ABS modules. Each component plays a vital role in providing reliable stopping power and maintaining stability during braking. Regular inspection and replacement of worn brake parts are crucial for driver safety and system effectiveness.
          </p>
          <ul className="list-none space-y-3 text-[14px] text-gray-500">
            <li className="flex items-start gap-2">
              <span className="text-gray-300 mt-1">•</span> Cabin components that enhance comfort, safety, and driver control.
            </li>
            <li className="flex items-start gap-2">
              <span className="text-gray-300 mt-1">•</span> Includes bumpers, mirrors, fenders, grilles, and door components.
            </li>
            <li className="flex items-start gap-2">
              <span className="text-gray-300 mt-1">•</span> Components include mufflers, catalytic converters, and oxygen sensors.
            </li>
            <li className="flex items-start gap-2">
              <span className="text-gray-300 mt-1">•</span> Helps meet environmental standards while improving engine efficiency.
            </li>
            <li className="flex items-start gap-2">
              <span className="text-gray-300 mt-1">•</span> Designed for functionality, ergonomics, and passenger experience.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default ShopClient;
