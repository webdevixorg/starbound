'use client';

import ProfileBreadcrumbs from '@/components/UI/ProfileBreadcrumbs';
import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Visit } from '@/types/types';
import TableSkeleton from '@/components/UI/TableSkeleton';
import { fetchVisitHistory } from '@/services/api';
import { formatDate, getTimeAgo } from '@/helpers/common';
import { useRouter } from 'next/navigation';

export default function HistoryPage() {
  const router = useRouter();
  const [visits, setVisits] = useState<Visit[]>([]);
  const [filteredVisits, setFilteredVisits] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'title' | 'id'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('list');

  useEffect(() => {
    const loadHistory = async () => {
      try {
        setLoading(true);
        const data = await fetchVisitHistory();
        setVisits(data);
        setFilteredVisits(data);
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
  useEffect(() => {
    const filtered = visits.filter((visit) => {
      const searchLower = searchQuery.toLowerCase();
      return (
        visit.product?.title?.toLowerCase().includes(searchLower) ||
        visit.product?.description?.toLowerCase().includes(searchLower) ||
        visit.item_id.toString().includes(searchLower)
      );
    });

    // Sort visits
    filtered.sort((a, b) => {
      let comparison = 0;

      switch (sortBy) {
        case 'date':
          const aTime = new Date(a.timestamp).getTime();
          const bTime = new Date(b.timestamp).getTime();
          comparison = aTime - bTime;
          break;
        case 'title':
          const titleA = a.product?.title || `Product #${a.item_id}`;
          const titleB = b.product?.title || `Product #${b.item_id}`;
          comparison = titleA.localeCompare(titleB);
          break;
        case 'id':
          comparison = Number(a.item_id) - Number(b.item_id);
          break;
      }

      return sortOrder === 'asc' ? comparison : -comparison;
    });

    setFilteredVisits(filtered);
  }, [visits, searchQuery, sortBy, sortOrder]);

  const getProductImageUrl = (imagePath?: string) => {
    if (!imagePath) return '';
    if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
      return imagePath;
    }
    if (imagePath.startsWith('/')) {
      return `http://127.0.0.1:8000${imagePath}`;
    }
    return `http://127.0.0.1:8000/media/${imagePath}`;
  };

  // Loading skeleton matching my-orders
  if (loading) {
    return (
      <div className="mx-auto relative z-10">
        <ProfileBreadcrumbs />
        <div className="h-8 bg-gray-200 rounded-xl w-1/4 mb-6 animate-pulse"></div>
        <TableSkeleton columns={5} rows={5} />
      </div>
    );
  }

  return (
    <div className="mx-auto relative z-10">
        <ProfileBreadcrumbs />

        {/* Header */}
        <div className="mb-6 p-5 sm:p-6 rounded-2xl bg-white/60 backdrop-blur-2xl border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)] relative overflow-hidden">
          <div className="flex items-center gap-3.5 relative z-10">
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
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-[#FF003E] to-orange-500 bg-clip-text text-transparent">
                Browsing History
              </h1>
              <p className="mt-0.5 text-xs sm:text-sm text-gray-600">
                View your recently viewed items and track your browsing activity
              </p>
            </div>
          </div>
          {/* Decorative gradient overlay */}
          <div className="absolute top-0 right-0 -mt-4 -mr-4 w-32 h-32 bg-gradient-to-br from-orange-100 to-transparent rounded-full blur-2xl opacity-50 pointer-events-none"></div>
        </div>

        {/* Main Content Card */}
        <div className="bg-white/60 backdrop-blur-2xl rounded-3xl border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden relative z-10">
          {visits.length > 0 && (
            /* Controls */
            <div className="p-6 border-b border-gray-200/50 bg-white/40">
              <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
                {/* Search */}
                <div className="flex-1 max-w-md w-full">
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <svg
                        className="h-5 w-5 text-gray-400"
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
                      placeholder="Search browsing history..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="block w-full pl-10 pr-3 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] transition-colors bg-white/50 backdrop-blur-sm text-sm"
                    />
                  </div>
                </div>

                {/* Sort & View Mode Controls */}
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(e.target.value as 'date' | 'title' | 'id')
                    }
                    className="border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] transition-colors bg-white/50 backdrop-blur-sm text-sm text-gray-700"
                  >
                    <option value="date">Sort by Date</option>
                    <option value="title">Sort by Title</option>
                    <option value="id">Sort by Product ID</option>
                  </select>

                  <button
                    onClick={() =>
                      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
                    }
                    className="p-3 border border-gray-200 rounded-xl bg-white/50 backdrop-blur-sm hover:bg-white text-gray-600 transition-colors"
                    title={`Sort ${sortOrder === 'asc' ? 'descending' : 'ascending'}`}
                  >
                    <svg
                      className="w-5 h-5"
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

                  <div className="flex items-center p-1 bg-gray-100/80 rounded-xl border border-gray-200/60">
                    <button
                      onClick={() => setViewMode('list')}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                        viewMode === 'list'
                          ? 'bg-white text-[#C2002F] shadow-sm'
                          : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      List
                    </button>
                    <button
                      onClick={() => setViewMode('grid')}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                        viewMode === 'grid'
                          ? 'bg-white text-[#C2002F] shadow-sm'
                          : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      Grid
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Content */}
          {error ? (
            <div className="text-center py-20 px-6">
              <div className="w-20 h-20 bg-red-50 border border-red-100 rounded-3xl shadow-sm mx-auto mb-6 flex items-center justify-center">
                <svg
                  className="w-8 h-8 text-red-500"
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
                Failed to load history
              </h3>
              <p className="text-gray-600 mb-6 max-w-md mx-auto">{error}</p>
              <button
                onClick={() => window.location.reload()}
                className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-[#FF003E] to-orange-500 text-white text-sm font-semibold rounded-xl hover:shadow-lg hover:shadow-orange-500/30 transition-all"
              >
                Retry
              </button>
            </div>
          ) : filteredVisits.length === 0 ? (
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
                    d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                {searchQuery ? 'No history found' : 'No browsing history yet'}
              </h3>
              <p className="text-gray-600 mb-6">
                {searchQuery
                  ? `No items match "${searchQuery}". Try a different search term.`
                  : 'Start exploring products to keep track of items you like!'}
              </p>
              {!searchQuery ? (
                <button
                  onClick={() => router.push('/destinations')}
                  className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-[#FF003E] to-orange-500 text-white text-sm font-semibold rounded-xl hover:shadow-lg hover:shadow-orange-500/30 transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#ff003eeb]"
                >
                  <svg
                    className="w-4 h-4 mr-2"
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
                  Browse Products
                </button>
              ) : (
                <button
                  onClick={() => setSearchQuery('')}
                  className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-[#FF003E] to-orange-500 text-white text-sm font-semibold rounded-xl hover:shadow-lg hover:shadow-orange-500/30 transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#ff003eeb]"
                >
                  Clear Search
                </button>
              )}
            </div>
          ) : viewMode === 'grid' ? (
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredVisits.map((visit) => {
                const imageUrl = getProductImageUrl(visit.product?.image);
                return (
                  <div
                    key={visit.id}
                    className="bg-white/80 backdrop-blur-xl rounded-2xl border border-white/60 shadow-[0_4px_20px_rgb(0,0,0,0.03)] hover:shadow-md transition-all overflow-hidden p-5 flex flex-col justify-between group"
                  >
                    <div>
                      {/* Product Image */}
                      <div className="relative h-44 w-full mb-4 rounded-xl overflow-hidden bg-gray-100 border border-gray-200/60">
                        {imageUrl ? (
                          <Image
                            src={imageUrl}
                            alt={visit.product?.title || 'Product image'}
                            fill
                            className="object-cover group-hover:scale-105 transition-transform duration-300"
                            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                          />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center bg-gray-100">
                            <svg
                              className="h-10 w-10 text-gray-400"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={1.5}
                                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                              />
                            </svg>
                          </div>
                        )}
                      </div>

                      {/* Product Title */}
                      <h3 className="text-base font-semibold text-gray-900 mb-2 line-clamp-2 group-hover:text-[#C2002F] transition-colors">
                        {visit.product?.title || `Product #${visit.item_id}`}
                      </h3>

                      {/* Visit Information */}
                      <div className="flex items-center space-x-2 text-xs text-gray-500 mb-3">
                        <svg
                          className="h-4 w-4 text-gray-400 flex-shrink-0"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                          />
                        </svg>
                        <span>{getTimeAgo(visit.timestamp)}</span>
                        <span>•</span>
                        <span>{formatDate(visit.timestamp)}</span>
                      </div>

                      {/* Product Description */}
                      {visit.product?.description && (
                        <p className="text-xs text-gray-600 mb-4 line-clamp-2 leading-relaxed">
                          {visit.product.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                      <span className="text-xs text-gray-400 font-mono">
                        ID: #{visit.item_id}
                      </span>
                      <Link
                        href={`/product/${visit.item_id}`}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C2002F] hover:text-orange-600 transition-colors"
                      >
                        <span>View Item</span>
                        <svg
                          className="w-3.5 h-3.5"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M14 5l7 7m0 0l-7 7m7-7H3"
                          />
                        </svg>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="divide-y divide-gray-200/50">
              {filteredVisits.map((visit) => {
                const imageUrl = getProductImageUrl(visit.product?.image);
                return (
                  <div
                    key={visit.id}
                    className="p-6 hover:bg-white/50 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 group"
                  >
                    <div className="flex items-start sm:items-center gap-4 flex-1 min-w-0">
                      {/* Product Image */}
                      <div className="relative h-20 w-20 flex-shrink-0 rounded-xl overflow-hidden bg-gray-100 border border-gray-200/60">
                        {imageUrl ? (
                          <Image
                            src={imageUrl}
                            alt={visit.product?.title || 'Product image'}
                            fill
                            className="object-cover group-hover:scale-105 transition-transform duration-300"
                            sizes="80px"
                          />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center bg-gray-100">
                            <svg
                              className="h-8 w-8 text-gray-400"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={1.5}
                                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                              />
                            </svg>
                          </div>
                        )}
                      </div>

                      {/* Product Details */}
                      <div className="flex-1 min-w-0">
                        <h3 className="text-base font-semibold text-gray-900 group-hover:text-[#C2002F] transition-colors truncate">
                          {visit.product?.title || `Product #${visit.item_id}`}
                        </h3>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 mt-1">
                          <span className="flex items-center gap-1">
                            <svg
                              className="h-3.5 w-3.5 text-gray-400"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                              />
                            </svg>
                            {getTimeAgo(visit.timestamp)}
                          </span>
                          <span>•</span>
                          <span>{formatDate(visit.timestamp)}</span>
                          <span>•</span>
                          <span className="font-mono text-gray-400">
                            ID: #{visit.item_id}
                          </span>
                        </div>
                        {visit.product?.description && (
                          <p className="text-xs text-gray-600 mt-2 line-clamp-1">
                            {visit.product.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Action Button */}
                    <div className="flex-shrink-0 self-end sm:self-center">
                      <Link
                        href={`/product/${visit.item_id}`}
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 hover:text-[#C2002F] hover:border-[#FF003E]/40 hover:shadow-sm transition-all"
                      >
                        <span>View Again</span>
                        <svg
                          className="w-3.5 h-3.5 text-[#C2002F]"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M14 5l7 7m0 0l-7 7m7-7H3"
                          />
                        </svg>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Footer Bar */}
          {!loading && !error && filteredVisits.length > 0 && (
            <div className="p-6 border-t border-gray-200/50 bg-white/40 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-500">
              <div>
                Showing{' '}
                <span className="font-semibold text-gray-800">
                  {filteredVisits.length}
                </span>{' '}
                of{' '}
                <span className="font-semibold text-gray-800">
                  {visits.length}
                </span>{' '}
                visits
                {searchQuery && (
                  <span className="ml-1 text-[#C2002F]">
                    for &quot;{searchQuery}&quot;
                  </span>
                )}
              </div>
              <div className="flex items-center space-x-4">
                {(searchQuery || sortBy !== 'date' || sortOrder !== 'desc') && (
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setSortBy('date');
                      setSortOrder('desc');
                    }}
                    className="text-xs font-medium text-[#C2002F] hover:underline"
                  >
                    Reset filters
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
    </div>
  );
}

