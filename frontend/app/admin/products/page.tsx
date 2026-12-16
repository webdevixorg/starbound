'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useContent } from '@/context/ContentContext';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import { changePostStatus, deletePost } from '@/services/api';
import { fetchPostsAuth } from '@/services/api';
import { Product } from '@/types/types';
import LoadingSpinner from '@/components/Common/Loading';
import SafeImage from '@/components/UI/SafeImage';
import { getPublicImageUrl } from '@/helpers/media';
import { stripHtmlTags } from '@/helpers/common';

const ProductsListPage: React.FC = () => {
  const pathname = usePathname();
  const { contentTypes, loading: contentLoading } = useContent();
  const { baseCurrency } = useSiteSettings();

  const formatPrice = (price: number) => {
    const code = (baseCurrency || 'LKR').match(/[A-Z]{3}/)?.[0] || 'LKR';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
    }).format(price);
  };

  const [contentTypeId, setContentTypeId] = useState<number>(0);
  const [contentType, setContentType] = useState<string>('');
  const [products, setProducts] = useState<{ [key: string]: Product[] }>({
    draft: [],
    published: [],
    archived: [],
    deleted: [],
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPages, setCurrentPages] = useState<{ [key: string]: number }>({
    draft: 1,
    published: 1,
    archived: 1,
    deleted: 1,
  });
  const [totalPages, setTotalPages] = useState<{ [key: string]: number }>({
    draft: 1,
    published: 1,
    archived: 1,
    deleted: 1,
  });
  const [pageSize] = useState<number>(10);
  const [activeTab, setActiveTab] = useState<string>('published');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchInput, setSearchInput] = useState<string>('');
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [productCounts, setProductCounts] = useState<{ [key: string]: number }>(
    {
      draft: 0,
      published: 0,
      archived: 0,
      deleted: 0,
    }
  );
  // Selected IDs for bulk actions in Trash
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const matchedContentType = useMemo(() => {
    if (Array.isArray(contentTypes)) {
      return contentTypes.find(
        (contentType: { id: number }) => contentType.id === contentTypeId
      );
    }
    return null;
  }, [contentTypes, contentTypeId]);

  // Fetch content type on pathname change
  useEffect(() => {
    if (contentLoading || !contentTypes) return;

    // Extract the base path from pathname
    const pathSegments = (pathname ?? '').split('/').filter(Boolean);
    const basePath = pathSegments[pathSegments.length - 1]; // Get last segment (products)

    // Remove trailing "s" if it exists
    let contentTypeName = basePath;
    if (basePath.endsWith('s')) {
      contentTypeName = basePath.slice(0, -1);
    }

    const matchedContentType = Array.isArray(contentTypes)
      ? contentTypes.find(
          (contentType: { model: string }) =>
            contentType.model === contentTypeName
        )
      : undefined;

    if (matchedContentType) {
      setContentTypeId(matchedContentType.id);
      setContentType(matchedContentType.model);
    }
  }, [contentTypes, contentLoading, pathname]);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput);
      setIsSearching(false);
    }, 500); // Wait 500ms after user stops typing

    if (searchInput !== searchQuery) {
      setIsSearching(true);
    }

    return () => {
      clearTimeout(timer);
    };
  }, [searchInput, searchQuery]);

  useEffect(() => {
    if (contentLoading || !matchedContentType) return;

    const loadProductsByStatus = async (
      status: string,
      page: number,
      search: string = ''
    ) => {
      try {
        setLoading(true);
        const response = await fetchPostsAuth<Product>(
          page,
          pageSize,
          status,
          matchedContentType.model,
          search
        );

        setProducts((prev) => ({
          ...prev,
          [status]: response.results,
        }));

        setTotalPages((prev) => ({
          ...prev,
          [status]: Math.ceil(response.count / pageSize),
        }));

        setProductCounts((prev) => ({
          ...prev,
          [status]: response.count,
        }));
      } catch (error) {
        console.error(`Error fetching ${status} products:`, error);
        setError(`Error fetching ${status} products`);
      } finally {
        setLoading(false);
      }
    };

    const loadAllCounts = async (search: string = '') => {
      try {
        const statuses = ['draft', 'published', 'archived', 'deleted'];
        const countPromises = statuses.map(async (status) => {
          const response = await fetchPostsAuth<Product>(
            1,
            1, // Only fetch 1 item to get the count
            status,
            matchedContentType.model,
            search
          );
          return { status, count: response.count };
        });

        const results = await Promise.all(countPromises);

        const newCounts: { [key: string]: number } = {};
        results.forEach(({ status, count }) => {
          newCounts[status] = count;
        });

        setProductCounts(newCounts);
      } catch (error) {
        console.error('Error fetching product counts:', error);
      }
    };

    if (contentTypeId) {
      // Load counts for all tabs
      loadAllCounts(searchQuery);
      // Load products for active tab
      loadProductsByStatus(activeTab, currentPages[activeTab], searchQuery);
    }
  }, [
    contentTypeId,
    activeTab,
    currentPages,
    matchedContentType,
    pageSize,
    contentLoading,
    searchQuery, // Add searchQuery to dependencies
  ]);

  const handleStatusChange = async (slug: string, newStatus: string) => {
    try {
      await changePostStatus(slug, contentType, newStatus);

      // Remove from current tab
      setProducts((prev) => ({
        ...prev,
        [activeTab]: prev[activeTab].filter((post) => post.slug !== slug),
      }));

      // Determine destination tab based on status
      const destinationTab = newStatus.toLowerCase();

      // Update counts - decrease current tab, increase destination tab
      setProductCounts((prev) => ({
        ...prev,
        [activeTab]: prev[activeTab] - 1,
        [destinationTab]: prev[destinationTab] + 1,
      }));

      // Reload current tab to update pagination
      const response = await fetchPostsAuth<Product>(
        currentPages[activeTab],
        pageSize,
        activeTab,
        contentType,
        searchQuery
      );

      setProducts((prev) => ({
        ...prev,
        [activeTab]: response.results,
      }));

      setTotalPages((prev) => ({
        ...prev,
        [activeTab]: Math.ceil(response.count / pageSize),
      }));
    } catch (error) {
      console.error('Error changing product status:', error);
      setError('Error changing product status');
    }
  };

  const handleEmptyTrash = async () => {
    try {
      const posts = products.deleted;
      // Permanently delete all trashed products
      await Promise.all(
        posts.map((post) => deletePost(post.slug, contentType))
      );
      // Refresh state
      setProducts((prev) => ({ ...prev, deleted: [] }));
      setProductCounts((prev) => ({ ...prev, deleted: 0 }));
      // Clear selections
      setSelectedIds([]);
      // Reload counts and list
      // Note: In a production app, consider triggering a full refetch or proper state management
    } catch (error) {
      console.error('Error emptying trash:', error);
      setError('Error emptying trash');
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) return;
    try {
      await Promise.all(
        selectedIds.map((slug) => deletePost(slug, contentType))
      );
      // Remove deleted items from state
      setProducts((prev) => ({
        ...prev,
        deleted: prev.deleted.filter((p) => !selectedIds.includes(p.slug)),
      }));
      // Update counts
      setProductCounts((prev) => ({
        ...prev,
        deleted: prev.deleted - selectedIds.length,
      }));
      setSelectedIds([]);
    } catch (error) {
      console.error('Error deleting selected items:', error);
      setError('Error deleting selected items');
    }
  };

  const handleTrash = async (slug: string) => {
    await handleStatusChange(slug, 'deleted');
  };

  const handleRestore = async (slug: string) => {
    await handleStatusChange(slug, 'published');
  };

  const handleDelete = async (slug: string) => {
    try {
      await deletePost(slug, contentType);
      setProducts((prev) => ({
        ...prev,
        [activeTab]: prev[activeTab].filter((post) => post.slug !== slug),
      }));
      setProductCounts((prev) => ({
        ...prev,
        [activeTab]: prev[activeTab] - 1,
      }));
    } catch (error) {
      console.error('Error deleting post:', error);
      setError('Error deleting post');
    }
  };

  const handlePreviousPage = () => {
    if (currentPages[activeTab] > 1) {
      setCurrentPages((prev) => ({
        ...prev,
        [activeTab]: prev[activeTab] - 1,
      }));
    }
  };

  const handleNextPage = () => {
    if (currentPages[activeTab] < totalPages[activeTab]) {
      setCurrentPages((prev) => ({
        ...prev,
        [activeTab]: prev[activeTab] + 1,
      }));
    }
  };

  const handleFirstPage = () => {
    setCurrentPages((prev) => ({
      ...prev,
      [activeTab]: 1,
    }));
  };

  const handleLastPage = () => {
    setCurrentPages((prev) => ({
      ...prev,
      [activeTab]: totalPages[activeTab],
    }));
  };

  const posts = products[activeTab] || [];
  const currentPage = currentPages[activeTab];
  const currentTotalPages = totalPages[activeTab];
  const viewType = contentType === 'product' ? 'shop' : contentType + 's';

  if (loading) {
    return (
      <div className="mx-auto relative z-10">
        <LoadingSpinner />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto relative z-10">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg
                className="h-5 w-5 text-red-400"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">Error</h3>
              <div className="mt-2 text-sm text-red-700">
                <p>{error}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto relative z-10">
        {/* Header Card */}
        <div className="mb-6 p-5 sm:p-6 rounded-2xl bg-white/60 backdrop-blur-2xl border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)] relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
            <div className="flex items-center gap-3.5">
              <div className="flex items-center justify-center w-11 h-11 bg-gradient-to-r from-[#FF003E] to-orange-500 rounded-xl shadow-md shadow-orange-500/20 shrink-0">
                <svg
                  className="w-5 h-5 text-white"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
                  />
                </svg>
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-[#FF003E] to-orange-500 bg-clip-text text-transparent">
                  Products
                </h1>
                <p className="mt-0.5 text-xs sm:text-sm text-gray-600">
                  Manage product listings, drafts, inventory, pricing and status
                </p>
              </div>
            </div>
            <Link
              href="/admin/products/add-product"
              className="inline-flex items-center justify-center px-4 py-2.5 bg-gradient-to-r from-[#FF003E] to-orange-500 text-white text-xs sm:text-sm font-semibold rounded-xl shadow-md shadow-orange-500/20 hover:shadow-orange-500/35 hover:-translate-y-0.5 transition-all duration-200 shrink-0"
            >
              + Add New Product
            </Link>
          </div>
          {/* Decorative gradient overlay */}
          <div className="absolute top-0 right-0 -mt-4 -mr-4 w-32 h-32 bg-gradient-to-br from-orange-100 to-transparent rounded-full blur-2xl opacity-50 pointer-events-none"></div>
        </div>

        {/* Main Content Glassmorphism Card */}
        <div className="bg-white/60 backdrop-blur-2xl rounded-3xl border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden relative z-10">
          {/* Controls Bar */}
          <div className="p-6 border-b border-gray-200/50 bg-white/40">
            <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center justify-between">
              {/* Search */}
              <div className="w-full lg:max-w-md">
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <svg
                      className={`h-5 w-5 ${isSearching ? 'text-[#C2002F]' : 'text-gray-400'}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                      />
                    </svg>
                  </div>
                  <input
                    type="text"
                    className="block w-full pl-10 pr-10 py-3 border border-gray-200/80 rounded-xl leading-5 bg-white/80 placeholder-gray-400 text-gray-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] transition-all duration-200"
                    placeholder="Search products by title, description..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                  />
                  {searchInput && (
                    <button
                      onClick={() => {
                        setSearchInput('');
                        setSearchQuery('');
                      }}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 transition-colors"
                    >
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide w-full lg:w-auto bg-gray-100/70 p-1.5 rounded-2xl border border-gray-200/50">
                {[
                  { id: 'published', label: 'Published', count: productCounts.published },
                  { id: 'draft', label: 'Draft', count: productCounts.draft },
                  { id: 'archived', label: 'Archived', count: productCounts.archived },
                  { id: 'deleted', label: 'Trash', count: productCounts.deleted },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-4 py-2 text-xs font-semibold rounded-xl transition-all duration-200 whitespace-nowrap flex items-center gap-2 ${
                      activeTab === tab.id
                        ? 'bg-white text-gray-900 shadow-sm'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-white/50'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] ${
                        activeTab === tab.id
                          ? 'bg-[#FF003E]/10 text-[#C2002F] font-bold'
                          : 'bg-gray-200/70 text-gray-600'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Bulk Trash Actions */}
          {activeTab === 'deleted' && posts.length > 0 && (
            <div className="flex justify-between items-center px-6 py-3 bg-red-50/50 border-b border-red-100">
              <span className="text-xs text-red-700 font-medium">
                {selectedIds.length} item(s) selected in Trash
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleDeleteSelected}
                  disabled={selectedIds.length === 0}
                  className="bg-red-600 hover:bg-red-700 text-white px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all disabled:opacity-50 shadow-sm"
                >
                  Delete Selected
                </button>
                <button
                  onClick={handleEmptyTrash}
                  className="bg-white text-red-600 border border-red-200 hover:bg-red-50 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all shadow-sm"
                >
                  Empty Trash
                </button>
              </div>
            </div>
          )}

          <div className="p-6">
            {posts && posts.length === 0 ? (
              <div className="text-center py-20 px-6">
                <div className="w-20 h-20 bg-white/60 backdrop-blur-sm border border-white/60 rounded-3xl shadow-sm mx-auto mb-6 flex items-center justify-center">
                  <svg
                    className="w-8 h-8 text-gray-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2M4 13h2m13-8H7"
                    />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  No{' '}
                  {activeTab === 'published'
                    ? 'published'
                    : activeTab === 'deleted'
                      ? 'trashed'
                      : activeTab}{' '}
                  products
                </h3>
                <p className="text-gray-600 mb-6 max-w-sm mx-auto text-sm">
                  {activeTab === 'published'
                    ? 'Get started by creating your first product listing.'
                    : activeTab === 'deleted'
                      ? 'No products currently in trash.'
                      : `No ${activeTab} products found.`}
                </p>
                {activeTab === 'published' && (
                  <Link
                    href="/admin/products/add-product"
                    className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-[#FF003E] to-orange-500 text-white font-semibold rounded-xl shadow-lg shadow-orange-500/25 hover:shadow-orange-500/40 transition-all duration-200"
                  >
                    + Add your first product
                  </Link>
                )}
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden lg:block overflow-x-auto scrollbar-thin scroll-smooth">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        {activeTab === 'deleted' && (
                          <th className="px-6 py-3 text-left">
                            <input
                              type="checkbox"
                              checked={selectedIds.length === posts.length && posts.length > 0}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setSelectedIds(checked ? posts.map((p) => p.slug) : []);
                              }}
                              className="form-checkbox h-4 w-4 text-blue-600"
                            />
                          </th>
                        )}
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Product
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Category
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Price
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Date
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {posts.map((post) => (
                        <tr key={post.id} className="hover:bg-gray-50">
                          {activeTab === 'deleted' && (
                            <td className="px-6 py-4 whitespace-nowrap">
                              <input
                                type="checkbox"
                                checked={selectedIds.includes(post.slug)}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setSelectedIds((prev) =>
                                    checked
                                      ? [...prev, post.slug]
                                      : prev.filter((id) => id !== post.slug)
                                  );
                                }}
                                className="form-checkbox h-4 w-4 text-blue-600"
                              />
                            </td>
                          )}
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center">
                              <div className="flex-shrink-0 h-10 w-10">
                                <SafeImage
                                  alt={post.title}
                                  className="inline-block mb-2 w-full mx-auto" // Added Tailwind's max-width and center alignment classes
                                  images={[
                                    {
                                      image_path: getPublicImageUrl(
                                        'products',
                                        post.id,
                                        post.images[0]?.image_path?.replace('_full.webp', '_thumb.webp') || ''
                                      ),
                                    },
                                  ]}
                                  fallback="/images/placeholders/612x612.png"
                                  width={100}
                                  height={100}
                                />
                              </div>
                              <div className="ml-4">
                                <div className="text-sm font-medium text-gray-900">
                                  <Link
                                    href={`/admin/${contentType}s/add-product?slug=${post.slug}`}
                                    className="hover:text-blue-600 whitespace-normal break-words"
                                  >
                                    {post.title}
                                  </Link>
                                </div>
                                <div className="text-sm text-gray-500">
                                  {/* Fix 1: Safe property access with optional chaining */}
                                  {stripHtmlTags(post.short_description || '').substring(0, 50) ||
                                    'No description'}
                                  ...
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex flex-wrap gap-1">
                              {/* Fix 2: Proper key handling for categories */}
                              {post.categories
                                .filter((category) => {
                                  const name = typeof category === 'object' ? category.name : category;
                                  return name && !name.toLowerCase().replace(/\s+/g, '').includes('autopart');
                                })
                                .map((category) => (
                                <span
                                  key={
                                    typeof category === 'object'
                                      ? category.id
                                      : category
                                  }
                                  className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                                >
                                  {typeof category === 'object'
                                    ? category.name
                                    : category}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {/* Fix 3: Safe property access for price */}
                            {post.price
                              ? formatPrice(post.price)
                              : 'Contact for Price'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                post.status === 'Published'
                                  ? 'bg-green-100 text-green-800'
                                  : post.status === 'Draft'
                                    ? 'bg-yellow-100 text-yellow-800'
                                    : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {post.status}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {new Date(post.created_at).toLocaleDateString()}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                            {post.status?.toLowerCase() === 'draft' || activeTab === 'draft' ? (
                              <span
                                className="text-gray-400 cursor-not-allowed select-none"
                                title="Draft products cannot be viewed on store"
                              >
                                View
                              </span>
                            ) : (
                              <Link
                                href={`/${viewType}/${post.slug}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-600 hover:text-blue-900"
                              >
                                View
                              </Link>
                            )}
                            <Link
                              href={`/admin/${contentType}s/add-product?slug=${post.slug}`}
                              className="text-indigo-600 hover:text-indigo-900"
                            >
                              Edit
                            </Link>
                            {activeTab === 'published' && (
                              <button
                                onClick={() => handleTrash(post.slug)}
                                className="text-red-600 hover:text-red-900"
                              >
                                Trash
                              </button>
                            )}
                            {activeTab === 'deleted' && (
                              <>
                                <button
                                  onClick={() => handleRestore(post.slug)}
                                  className="text-green-600 hover:text-green-900"
                                >
                                  Restore
                                </button>
                                <button
                                  onClick={() => handleDelete(post.slug)}
                                  className="text-red-600 hover:text-red-900"
                                >
                                  Delete
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Tablet Table - Responsive */}
                <div className="hidden md:block lg:hidden overflow-x-auto scrollbar-thin scroll-smooth">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Product
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Price
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {posts.map((post) => (
                        <tr key={post.id} className="hover:bg-gray-50">
                          <td className="px-4 py-4">
                            <div className="flex items-center">
                              <div className="flex-shrink-0 h-8 w-8">
                                <SafeImage
                                  alt={post.title}
                                  className="h-8 w-8 rounded object-cover"
                                  images={[
                                    {
                                      image_path: getPublicImageUrl(
                                        'products',
                                        post.id,
                                        post.images[0]?.image_path
                                      ),
                                    },
                                  ]}
                                  fallback="/images/placeholders/612x612.png"
                                  width={32}
                                  height={32}
                                />
                              </div>
                              <div className="ml-3">
                                <div className="text-sm font-medium text-gray-900 truncate max-w-[200px]">
                                  <Link
                                    href={`/admin/${contentType}s/add-product?slug=${post.slug}`}
                                    className="hover:text-blue-600"
                                  >
                                    {post.title}
                                  </Link>
                                </div>
                                <div className="text-xs text-gray-500">
                                  {new Date(
                                    post.created_at
                                  ).toLocaleDateString()}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900">
                            {post.price
                              ? formatPrice(post.price)
                              : 'Contact for Price'}
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                                post.status === 'Published'
                                  ? 'bg-green-100 text-green-800'
                                  : post.status === 'Draft'
                                    ? 'bg-yellow-100 text-yellow-800'
                                    : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {post.status}
                            </span>
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap text-sm font-medium">
                            <div className="flex flex-col space-y-1">
                              {post.status?.toLowerCase() === 'draft' || activeTab === 'draft' ? (
                                <span
                                  className="text-gray-400 text-xs cursor-not-allowed select-none"
                                  title="Draft products cannot be viewed on store"
                                >
                                  View
                                </span>
                              ) : (
                                <Link
                                  href={`/${viewType}/${post.slug}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-blue-600 hover:text-blue-900 text-xs"
                                >
                                  View
                                </Link>
                              )}
                              <Link
                                href={`/admin/${contentType}s/add-product?slug=${post.slug}`}
                                className="text-indigo-600 hover:text-indigo-900 text-xs"
                              >
                                Edit
                              </Link>
                              {activeTab === 'published' && (
                                <button
                                  onClick={() => handleTrash(post.slug)}
                                  className="text-red-600 hover:text-red-900 text-xs text-left"
                                >
                                  Trash
                                </button>
                              )}
                              {activeTab === 'deleted' && (
                                <>
                                  <button
                                    onClick={() => handleRestore(post.slug)}
                                    className="text-green-600 hover:text-green-900 text-xs text-left"
                                  >
                                    Restore
                                  </button>
                                  <button
                                    onClick={() => handleDelete(post.slug)}
                                    className="text-red-600 hover:text-red-900 text-xs text-left"
                                  >
                                    Delete
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden space-y-3">
                  {posts.map((post) => (
                    <div
                      key={post.id}
                      className="bg-white border border-gray-200 rounded-lg p-3 shadow-sm"
                    >
                      <div className="flex items-start space-x-3">
                        <div className="flex-shrink-0">
                          <SafeImage
                            alt={post.title}
                            className="h-16 w-16 rounded object-cover"
                            images={[
                              {
                                image_path: getPublicImageUrl(
                                  'products',
                                  post.id,
                                  post.images?.[0]?.image_path
                                ),
                              },
                            ]}
                            fallback="/images/placeholders/612x612.png"
                            width={64}
                            height={64}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between">
                            <div className="flex-1 min-w-0">
                              <Link
                                href={`/admin/${contentType}s/add-product?slug=${post.slug}`}
                                className="text-sm font-medium text-gray-900 hover:text-blue-600 block truncate"
                              >
                                {post.title}
                              </Link>
                              <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                                {stripHtmlTags(post.short_description || '').substring(0, 60) ||
                                  'No description'}
                                {stripHtmlTags(post.short_description || '').length > 60 &&
                                  '...'}
                              </p>
                            </div>
                            <span
                              className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ml-2 flex-shrink-0 ${
                                post.status === 'Published'
                                  ? 'bg-green-100 text-green-800'
                                  : post.status === 'Draft'
                                    ? 'bg-yellow-100 text-yellow-800'
                                    : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {post.status}
                            </span>
                          </div>

                          <div className="flex items-center justify-between mt-2">
                            <span className="text-sm font-medium text-gray-900">
                              {post.price
                                ? formatPrice(post.price)
                                : 'Contact for Price'}
                            </span>
                            <span className="text-xs text-gray-500">
                              {new Date(post.created_at).toLocaleDateString()}
                            </span>
                          </div>

                          <div className="flex items-center justify-between mt-3 pt-2 border-t border-gray-100">
                            <div className="flex space-x-3">
                              {post.status?.toLowerCase() === 'draft' || activeTab === 'draft' ? (
                                <span
                                  className="text-gray-400 text-xs font-medium cursor-not-allowed select-none"
                                  title="Draft products cannot be viewed on store"
                                >
                                  View
                                </span>
                              ) : (
                                <Link
                                  href={`/${viewType}/${post.slug}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-blue-600 hover:text-blue-900 text-xs font-medium"
                                >
                                  View
                                </Link>
                              )}
                              <Link
                                href={`/admin/${contentType}s/add-product?slug=${post.slug}`}
                                className="text-indigo-600 hover:text-indigo-900 text-xs font-medium"
                              >
                                Edit
                              </Link>
                            </div>
                            <div className="flex space-x-2">
                              {activeTab === 'published' && (
                                <button
                                  onClick={() => handleTrash(post.slug)}
                                  className="text-red-600 hover:text-red-900 text-xs font-medium"
                                >
                                  Trash
                                </button>
                              )}
                              {activeTab === 'deleted' && (
                                <>
                                  <button
                                    onClick={() => handleRestore(post.slug)}
                                    className="text-green-600 hover:text-green-900 text-xs font-medium"
                                  >
                                    Restore
                                  </button>
                                  <button
                                    onClick={() => handleDelete(post.slug)}
                                    className="text-red-600 hover:text-red-900 text-xs font-medium"
                                  >
                                    Delete
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Pagination */}
                {currentTotalPages > 1 && (
                  <div className="flex items-center justify-between border-t border-gray-200 bg-white px-4 py-3 sm:px-6 mt-6">
                    <div className="flex flex-1 justify-between sm:hidden">
                      <div className="flex space-x-2">
                        <button
                          onClick={handleFirstPage}
                          disabled={currentPage === 1}
                          className="relative inline-flex items-center rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          First
                        </button>
                        <button
                          onClick={handlePreviousPage}
                          disabled={currentPage === 1}
                          className="relative inline-flex items-center rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Previous
                        </button>
                      </div>
                      <div className="flex space-x-2">
                        <button
                          onClick={handleNextPage}
                          disabled={currentPage === currentTotalPages}
                          className="relative inline-flex items-center rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Next
                        </button>
                        <button
                          onClick={handleLastPage}
                          disabled={currentPage === currentTotalPages}
                          className="relative inline-flex items-center rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Last
                        </button>
                      </div>
                    </div>
                    <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                      <div>
                        <p className="text-sm text-gray-700">
                          Showing page{' '}
                          <span className="font-medium">{currentPage}</span> of{' '}
                          <span className="font-medium">
                            {currentTotalPages}
                          </span>
                        </p>
                      </div>
                      <div>
                        <nav
                          className="isolate inline-flex -space-x-px rounded-md shadow-sm"
                          aria-label="Pagination"
                        >
                          <button
                            onClick={handleFirstPage}
                            disabled={currentPage === 1}
                            className="relative inline-flex items-center rounded-l-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50 disabled:cursor-not-allowed"
                            title="First page"
                          >
                            <span className="sr-only">First</span>
                            <svg
                              className="h-5 w-5"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                            >
                              <path
                                fillRule="evenodd"
                                d="M15.79 14.77a.75.75 0 01-1.06.02l-4.5-4.25a.75.75 0 010-1.08l4.5-4.25a.75.75 0 111.04 1.08L11.832 10l3.938 3.71a.75.75 0 01.02 1.06zm-6 0a.75.75 0 01-1.06.02l-4.5-4.25a.75.75 0 010-1.08l4.5-4.25a.75.75 0 111.04 1.08L5.832 10l3.938 3.71a.75.75 0 01.02 1.06z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </button>

                          <button
                            onClick={handlePreviousPage}
                            disabled={currentPage === 1}
                            className="relative inline-flex items-center px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Previous page"
                          >
                            <span className="sr-only">Previous</span>
                            <svg
                              className="h-5 w-5"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                            >
                              <path
                                fillRule="evenodd"
                                d="M12.79 5.23a.75.75 0 01-.02 1.06L8.832 10l3.938 3.71a.75.75 0 11-1.04 1.08l-4.5-4.25a.75.75 0 010-1.08l4.5-4.25a.75.75 0 011.06.02z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </button>

                          <span className="relative inline-flex items-center px-4 py-2 text-sm font-semibold text-gray-900 ring-1 ring-inset ring-gray-300 focus:outline-offset-0">
                            {currentPage} of {currentTotalPages}
                          </span>

                          <button
                            onClick={handleNextPage}
                            disabled={currentPage === currentTotalPages}
                            className="relative inline-flex items-center px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Next page"
                          >
                            <span className="sr-only">Next</span>
                            <svg
                              className="h-5 w-5"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                            >
                              <path
                                fillRule="evenodd"
                                d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </button>

                          <button
                            onClick={handleLastPage}
                            disabled={currentPage === currentTotalPages}
                            className="relative inline-flex items-center rounded-r-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Last page"
                          >
                            <span className="sr-only">Last</span>
                            <svg
                              className="h-5 w-5"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                            >
                              <path
                                fillRule="evenodd"
                                d="M4.21 5.23a.75.75 0 011.06-.02l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 11-1.04-1.08L8.168 10 4.23 6.29a.75.75 0 01-.02-1.06zm6 0a.75.75 0 011.06-.02l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 11-1.04-1.08L14.168 10 10.23 6.29a.75.75 0 01-.02-1.06z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </button>
                        </nav>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
};

export default ProductsListPage;




