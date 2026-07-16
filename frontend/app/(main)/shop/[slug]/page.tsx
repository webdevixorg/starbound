// src/pages/ProductSingle.tsx
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import ProductDetailView from '@/components/PageComponents/ProductDetailView';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { useCart } from '@/context/CartContext';

import PaymentMethods from '@/components/UI/Icons/PaymentMethods';
import { formatCurrency } from '@/helpers/common';
import TickSheildIcon from '@/components/UI/Icons/TickSheild';
import { Product } from '@/types/types';
import { mockProducts } from '@/helpers/mockProducts';
import ProductCardGrid from '@/components/PageComponents/ProdutctCardGrid';
import HtmlContent from '@/helpers/content';
import AddToCartButton from '@/components/UI/Buttons/AddToCartButton';
import HeartIcon from '@/components/UI/Icons/Heart';
import Compare from '@/components/UI/Icons/Compare';
import BreadcrumbsComponent from '@/components/Common/Breadcrumbs';
import {
  fetchProductBySlug,
  fetchRelatedProducts,
} from '@/services/apiProducts';
import Rating from '@/components/Common/Rating';
import ReviewsSystem from '@/components/PageComponents/Review';
import ProductGallery from '@/components/PageComponents/ProductGallery';
import ShareSection from '@/components/PageComponents/Share/ShareSection';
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
        <div className="mb-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Product Gallery Skeleton */}
            <div>
              {/* Main Image Skeleton */}
              <div className="main-image relative w-full h-[485px] mb-4">
                <Skeleton height="100%" />
              </div>

              {/* Thumbnail Gallery Skeleton */}
              <div className="thumbnail-gallery flex space-x-2 overflow-x-auto">
                {Array.from({ length: 4 }, (_, index) => (
                  <div key={index} className="w-20 h-20 flex-shrink-0">
                    <Skeleton height="100%" />
                  </div>
                ))}
              </div>
            </div>

            {/* Product Details Skeleton */}
            <div className="px-4 space-y-4">
              {/* Title and Edit Link */}
              <div className="flex justify-between items-center mb-2">
                <Skeleton width="75%" height={28} />
                <Skeleton width={48} height={20} />
              </div>

              {/* Rating Skeleton */}
              <div className="flex items-center space-x-2 mb-4">
                <Skeleton circle width={16} height={16} count={5} />
                <Skeleton width={80} height={16} />
              </div>

              {/* Price Skeleton */}
              <div className="mb-4">
                <Skeleton width={128} height={24} />
              </div>

              {/* Description Skeleton */}
              <div className="space-y-2 mb-8">
                <Skeleton count={3} />
              </div>

              {/* Quantity and Cart Skeleton */}
              <div className="cart flex items-center mb-4">
                <div className="quantity flex items-center border border-gray-300 mr-4">
                  <Skeleton width={32} height={32} />
                  <Skeleton width={40} height={32} />
                  <Skeleton width={32} height={32} />
                </div>
                <Skeleton width={128} height={40} />
              </div>

              {/* Action Buttons Skeleton */}
              <div className="flex space-x-4 py-2 mb-4 border-b">
                <Skeleton width={96} height={32} />
                <Skeleton width={128} height={32} />
              </div>

              {/* Features List Skeleton */}
              <div className="space-y-2 mb-4">
                {Array.from({ length: 2 }, (_, index) => (
                  <div key={index} className="flex items-center">
                    <Skeleton circle width={16} height={16} className="mr-2" />
                    <Skeleton width={256} height={16} />
                  </div>
                ))}
              </div>

              {/* Payment Methods Skeleton */}
              <Skeleton width={192} height={32} className="mb-4" />

              {/* Product Meta Skeleton */}
              <div className="space-y-2 text-sm">
                <Skeleton width={128} height={16} />
                <Skeleton width={192} height={16} />
                <Skeleton width={160} height={16} />
              </div>

              {/* Share Section Skeleton */}
              <Skeleton width={144} height={32} />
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
  const { state } = useCart();
  const router = useRouter();

  const { slug } = useParams<RouteParams>();
  const [product, setProduct] = useState<Product | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState(0);
  const [quantity, setQuantity] = useState<number>(1);

  const handleTabChange = (index: number) => setActiveTab(index);
  const handleIncrement = () => setQuantity((q) => q + 1);
  const handleDecrement = () => setQuantity((q) => (q > 1 ? q - 1 : 1));

  useEffect(() => {
    const fetchData = async () => {
      if (!slug) return;

      setIsLoading(true);
      try {
        const adData = await fetchProductBySlug(slug);
        setProduct(adData);
        try {
          const relatedData = await fetchRelatedProducts(slug);
          setRelatedProducts(relatedData || []);
        } catch {
          setRelatedProducts([]);
        }
      } catch (error) {
        console.error('Error fetching data from API, using mock fallback:', error);
        // Fallback to mockProducts
        const mockProduct = mockProducts.find((p) => p.slug === slug);
        if (mockProduct) {
          setProduct(mockProduct);
          // Get some mock related products
          const mockRelated = mockProducts
            .filter((p) => p.slug !== slug)
            .slice(0, 4);
          setRelatedProducts(mockRelated);
        } else {
          setProduct(null);
        }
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
