// src/pages/ProductSingle.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import ProductDetailView from '@/components/PageComponents/ProductDetailView';
import { useAuth } from '@/context/AuthContext';
import { Product } from '@/types/types';
import {
  fetchProductBySlug,
  fetchRelatedProducts,
} from '@/services/apiProducts';
import { createVisit } from '@/services/api';
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';

// Skeleton component for product detail page loading
const ProductDetailSkeleton: React.FC = () => {
  return (
    <div className="product-page mx-auto mb-20 px-4 sm:px-6 lg:px-8 py-8">
      {/* Hero Section Skeleton */}
      <section
        role="banner"
        className="entry-hero product-hero-section entry-hero-layout-standard"
      >
        <div className="relative">
          <div className="container mx-auto py-8">
            <header className="text-left">
              {/* Breadcrumbs Skeleton */}
              <div className="flex items-center space-x-2">
                <Skeleton width={64} height={16} />
                <span className="text-gray-400">/</span>
                <Skeleton width={80} height={16} />
                <span className="text-gray-400">/</span>
                <Skeleton width={128} height={16} />
              </div>
            </header>
          </div>
        </div>
      </section>

      <div className="container mx-auto">
        {/* Mobile Title Skeleton (before Product Gallery) */}
        <div className="lg:hidden mb-4">
          <Skeleton width="90%" height={28} />
          <Skeleton width="60%" height={28} />
        </div>

        <div className="mb-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-12">
          
          {/* Left Column: Product Gallery Skeleton (6 columns) */}
          <div className="lg:col-span-6 bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex flex-col justify-between">
            <div className="product-gallery flex flex-col-reverse md:flex-row gap-4 w-full">
              {/* Thumbnail Gallery Skeleton */}
              <div className="thumbnail-gallery flex md:flex-col gap-3 shrink-0 mt-4 md:mt-0 p-0.5">
                {Array.from({ length: 4 }, (_, index) => (
                  <div key={index} className="w-20 h-20 md:h-24 md:w-24 shrink-0 rounded-xl overflow-hidden">
                    <Skeleton height="100%" borderRadius="0.75rem" />
                  </div>
                ))}
              </div>

              {/* Main Image Skeleton */}
              <div className="main-image relative w-full h-[400px] md:h-[550px] flex-grow rounded-2xl md:rounded-[2rem] overflow-hidden">
                <Skeleton height="100%" borderRadius="2rem" />
              </div>
            </div>
          </div>

          {/* Right Column: Product Details Skeleton (6 columns) */}
          <div className="lg:col-span-6 flex flex-col pt-2 bg-white rounded-lg p-0 md:p-4 space-y-4">
            {/* Title and Edit Link (Desktop) */}
            <div className="hidden lg:flex justify-between items-start mb-2">
              <Skeleton width="85%" height={36} />
            </div>

            {/* Rating Skeleton */}
            <div className="flex items-center space-x-2 mb-4">
              <Skeleton circle width={16} height={16} count={5} inline style={{ marginRight: '4px' }} />
              <Skeleton width={100} height={16} />
            </div>

            {/* Description Skeleton */}
            <div className="space-y-2 mb-6">
              <Skeleton count={3} height={16} />
            </div>

            {/* Price Skeleton */}
            <div className="mb-6">
              <Skeleton width={140} height={32} />
            </div>

            {/* Action Buttons Skeleton */}
            <div className="flex space-x-4 py-2 mb-4">
              <Skeleton width={120} height={48} borderRadius="9999px" />
              <Skeleton width={140} height={48} borderRadius="9999px" />
            </div>

            {/* Features List Skeleton */}
            <div className="space-y-3 mb-6 mt-4 border-t pt-6">
              {Array.from({ length: 3 }, (_, index) => (
                <div key={index} className="flex items-center">
                  <Skeleton circle width={20} height={20} className="mr-3" />
                  <Skeleton width={200} height={18} />
                </div>
              ))}
            </div>
          </div>
          </div>

          {/* Tabs Skeleton */}
          <div className="border-b border-gray-200 mt-4">
            <nav className="flex space-x-8">
              {Array.from({ length: 3 }, (_, index) => (
                <div key={index} className="py-4">
                  <Skeleton width={128} height={24} />
                </div>
              ))}
            </nav>
          </div>

          {/* Tab Content Skeleton */}
          <div className="mt-4 space-y-4">
            <Skeleton count={4} />
          </div>
        </div>

        {/* Related Products Skeleton */}
        <Skeleton width={192} height={32} className="my-4" />
        <div className="grid grid-cols-1 sm:grid-cols-3 md:grid-cols-4 gap-2">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="col-span-1">
              <div className="border border-gray-200 rounded overflow-hidden">
                {/* Product Image Skeleton */}
                <div className="relative w-full aspect-square">
                  <Skeleton height="100%" />
                </div>
                {/* Product Details Skeleton */}
                <div className="p-4 space-y-2">
                  <Skeleton width="75%" height={16} />
                  <Skeleton width="50%" height={16} />
                  <div className="flex justify-between items-center">
                    <Skeleton width={64} height={20} />
                    <Skeleton width={80} height={32} />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

interface RouteParams {
  [slug: string]: string | undefined;
}

const ProductSingle: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { slug } = useParams<RouteParams>();
  const [product, setProduct] = useState<Product | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const fetchData = async () => {
      // Ignore reserved static routes that shouldn't be processed by this dynamic segment
      const reservedRoutes = ['cart', 'category', 'checkout', 'orders', 'wishlist'];
      if (!slug || (typeof slug === 'string' && reservedRoutes.includes(slug))) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      try {
        const adData = await fetchProductBySlug(slug as string);
        setProduct(adData);
        try {
          const relatedData = await fetchRelatedProducts(slug as string);
          setRelatedProducts(relatedData || []);
        } catch {
          setRelatedProducts([]);
        }
      } catch (_error) {
        // Prevent console error from being thrown again if we just want it to be null
        setProduct(null);
        setRelatedProducts([]);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [slug]);

  useEffect(() => {
    if (!product) return;
    const visitKey = 'visited_products';
    const stored = sessionStorage.getItem(visitKey);
    const visitedArray: { id: number; name: string; visited_at: string }[] =
      stored ? JSON.parse(stored) : [];
    if (!visitedArray.some((entry) => entry.id === product.id)) {
      const visitDetails = {
        id: product.id,
        name: product.title,
        visited_at: new Date().toISOString(),
      };
      visitedArray.push(visitDetails);
      sessionStorage.setItem(visitKey, JSON.stringify(visitedArray));
      if (isAuthenticated) {
        createVisit({
          item_id: product.id,
          item_type: 'product',
          timestamp: visitDetails.visited_at,
        }).catch(console.error);
      }
    }
  }, [product, isAuthenticated]);

  return (
    <>
      {isLoading ? (
        <ProductDetailSkeleton />
      ) : (
        <ProductDetailView product={product} relatedProducts={relatedProducts} />
      )}
    </>
  );
};

export default ProductSingle;
