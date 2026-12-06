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

  useEffect(() => {
    if (viewType) {
      setResolvedViewType(viewType);
    } else {
      setResolvedViewType(getSavedShopViewMode());
    }
  }, [viewType]);

  const activeView = viewType ?? resolvedViewType;

  return (
    <div className="container mx-auto my-5 px-4 sm:px-6 lg:px-8 animate-pulse">
      {/* Header Skeleton */}
      <div className="shop-header flex flex-col sm:flex-row justify-between items-center mb-5">
        <div className="w-1/4">
          <Skeleton height={24} width="70%" />
        </div>
        <div className="w-3/4 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
            <div>
              <Skeleton height={20} width={200} />
            </div>
            <div className="flex items-center gap-4">
              <Skeleton height={38} width={150} />
              <Skeleton height={38} width={100} />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* Sidebar Skeleton */}
        <div className="col-span-12 lg:col-span-3">
          <div className="space-y-6">
            {/* Category Filter Skeleton */}
            <div>
              <Skeleton height={24} width={150} />
              <div className="mt-4 space-y-2">
                <Skeleton height={20} count={9} />
              </div>
            </div>
            <div className="border-t border-gray-200" />

            {/* Location Filter Skeleton */}
            <div>
              <Skeleton height={24} width={120} />
              <div className="mt-4 space-y-2">
                <Skeleton height={20} count={8} />
              </div>
            </div>
            <div className="border-t border-gray-200" />

            {/* Price Filter Skeleton */}
            <div>
              <Skeleton height={24} width={100} />
              <div className="mt-4 space-y-4">
                <div className="flex justify-between items-center space-x-4">
                  <Skeleton height={38} className="w-full" />
                  <Skeleton height={38} className="w-full" />
                </div>
                <Skeleton height={38} className="w-full" />
              </div>
            </div>
          </div>
          {/* ProductListSidebar Skeleton */}
          <div className="mt-8">
            <Skeleton height={30} width={200} />
            <div className="mt-4 space-y-4">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="flex items-center space-x-4">
                  <Skeleton
                    height={64}
                    width={64}
                    style={{ borderRadius: '0.75rem' }}
                  />
                  <div className="flex-1 space-y-2">
                    <Skeleton height={16} />
                    <Skeleton height={12} width="50%" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Products Area Skeleton matching selected view mode */}
        <div className="col-span-12 lg:col-span-9">
          {activeView === 'list' ? (
            <ul className="space-y-4">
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
  );
};

export default ShopPageSkeleton;
