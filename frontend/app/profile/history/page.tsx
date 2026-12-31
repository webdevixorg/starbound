'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  LayoutGrid,
  List,
  Package,
  Search,
} from 'lucide-react';
import ProfileBreadcrumbs from '@/components/UI/ProfileBreadcrumbs';
import SafeImage from '@/components/UI/SafeImage';
import TableSkeleton from '@/components/UI/TableSkeleton';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import { formatDate, getTimeAgo } from '@/helpers/common';
import { getPublicImageUrl } from '@/helpers/media';
import { fetchVisitHistory } from '@/services/api';
import { Visit } from '@/types/types';

const ITEMS_PER_PAGE = 12;

function getPageNumbers(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | 'ellipsis'> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push('ellipsis');
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

function getEffectivePrices(product?: Visit['product']) {
  const regular = Number(product?.price) || 0;
  const sale = Number(product?.sale_price) || 0;
  const hasSale = sale > 0 && (regular === 0 || sale < regular);
  return {
    price: hasSale ? sale : regular,
    originalPrice: hasSale && regular > sale ? regular : undefined,
  };
}

export default function HistoryPage() {
  const router = useRouter();
  const { convertPrice } = useSiteSettings();
  const listTopRef = useRef<HTMLDivElement | null>(null);

  const [visits, setVisits] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'title' | 'price'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('list');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    const loadHistory = async () => {
      try {
        setLoading(true);
        const data = await fetchVisitHistory();
        const rawList: Visit[] = Array.isArray(data) ? data : [];
        // Keep only live catalog products (drop deleted/orphaned product IDs)
        setVisits(rawList.filter((v) => Boolean(v.product?.title)));
      } catch (err) {
        setError('Failed to load visit history');
        console.error('Error fetching visit history:', err);
      } finally {
        setLoading(false);
      }
    };

    loadHistory();
  }, []);

  // Filter and sort visits
  const filteredVisits = useMemo(() => {
    const searchLower = searchQuery.trim().toLowerCase();
    const filtered = visits.filter((visit) => {
      if (!searchLower) return true;
      return (
        visit.product?.title?.toLowerCase().includes(searchLower) ||
        visit.product?.category?.toLowerCase().includes(searchLower) ||
        visit.product?.brand?.toLowerCase().includes(searchLower) ||
        visit.product?.sku?.toLowerCase().includes(searchLower) ||
        visit.product?.description?.toLowerCase().includes(searchLower)
      );
    });

    filtered.sort((a, b) => {
      let comparison = 0;

      switch (sortBy) {
        case 'date': {
          const aTime = new Date(a.timestamp).getTime() || 0;
          const bTime = new Date(b.timestamp).getTime() || 0;
          comparison = aTime - bTime;
          break;
        }
        case 'title': {
          const titleA = a.product?.title || '';
          const titleB = b.product?.title || '';
          comparison = titleA.localeCompare(titleB);
          break;
        }
        case 'price': {
          const priceA = getEffectivePrices(a.product).price;
          const priceB = getEffectivePrices(b.product).price;
          comparison = priceA - priceB;
          break;
        }
      }

      return sortOrder === 'asc' ? comparison : -comparison;
    });

    return filtered;
  }, [visits, searchQuery, sortBy, sortOrder]);

  // Reset to page 1 when filters or sort order change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, sortBy, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filteredVisits.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
  const paginatedVisits = useMemo(
    () => filteredVisits.slice(startIndex, startIndex + ITEMS_PER_PAGE),
    [filteredVisits, startIndex]
  );

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    if (clamped === safePage) return;
    setCurrentPage(clamped);
    listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const getProductHref = (visit: Visit) =>
    visit.product?.slug ? `/shop/${visit.product.slug}` : `/shop/${visit.item_id}`;

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl relative z-10">
        <ProfileBreadcrumbs />
        <div className="h-8 bg-slate-200 rounded-xl w-1/4 mb-6 animate-pulse" />
        <TableSkeleton columns={5} rows={5} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl pb-12 relative z-10">
      <ProfileBreadcrumbs />

      {/* Header */}
      <div className="mb-6 p-5 sm:p-6 rounded-2xl bg-white border border-slate-200/85 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="flex items-center justify-center w-11 h-11 bg-[#C2002F] rounded-xl shadow-sm shrink-0">
            <Clock className="w-5 h-5 text-white" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B1320] tracking-tight">
              Browsing History
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
              Parts you recently viewed in the Logivis catalog
            </p>
          </div>
        </div>
        {visits.length > 0 && (
          <div className="inline-flex items-center gap-2 self-start sm:self-center rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2 text-xs font-semibold text-slate-600">
            <Clock className="w-3.5 h-3.5 text-[#C2002F]" aria-hidden="true" />
            <span>
              {visits.length} {visits.length === 1 ? 'part' : 'parts'} viewed
            </span>
          </div>
        )}
      </div>

      {/* Main Content Card */}
      <div
        ref={listTopRef}
        className="bg-white rounded-2xl border border-slate-200/85 shadow-sm overflow-hidden"
      >
        {visits.length > 0 && (
          /* Controls */
          <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/50">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              {/* Search */}
              <div className="flex-1 max-w-md w-full">
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <Search className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  </div>
                  <input
                    type="text"
                    placeholder="Search by part name, category, brand, or SKU..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="block w-full pl-10 pr-3 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C2002F]/20 focus:border-[#C2002F] transition-colors bg-white text-sm text-slate-800"
                  />
                </div>
              </div>

              {/* Sort & View Mode Controls */}
              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  aria-label="Sort browsing history"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'date' | 'title' | 'price')}
                  className="border border-slate-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#C2002F]/20 focus:border-[#C2002F] transition-colors bg-white text-xs sm:text-sm font-semibold text-slate-700"
                >
                  <option value="date">Sort by Viewed Date</option>
                  <option value="title">Sort by Title</option>
                  <option value="price">Sort by Price</option>
                </select>

                <button
                  type="button"
                  onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                  className="p-2.5 border border-slate-200 rounded-xl bg-white hover:bg-slate-50 text-slate-600 transition-colors"
                  title={`Sort ${sortOrder === 'asc' ? 'descending' : 'ascending'}`}
                  aria-label={`Sort ${sortOrder === 'asc' ? 'descending' : 'ascending'}`}
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    {sortOrder === 'asc' ? (
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12"
                      />
                    ) : (
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M3 4h13M3 8h9m-9 4h9m5-4v12m0 0l-4-4m4 4l4-4"
                      />
                    )}
                  </svg>
                </button>

                <div className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/70">
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                      viewMode === 'list'
                        ? 'bg-white text-[#C2002F] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>List</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                      viewMode === 'grid'
                        ? 'bg-white text-[#C2002F] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Grid</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Content */}
        {error ? (
          <div className="text-center py-16 px-6">
            <div className="w-16 h-16 bg-rose-50 border border-rose-100 rounded-2xl mx-auto mb-5 flex items-center justify-center">
              <Clock className="w-7 h-7 text-[#C2002F]" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-bold text-[#0B1320] mb-1.5">
              Failed to load browsing history
            </h3>
            <p className="text-sm text-slate-500 mb-6 max-w-md mx-auto">{error}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center px-5 py-2.5 bg-[#C2002F] hover:bg-[#A00027] text-white text-sm font-semibold rounded-xl transition-colors"
            >
              Retry
            </button>
          </div>
        ) : filteredVisits.length === 0 ? (
          <div className="text-center py-16 px-6">
            <div className="w-16 h-16 bg-slate-100 border border-slate-200/70 rounded-2xl mx-auto mb-5 flex items-center justify-center">
              <Clock className="w-7 h-7 text-slate-400" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-bold text-[#0B1320] mb-1.5">
              {searchQuery ? 'No matching parts found' : 'No browsing history yet'}
            </h3>
            <p className="text-sm text-slate-500 mb-6 max-w-md mx-auto">
              {searchQuery
                ? `No recently viewed parts match "${searchQuery}". Try a different search term.`
                : 'Parts you view in the Logivis catalog will appear here for quick access.'}
            </p>
            {!searchQuery ? (
              <button
                type="button"
                onClick={() => router.push('/shop')}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C2002F] hover:bg-[#A00027] text-white text-sm font-semibold rounded-xl transition-colors"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
                <span>Browse Parts Catalog</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="inline-flex items-center px-5 py-2.5 bg-[#C2002F] hover:bg-[#A00027] text-white text-sm font-semibold rounded-xl transition-colors"
              >
                Clear Search
              </button>
            )}
          </div>
        ) : viewMode === 'grid' ? (
          <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {paginatedVisits.map((visit) => {
              const product = visit.product;
              const href = getProductHref(visit);
              const { price, originalPrice } = getEffectivePrices(product);
              const stockQty =
                typeof product?.stock_quantity === 'number'
                  ? product.stock_quantity
                  : null;
              const hasImage = Boolean(product?.image);

              return (
                <Link
                  key={visit.id ?? `${visit.item_id}-${visit.timestamp}`}
                  href={href}
                  className="bg-white rounded-2xl border border-slate-200/85 hover:border-slate-300 hover:shadow-md transition-all overflow-hidden p-4 flex flex-col justify-between group"
                >
                  <div>
                    {/* Product Image */}
                    <div className="relative h-44 w-full mb-3.5 rounded-xl overflow-hidden bg-slate-50 border border-slate-200/70">
                      {hasImage ? (
                        <SafeImage
                          alt={product?.title || 'Product image'}
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                          images={[
                            {
                              image_path: getPublicImageUrl(
                                'products',
                                visit.item_id,
                                product?.image || ''
                              ),
                            },
                          ]}
                          width={400}
                          height={220}
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center text-slate-300">
                          <Package className="h-10 w-10" aria-hidden="true" />
                        </div>
                      )}
                      {stockQty !== null && (
                        <span
                          className={`absolute top-2.5 right-2.5 rounded-lg border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm ${
                            stockQty > 0
                              ? 'bg-emerald-50/95 text-[#3F7D1E] border-emerald-200'
                              : 'bg-slate-100/95 text-slate-500 border-slate-200'
                          }`}
                        >
                          {stockQty > 0 ? 'In Stock' : 'Out of Stock'}
                        </span>
                      )}
                    </div>

                    {/* Category & Brand */}
                    {(product?.category || product?.brand || product?.sku) && (
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mb-1 truncate">
                        {product?.category && (
                          <span className="font-semibold text-slate-600 truncate">
                            {product.category}
                          </span>
                        )}
                        {product?.category && (product?.brand || product?.sku) && (
                          <span aria-hidden="true" className="text-slate-300">
                            •
                          </span>
                        )}
                        {product?.brand ? (
                          <span className="truncate">{product.brand}</span>
                        ) : product?.sku ? (
                          <span className="font-mono truncate">{product.sku}</span>
                        ) : null}
                      </div>
                    )}

                    {/* Product Title */}
                    <h3 className="text-sm font-bold text-[#0B1320] mb-2 line-clamp-2 group-hover:text-[#C2002F] transition-colors">
                      {product?.title}
                    </h3>

                    {/* Visit Time */}
                    <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-3">
                      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{getTimeAgo(visit.timestamp)}</span>
                      <span aria-hidden="true">•</span>
                      <span>{formatDate(visit.timestamp)}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <div>
                      {price > 0 ? (
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-mono text-sm font-bold text-[#0B1320] tabular-nums">
                            {convertPrice(price).formatted}
                          </span>
                          {originalPrice && (
                            <span className="font-mono text-[11px] text-slate-400 line-through tabular-nums">
                              {convertPrice(originalPrice).formatted}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs font-semibold text-slate-500">
                          Check Availability
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#C2002F] group-hover:translate-x-0.5 transition-transform">
                      <span>View Part</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {paginatedVisits.map((visit) => {
              const product = visit.product;
              const href = getProductHref(visit);
              const { price, originalPrice } = getEffectivePrices(product);
              const stockQty =
                typeof product?.stock_quantity === 'number'
                  ? product.stock_quantity
                  : null;
              const hasImage = Boolean(product?.image);

              const metaParts: string[] = [];
              if (product?.category) metaParts.push(product.category);
              if (
                product?.brand &&
                product.brand.toLowerCase() !== (product.category || '').toLowerCase()
              ) {
                metaParts.push(product.brand);
              } else if (product?.sku && metaParts.length < 2) {
                metaParts.push(product.sku);
              }

              return (
                <div
                  key={visit.id ?? `${visit.item_id}-${visit.timestamp}`}
                  className="p-4 sm:p-5 hover:bg-slate-50/75 transition-colors flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 group"
                >
                  <Link
                    href={href}
                    className="flex items-start sm:items-center gap-4 flex-1 min-w-0 w-full"
                  >
                    {/* Product Image */}
                    <div className="relative h-16 w-16 sm:h-20 sm:w-20 flex-shrink-0 rounded-xl overflow-hidden bg-slate-50 border border-slate-200/80">
                      {hasImage ? (
                        <SafeImage
                          alt={product?.title || 'Product image'}
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                          images={[
                            {
                              image_path: getPublicImageUrl(
                                'products',
                                visit.item_id,
                                product?.image || ''
                              ),
                            },
                          ]}
                          width={80}
                          height={80}
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center text-slate-300">
                          <Package className="h-7 w-7" aria-hidden="true" />
                        </div>
                      )}
                    </div>

                    {/* Product Details */}
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm sm:text-base font-bold text-[#0B1320] group-hover:text-[#C2002F] transition-colors line-clamp-2 sm:truncate">
                        {product?.title}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mt-1">
                        {metaParts.map((part, idx) => (
                          <React.Fragment key={`${visit.item_id}-m-${idx}`}>
                            {idx > 0 && (
                              <span aria-hidden="true" className="text-slate-300">
                                •
                              </span>
                            )}
                            <span
                              className={
                                idx === 0 && product?.category
                                  ? 'font-semibold text-slate-600'
                                  : part === product?.sku
                                    ? 'font-mono text-[11px] text-slate-500'
                                    : ''
                              }
                            >
                              {part}
                            </span>
                          </React.Fragment>
                        ))}
                        {metaParts.length > 0 && (
                          <span aria-hidden="true" className="text-slate-300">
                            •
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-slate-400">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{getTimeAgo(visit.timestamp)}</span>
                        </span>
                        <span aria-hidden="true" className="text-slate-300 hidden sm:inline">
                          •
                        </span>
                        <span className="text-slate-400 hidden sm:inline">
                          {formatDate(visit.timestamp)}
                        </span>
                      </div>
                    </div>
                  </Link>

                  {/* Price + Action */}
                  <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto pl-20 sm:pl-0 shrink-0">
                    <div className="text-left sm:text-right">
                      {price > 0 && (
                        <div className="flex items-baseline sm:justify-end gap-1.5">
                          {originalPrice && (
                            <span className="font-mono text-[11px] text-slate-400 line-through tabular-nums">
                              {convertPrice(originalPrice).formatted}
                            </span>
                          )}
                          <span className="font-mono text-sm font-bold text-[#0B1320] tabular-nums">
                            {convertPrice(price).formatted}
                          </span>
                        </div>
                      )}
                      {stockQty !== null && (
                        <p
                          className={`mt-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                            stockQty > 0 ? 'text-[#3F7D1E]' : 'text-slate-400'
                          }`}
                        >
                          {stockQty > 0 ? 'In Stock' : 'Out of Stock'}
                        </p>
                      )}
                    </div>

                    <Link
                      href={href}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:text-[#C2002F] hover:border-[#C2002F]/40 hover:shadow-sm transition-all whitespace-nowrap"
                    >
                      <span>View Again</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#C2002F]" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination & Footer Bar */}
        {!loading && !error && filteredVisits.length > 0 && (
          <div className="px-5 py-4 border-t border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <div className="flex flex-wrap items-center gap-2">
              <span>
                Showing{' '}
                <span className="font-semibold text-slate-800">
                  {startIndex + 1}–{Math.min(startIndex + ITEMS_PER_PAGE, filteredVisits.length)}
                </span>{' '}
                of{' '}
                <span className="font-semibold text-slate-800">{filteredVisits.length}</span>{' '}
                {filteredVisits.length === 1 ? 'part' : 'parts'}
                {searchQuery && (
                  <span className="ml-1 text-[#C2002F]">
                    for &quot;{searchQuery}&quot;
                  </span>
                )}
              </span>

              {(searchQuery || sortBy !== 'date' || sortOrder !== 'desc') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSortBy('date');
                    setSortOrder('desc');
                    setCurrentPage(1);
                  }}
                  className="text-xs font-semibold text-[#C2002F] hover:underline ml-1"
                >
                  Reset filters
                </button>
              )}
            </div>

            {totalPages > 1 && (
              <nav
                aria-label="Browsing history pagination"
                className="flex items-center gap-1"
              >
                <button
                  type="button"
                  onClick={() => handlePageChange(safePage - 1)}
                  disabled={safePage <= 1}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Prev</span>
                </button>

                <div className="flex items-center gap-1">
                  {getPageNumbers(safePage, totalPages).map((entry, idx) =>
                    entry === 'ellipsis' ? (
                      <span
                        key={`ellipsis-${idx}`}
                        className="px-2 py-1 text-slate-400 select-none"
                      >
                        …
                      </span>
                    ) : (
                      <button
                        key={entry}
                        type="button"
                        onClick={() => handlePageChange(entry)}
                        aria-current={entry === safePage ? 'page' : undefined}
                        className={`min-w-[32px] h-8 px-2.5 rounded-xl text-xs font-bold transition-all border ${
                          entry === safePage
                            ? 'bg-[#C2002F] border-[#C2002F] text-white shadow-sm'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                        }`}
                      >
                        {entry}
                      </button>
                    )
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handlePageChange(safePage + 1)}
                  disabled={safePage >= totalPages}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </nav>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
