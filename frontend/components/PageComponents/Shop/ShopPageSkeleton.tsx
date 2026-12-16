'use client';

import React, { useEffect, useState } from 'react';
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';
import { ProductCardGridSkeleton } from '@/components/PageComponents/ProductCardGrid';
import { ProductCardListSkeleton } from '@/components/PageComponents/ProdutctCardList';

export const SHOP_VIEW_MODE_STORAGE_KEY = 'shop_view_mode';

export const getSavedShopViewMode = (): 'grid' | 'list' => {
  if (typeof window === 'undefined') return 'grid';
  try {
    const saved = window.localStorage.getItem(SHOP_VIEW_MODE_STORAGE_KEY);
    return saved === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
};

interface ShopPageSkeletonProps {
  viewType?: 'grid' | 'list';
  count?: number;
}

const ShopPageSkeleton: React.FC<ShopPageSkeletonProps> = ({
  viewType,
  count = 12,
}) => {
  const [resolvedViewType, setResolvedViewType] = useState<'grid' | 'list'>(
    viewType ?? 'grid'
  );
  const [isMobileViewport, setIsMobileViewport] = useState(false);

  useEffect(() => {
    if (viewType) {
      setResolvedViewType(viewType);
    } else {
      setResolvedViewType(getSavedShopViewMode());
    }
  }, [viewType]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const syncViewport = () => setIsMobileViewport(mq.matches);
    syncViewport();
    mq.addEventListener('change', syncViewport);
    return () => mq.removeEventListener('change', syncViewport);
  }, []);

  const activeView: 'grid' | 'list' = isMobileViewport
    ? 'grid'
    : (viewType ?? resolvedViewType);

  return (
    <div className="bg-white min-h-screen pb-12">
      {/* 1. Top Breadcrumbs (+ Mobile Sort By left of Breadcrumb & Product Count Row) */}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 pt-4 md:pt-6 mb-4 md:mb-8">
        <div className="flex items-center justify-between md:justify-start gap-2.5">
          {/* Mobile Sort By Skeleton (Left of Breadcrumb Row) */}
          <div className="flex md:hidden items-center gap-1.5 shrink-0">
            <Skeleton width={46} height={16} />
            <Skeleton width={132} height={30} borderRadius="0.5rem" />
          </div>

          {/* Breadcrumb Trail Skeleton */}
          <div className="flex items-center gap-2 min-w-0 justify-end md:justify-start">
            <Skeleton width={42} height={16} />
            <span className="text-gray-300 text-xs">/</span>
            <Skeleton width={56} height={16} />
          </div>
        </div>

        {/* Mobile Product Count Row Skeleton */}
        <div className="md:hidden mt-2 pt-2 border-t border-gray-100">
          <Skeleton width={140} height={15} />
        </div>
      </div>

      {/* 2. Main Shop Grid matching ShopClient */}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-12 gap-6 lg:gap-8">
          {/* Desktop Sidebar Skeleton (hidden on < lg, matching ShopSidebar) */}
          <aside className="hidden lg:block lg:col-span-3 space-y-6">
            {/* 6 Active Inventory Pillars Card Skeleton */}
            <div className="bg-white border border-[#DCE3EC] rounded-2xl overflow-hidden shadow-glass">
              <div className="bg-gradient-to-r from-[#E8EEF5] to-[#F4F7FB] border-b border-[#DCE3EC] px-5 py-3.5">
                <Skeleton height={16} width="72%" />
              </div>
              <div className="px-4 py-3 space-y-2.5">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={`pillar-skel-${idx}`} className="flex items-center justify-between p-2 rounded-xl">
                    <div className="flex-1 pr-3 space-y-1">
                      <Skeleton height={14} width="70%" />
                      <Skeleton height={11} width="90%" />
                    </div>
                    <Skeleton circle width={20} height={20} />
                  </div>
                ))}
              </div>
            </div>

            {/* Price & Brand Filter Card Skeleton */}
            <div className="bg-white border border-[#DCE3EC] rounded-2xl p-5 space-y-5 shadow-glass">
              <div className="space-y-3">
                <Skeleton height={16} width="55%" />
                <div className="grid grid-cols-2 gap-3">
                  <Skeleton height={36} borderRadius="0.5rem" />
                  <Skeleton height={36} borderRadius="0.5rem" />
                </div>
                <Skeleton height={36} borderRadius="0.5rem" />
              </div>
              <div className="border-t border-[#E8EEF5] pt-4 space-y-2.5">
                <Skeleton height={16} width="60%" />
                <Skeleton height={14} count={5} />
              </div>
            </div>
          </aside>

          {/* Main Grid Area */}
          <div className="col-span-12 lg:col-span-9">
            {/* Desktop ShopHeader Toolbar Skeleton (hidden on mobile) */}
            <div className="hidden md:flex bg-white border border-gray-100 rounded-xl px-5 py-3 mb-6 flex-row justify-between items-center gap-4">
              {/* View Toggle Buttons */}
              <div className="flex items-center gap-2">
                <Skeleton width={36} height={36} borderRadius="0.5rem" />
                <Skeleton width={36} height={36} borderRadius="0.5rem" />
              </div>

              {/* Product Count */}
              <Skeleton width={160} height={16} />

              {/* Sort Controls */}
              <div className="flex items-center gap-3">
                <Skeleton width={52} height={16} />
                <Skeleton width={160} height={34} borderRadius="0.5rem" />
              </div>
            </div>

            {/* Products Area Skeleton */}
            {activeView === 'list' ? (
              <ul className="space-y-3.5">
                <ProductCardListSkeleton count={count} />
              </ul>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-5">
                <ProductCardGridSkeleton count={count} itemClassName="" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ShopPageSkeleton;
