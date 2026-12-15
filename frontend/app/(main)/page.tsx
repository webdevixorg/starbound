'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import ProductCardGrid from '@/components/PageComponents/ProductCardGrid';
import DealAndFeaturedSection from '@/components/PageComponents/DealAndFeaturedSection';
import VehiclePartsFinder from '@/components/PageComponents/VehiclePartsFinder';
import GenuineBrandShowcase from '@/components/PageComponents/GenuineBrandShowcase';
import { fetchLatestPosts, fetchCategories } from '@/services/api';
import { getPublicImageUrl } from '@/helpers/media';
import { Category, Product } from '@/types/types';
import { fetchProducts, fetchProductsForSections } from '@/services/apiProducts';
import { fetchBanners, Banner } from '@/services/apiBanners';
import { buildHomepageView, getHomepageCustomization } from '@/helpers/homepageCustomization';
import { NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL } from '@/utils/env';
import { fetchSiteSettings } from '@/services/apiSiteSettings';
import { useSelectedVehicle } from '@/context/VehicleContext';
import {
  ACTIVE_CATEGORY_PILLARS,
  LOGIVIS_BRAND,
  buildWhatsAppFitmentUrl,
  resolveCategoryForPillar,
} from '@/config/brand';

interface BlogArticle {
  id: number;
  slug: string;
  title: string;
  date: string;
  desc: string;
  image: string;
}

const decodeHtmlEntities = (value: string): string => {
  if (!value) return '';
  if (typeof window === 'undefined') return value;
  const textarea = document.createElement('textarea');
  textarea.innerHTML = value;
  return textarea.value;
};

const normalizeBlogText = (value: string, maxLength?: number): string => {
  if (!value) return '';

  const decoded = decodeHtmlEntities(value)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/`{1,3}([^`]+)`{1,3}/g, '$1')
    .replace(/\bhfghfgh\b/gi, '');

  const plainText =
    decoded
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || '';

  if (!maxLength || plainText.length <= maxLength) {
    return plainText;
  }

  return `${plainText.slice(0, maxLength).trim()}...`;
};

const PillarIcon: React.FC<{ id: string }> = ({ id }) => {
  switch (id) {
    case 'engine-filters':
      return (
        <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
        </svg>
      );
    case 'brake-pads-maintenance':
      return (
        <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      );
    case 'ignition-electrical':
      return (
        <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
        </svg>
      );
    case 'wipers-visibility':
      return (
        <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      );
    case 'oils-cvt-coolants':
      return (
        <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
        </svg>
      );
    default:
      return (
        <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
        </svg>
      );
  }
};

export default function HomePage() {
  // Products states
  const [trendingProducts, setTrendingProducts] = useState<Product[]>([]);
  const [bestSellers, setBestSellers] = useState<Product[]>([]);
  const [newArrivals, setNewArrivals] = useState<Product[]>([]);

  // Editorial, Categories & Banners states
  const [blogArticles, setBlogArticles] = useState<BlogArticle[]>([]);
  const [apiCategories, setApiCategories] = useState<Category[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);

  // Loading states
  const [activeTab, setActiveTab] = useState<'trending' | 'bestsellers' | 'newarrivals'>('trending');
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [dealProduct, setDealProduct] = useState<Product | null>(null);
  const [homepageView, setHomepageView] = useState(() => buildHomepageView());
  const { selectedVehicle } = useSelectedVehicle();
  const [productsLoading, setProductsLoading] = useState(true);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  // Load editorial posts, categories, and banners
  useEffect(() => {
    const loadAllData = async () => {
      try {
        setLoading(true);
        setDataError(null);

        let customization = getHomepageCustomization();

        const [apiSettings, postsRes, catsRes, fetchedBanners] = await Promise.all([
          fetchSiteSettings().catch(() => null),
          fetchLatestPosts(1, 3, 17).catch(() => null),
          fetchCategories(1, 100, 19).catch(() => null),
          fetchBanners().catch(() => []),
        ]);

        if (
          apiSettings &&
          apiSettings.front_page_config &&
          Object.keys(apiSettings.front_page_config).length > 0
        ) {
          customization = apiSettings.front_page_config as any;
        }

        setHomepageView(buildHomepageView(customization));

        if (postsRes && postsRes.results && postsRes.results.length > 0) {
          const latestPosts = [...postsRes.results].sort((a, b) => {
            const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
            const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
            return bTime - aTime;
          });

          const mappedArticles = latestPosts.map((post) => {
            const postImg =
              post.images && post.images.length > 0 ? post.images[0].image_path : '';
            const imageUrl = postImg ? getPublicImageUrl('posts', post.id, postImg) : '';

            let formattedDate = '';
            if (post.created_at) {
              try {
                const dateObj = new Date(post.created_at);
                formattedDate = dateObj.toLocaleDateString('en-US', {
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                });
              } catch (_e) {}
            }

            return {
              id: post.id,
              slug: post.slug,
              title: normalizeBlogText(post.title || '', 120),
              date: formattedDate,
              desc: normalizeBlogText(post.description || '', 150),
              image: imageUrl,
            };
          });
          setBlogArticles(mappedArticles);
        } else {
          setBlogArticles([]);
        }

        const catsData = catsRes?.results || (Array.isArray(catsRes) ? catsRes : []);
        setApiCategories(catsData);
        setBanners(fetchedBanners);
      } catch (error) {
        console.error('Error loading homepage data:', error);
        setDataError('Some homepage content could not be loaded right now. Please refresh the page.');
        setBlogArticles([]);
        setApiCategories([]);
        setBanners([]);
      } finally {
        setLoading(false);
      }
    };

    loadAllData();
  }, []);

  // Fetch products reacting to vehicle context
  useEffect(() => {
    const loadProducts = async () => {
      try {
        setProductsLoading(true);
        const brand = selectedVehicle?.brand || null;
        const model = selectedVehicle?.model || null;

        const vehicleFilters: Array<{ type: string; name?: string }> = [];
        if (brand) vehicleFilters.push({ type: 'brand', name: brand });
        if (model) vehicleFilters.push({ type: 'model', name: model });

        const [trendingRes, bestRes, newRes, fallbackPoolRes] = await Promise.all([
          fetchProductsForSections('popular', 15, brand, model).catch(() => null),
          fetchProductsForSections('featured', 15, brand, model).catch(() => null),
          fetchProductsForSections('latest', 15, brand, model).catch(() => null),
          fetchProducts('-price', 1, 20, vehicleFilters).catch(() => null),
        ]);

        const rawTrending: Product[] = trendingRes?.results?.length ? trendingRes.results : [];
        const rawBest: Product[] = bestRes?.results?.length ? bestRes.results : [];
        const rawNew: Product[] = newRes?.results?.length ? newRes.results : [];
        const rawFallback: Product[] = Array.isArray(fallbackPoolRes?.results)
          ? fallbackPoolRes.results
          : [];

        const pickUnique = (
          primary: Product[],
          fallback: Product[],
          excludeIds: Set<number>,
          limit: number
        ): Product[] => {
          const picked: Product[] = [];
          const seen = new Set<number>();

          for (const list of [primary, fallback]) {
            for (const item of list) {
              if (picked.length >= limit) break;
              if (!item || seen.has(item.id) || excludeIds.has(item.id)) continue;
              seen.add(item.id);
              picked.push(item);
            }
          }

          if (picked.length < limit) {
            for (const item of primary) {
              if (picked.length >= limit) break;
              if (!item || seen.has(item.id)) continue;
              seen.add(item.id);
              picked.push(item);
            }
          }

          return picked;
        };

        const usedIds = new Set<number>();
        const uniqueNewArrivals = pickUnique(rawNew, rawFallback, usedIds, 5);
        uniqueNewArrivals.forEach((p) => usedIds.add(p.id));

        const uniqueTrending = pickUnique(rawTrending, rawFallback, usedIds, 5);
        uniqueTrending.forEach((p) => usedIds.add(p.id));

        const uniqueBestSellers = pickUnique(
          rawBest,
          [...rawFallback, ...rawTrending, ...rawNew],
          usedIds,
          8
        );

        setNewArrivals(uniqueNewArrivals);
        setTrendingProducts(uniqueTrending);
        setBestSellers(uniqueBestSellers);

        if (uniqueTrending.length > 0) {
          setDealProduct((prev) => prev ?? uniqueTrending[0]);
        }
      } catch (error) {
        console.error('Error loading products for sections:', error);
      } finally {
        setProductsLoading(false);
      }
    };

    loadProducts();
  }, [selectedVehicle?.brand, selectedVehicle?.model]);

  const getActiveProducts = () => {
    switch (activeTab) {
      case 'bestsellers':
        return bestSellers;
      case 'newarrivals':
        return newArrivals;
      case 'trending':
      default:
        return trendingProducts;
    }
  };

  const baseMediaUrl =
    NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL ||
    'https://aoietcpdxtssvenorbqi.supabase.co/storage/v1/object/public/starbound-media';

  return (
    <div className="w-full bg-[#F8FAFC] text-[#0F172A] pb-0 font-sans">
      {dataError && !loading && (
        <section className="container mx-auto px-4 pt-6">
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
            {dataError}
          </div>
        </section>
      )}

      {/* 1. ABOVE-THE-FOLD HERO WITH 3-STEP VEHICLE FITMENT FINDER */}
      <section
        id="vehicle-finder"
        className="w-full bg-[#0F172A] text-white border-b border-slate-800 relative overflow-hidden"
      >
        <div className="absolute inset-0 pointer-events-none opacity-25">
          <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#DC2626]/25 blur-3xl" />
          <div className="absolute -bottom-24 right-0 w-96 h-96 rounded-full bg-[#059669]/20 blur-3xl" />
        </div>

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left Copy & Positioning */}
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#1E293B] border border-slate-700 px-3.5 py-1.5 text-xs font-semibold text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-[#059669] animate-pulse" />
                <span>Kandy Specialist Retailer • 1–2 Business Day Islandwide Courier</span>
              </div>

              <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-[1.12] text-white">
                100% Genuine Fast-Moving Parts for{' '}
                <span className="text-[#DC2626]">Sri Lankan Motorists</span>
              </h1>

              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                Curated, lightweight (&lt; 2.00 kg) courier-ready maintenance parts and Tier-1 car
                care essentials engineered for{' '}
                <strong className="text-white">Toyota, Honda, Nissan &amp; Suzuki</strong>. Select
                your chassis code to see verified fitment across all{' '}
                <span className="font-mono text-white font-semibold">
                  {LOGIVIS_BRAND.skuCount}
                </span>{' '}
                in-stock SKUs.
              </p>

              {/* Key Trust Metrics */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="rounded-xl bg-[#1E293B]/90 border border-slate-700/80 p-3.5">
                  <div className="font-heading text-sm font-bold text-white flex items-center gap-1.5">
                    <span className="text-[#059669]">✓</span> 100% Genuine OEM
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Direct-sourced authentic parts &amp; Tier-1 car care
                  </p>
                </div>
                <div className="rounded-xl bg-[#1E293B]/90 border border-slate-700/80 p-3.5">
                  <div className="font-heading text-sm font-bold text-white">
                    1–2 Day Dispatch
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Fast courier from Kandy • Free over Rs. 5,000
                  </p>
                </div>
                <div className="rounded-xl bg-[#1E293B]/90 border border-slate-700/80 p-3.5">
                  <div className="font-heading text-sm font-bold text-white">
                    Chassis Verification
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    WhatsApp fitment desk:{' '}
                    <span className="font-mono text-slate-200">{LOGIVIS_BRAND.phoneDisplay}</span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/shop"
                  className="inline-flex items-center justify-center rounded-lg bg-[#DC2626] hover:bg-red-700 text-white font-heading font-bold text-xs sm:text-sm uppercase tracking-wider px-6 py-3 transition-colors shadow-md"
                >
                  Browse Full Catalog
                </Link>
                <a
                  href={buildWhatsAppFitmentUrl(null, selectedVehicle)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#059669] hover:bg-emerald-700 text-white font-heading font-bold text-xs sm:text-sm px-5 py-3 transition-colors shadow-md"
                >
                  <span>Consult Fitment on WhatsApp</span>
                </a>
              </div>
            </div>

            {/* Right Interactive 3-Step Fitment Finder */}
            <div className="lg:col-span-5">
              <VehiclePartsFinder />
            </div>
          </div>
        </div>
      </section>

      {/* 2. GENUINE BRAND SHOWCASE */}
      <GenuineBrandShowcase />

      {/* 3. STREAMLINED 6 ACTIVE INVENTORY PILLARS */}
      <section className="container mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
          <div>
            <span className="text-xs font-bold uppercase text-[#DC2626] tracking-[0.18em]">
              Active Kandy Stock
            </span>
            <h2 className="font-heading text-2xl md:text-3xl font-bold text-[#0F172A] tracking-tight mt-1">
              Shop By 6 Core Maintenance Pillars
            </h2>
          </div>
          <Link
            href="/shop"
            className="text-xs font-bold uppercase tracking-wider text-[#0F172A] hover:text-[#DC2626] transition-colors"
          >
            View All 74+ SKUs →
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {ACTIVE_CATEGORY_PILLARS.map((pillar) => {
            const matchedCat = resolveCategoryForPillar(pillar, apiCategories);
            const rawImg = matchedCat?.images?.[0]?.image_path || '';
            const catImgUrl = rawImg
              ? rawImg.startsWith('http')
                ? rawImg
                : `${baseMediaUrl}/categories/${rawImg}`
              : '';
            const href = matchedCat?.slug
              ? `/shop?category=${encodeURIComponent(matchedCat.slug.trim())}`
              : `/shop?query=${encodeURIComponent(pillar.searchQuery)}`;

            return (
              <Link
                key={pillar.id}
                href={href}
                className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5 text-center shadow-sm hover:shadow-md hover:border-[#0F172A] transition-all duration-200 group flex flex-col items-center"
              >
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden mb-3.5 border border-[#E2E8F0] group-hover:border-[#DC2626] transition-all bg-[#F8FAFC] flex items-center justify-center p-2 text-[#0F172A] group-hover:text-[#DC2626]">
                  {catImgUrl ? (
                    <img
                      loading="lazy"
                      src={catImgUrl}
                      alt={pillar.name}
                      className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <PillarIcon id={pillar.id} />
                  )}
                </div>
                <h3 className="font-heading text-xs sm:text-sm font-bold text-[#0F172A] group-hover:text-[#DC2626] transition-colors leading-snug">
                  {pillar.name}
                </h3>
                <span className="text-[11px] text-[#475569] mt-1 leading-snug line-clamp-2">
                  {pillar.shortDesc}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 4. TABBED PRODUCT GRID (Trending, Best Sellers, New Arrivals) */}
      <section className="container mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col sm:flex-row items-center justify-between pb-4 mb-4 md:mb-8 gap-4">
          <div className="flex items-center gap-2">
            <h2 className="font-heading text-xl md:text-2xl font-bold uppercase text-[#0F172A] tracking-tight">
              {activeTab === 'bestsellers'
                ? 'Best Sellers'
                : activeTab === 'newarrivals'
                  ? 'New Arrivals'
                  : 'Trending Parts & Care'}
            </h2>
          </div>
          <div className="flex overflow-x-auto no-scrollbar w-full sm:w-auto pb-2 sm:pb-0 gap-2 md:gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('trending')}
              className={`whitespace-nowrap px-4 sm:px-5 py-2 rounded-md text-[11px] sm:text-xs font-heading font-bold uppercase tracking-wider transition-all border ${
                activeTab === 'trending'
                  ? 'bg-[#0F172A] border-[#0F172A] text-white shadow-sm'
                  : 'bg-white border-[#E2E8F0] text-[#475569] hover:border-[#0F172A] hover:text-[#0F172A]'
              }`}
            >
              Trending
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('bestsellers')}
              className={`whitespace-nowrap px-4 sm:px-5 py-2 rounded-md text-[11px] sm:text-xs font-heading font-bold uppercase tracking-wider transition-all border ${
                activeTab === 'bestsellers'
                  ? 'bg-[#0F172A] border-[#0F172A] text-white shadow-sm'
                  : 'bg-white border-[#E2E8F0] text-[#475569] hover:border-[#0F172A] hover:text-[#0F172A]'
              }`}
            >
              Best Sellers
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('newarrivals')}
              className={`whitespace-nowrap px-4 sm:px-5 py-2 rounded-md text-[11px] sm:text-xs font-heading font-bold uppercase tracking-wider transition-all border ${
                activeTab === 'newarrivals'
                  ? 'bg-[#0F172A] border-[#0F172A] text-white shadow-sm'
                  : 'bg-white border-[#E2E8F0] text-[#475569] hover:border-[#0F172A] hover:text-[#0F172A]'
              }`}
            >
              New Arrivals
            </button>
          </div>
        </div>

        {productsLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-6">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="bg-white border border-[#E2E8F0] rounded-xl h-96 animate-pulse" />
            ))}
          </div>
        ) : getActiveProducts().length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-5">
            {getActiveProducts().slice(0, 5).map((product, idx) => (
              <ProductCardGrid
                key={product.id}
                product={product}
                imageHeight="aspect-square"
                index={idx}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#E2E8F0] bg-white p-10 text-center">
            <p className="text-base font-semibold text-[#0F172A]">
              No products matched your active filter right now.
            </p>
            <Link
              href="/shop"
              className="mt-3 inline-block text-sm font-bold text-[#DC2626] hover:underline"
            >
              Browse full catalog →
            </Link>
          </div>
        )}
      </section>

      {/* 5. TRIPLE PROMO BANNERS */}
      {homepageView.showTriplePromoBanners && (
        <section className="container mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {homepageView.tripleBanners &&
            homepageView.tripleBanners.some((b) => b.title || b.image)
              ? homepageView.tripleBanners.map((banner, index) => {
                  if (!banner || (!banner.title && !banner.image)) {
                    return <div key={`empty-${index}`}></div>;
                  }
                  const isLightText =
                    banner.textColor === 'light' || (index === 1 && banner.textColor !== 'dark');
                  const bgColor =
                    banner.backgroundColor || (index === 1 ? '#0F172A' : '#FFFFFF');
                  return (
                    <div
                      key={index}
                      style={{ backgroundColor: bgColor }}
                      className="relative group rounded-xl border border-[#E2E8F0] overflow-hidden aspect-[2/1] sm:aspect-[16/9] lg:aspect-[1.8/1] shadow-sm flex items-center"
                    >
                      <div className="absolute right-0 top-0 bottom-0 w-[55%] flex items-center justify-end z-0">
                        <img
                          loading="lazy"
                          src={banner.image}
                          alt={banner.title ? banner.title.replace(/<[^>]*>?/gm, ' ') : 'Promo Banner'}
                          className="w-full h-full object-contain object-right transition-transform duration-700 group-hover:scale-105"
                        />
                      </div>
                      <div className="w-[62%] p-5 md:p-6 z-10 flex flex-col justify-center h-full relative">
                        {banner.subtitle && (
                          <span
                            className={`text-xs font-bold mb-1 ${
                              isLightText ? 'text-emerald-400' : 'text-[#DC2626]'
                            }`}
                          >
                            {banner.subtitle}
                          </span>
                        )}
                        {banner.title && (
                          <h3
                            className={`font-heading text-lg md:text-xl font-bold uppercase leading-tight ${
                              isLightText ? 'text-white' : 'text-[#0F172A]'
                            }`}
                          >
                            {banner.title}
                          </h3>
                        )}
                        {banner.link && (
                          <Link
                            href={banner.link}
                            className={`text-xs font-bold underline uppercase mt-3 transition-colors w-max hover:opacity-80 ${
                              isLightText ? 'text-white' : 'text-[#DC2626]'
                            }`}
                            style={{ textUnderlineOffset: '4px' }}
                          >
                            Shop Now
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })
              : ['home_triple_1', 'home_triple_2', 'home_triple_3'].map((pos, index) => {
                  const banner = banners.find((b) => b.position === pos);
                  if (!banner) return null;

                  const rawImgUrl =
                    banner.images && banner.images.length > 0 ? banner.images[0].image_path : '';
                  const imgUrl = rawImgUrl ? getPublicImageUrl('banners', banner.id, rawImgUrl) : '';
                  const isLightText = index === 1;
                  const bgColor = index === 1 ? '#0F172A' : '#FFFFFF';

                  return (
                    <div
                      key={pos}
                      style={{ backgroundColor: bgColor }}
                      className="relative group rounded-xl border border-[#E2E8F0] overflow-hidden aspect-[2/1] sm:aspect-[16/9] lg:aspect-[1.8/1] shadow-sm flex items-center"
                    >
                      {imgUrl && (
                        <div className="absolute right-0 top-0 bottom-0 w-[55%] flex items-center justify-end z-0">
                          <img
                            loading="lazy"
                            src={imgUrl}
                            alt={banner.title ? banner.title.replace(/<[^>]*>?/gm, ' ') : 'Promo Banner'}
                            className="w-full h-full object-contain object-right transition-transform duration-700 group-hover:scale-105"
                          />
                        </div>
                      )}
                      <div className="w-[62%] p-5 md:p-6 z-10 flex flex-col justify-center h-full relative">
                        {banner.subtitle && (
                          <span
                            className={`text-xs font-bold mb-1 ${
                              isLightText ? 'text-emerald-400' : 'text-[#DC2626]'
                            }`}
                          >
                            {banner.subtitle}
                          </span>
                        )}
                        {banner.title && (
                          <h3
                            className={`font-heading text-lg md:text-xl font-bold uppercase leading-tight ${
                              isLightText ? 'text-white' : 'text-[#0F172A]'
                            }`}
                          >
                            {banner.title}
                          </h3>
                        )}
                        <Link
                          href={banner.link || '/shop'}
                          className={`text-xs font-bold underline uppercase mt-3 transition-colors w-max hover:opacity-80 ${
                            isLightText ? 'text-white' : 'text-[#DC2626]'
                          }`}
                          style={{ textUnderlineOffset: '4px' }}
                        >
                          Shop Now
                        </Link>
                      </div>
                    </div>
                  );
                })}
          </div>
        </section>
      )}

      {/* 6. AUTHENTIC KANDY FULFILLMENT & TRUST HIGHLIGHTS */}
      <section className="bg-white border-y border-[#E2E8F0] py-8 md:py-10 my-6">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-8">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-slate-100 rounded-xl flex items-center justify-center text-[#0F172A] flex-shrink-0">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                </svg>
              </div>
              <div>
                <h3 className="font-heading text-sm font-bold text-[#0F172A]">1–2 Day Islandwide Courier</h3>
                <p className="text-xs text-[#475569] mt-0.5">Free delivery on orders over Rs. 5,000</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center text-[#059669] flex-shrink-0">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <div>
                <h3 className="font-heading text-sm font-bold text-[#0F172A]">100% Genuine Guarantee</h3>
                <p className="text-xs text-[#475569] mt-0.5">Direct-sourced OEM &amp; Tier-1 car care</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-red-50 rounded-xl flex items-center justify-center text-[#DC2626] flex-shrink-0">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
              </div>
              <div>
                <h3 className="font-heading text-sm font-bold text-[#0F172A]">Chassis-Matched Fitment</h3>
                <p className="text-xs text-[#475569] mt-0.5">Verified for Toyota, Honda, Nissan &amp; Suzuki</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-slate-100 rounded-xl flex items-center justify-center text-[#0F172A] flex-shrink-0">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                </svg>
              </div>
              <div>
                <h3 className="font-heading text-sm font-bold text-[#0F172A]">Kandy Fitment Concierge</h3>
                <p className="text-xs text-[#475569] mt-0.5 font-mono">{LOGIVIS_BRAND.phoneDisplay}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. SPECIALIST PICK & FAST-MOVING ESSENTIALS */}
      <DealAndFeaturedSection dealProduct={dealProduct} featuredProducts={bestSellers} />

      {/* 8. TECHNICAL MAINTENANCE GUIDES */}
      {blogArticles.length > 0 && (
        <section className="container mx-auto px-4 sm:px-6 lg:px-8 py-12 font-sans">
          <div className="flex items-center justify-between mb-6">
            <div>
              <span className="text-xs font-bold uppercase text-[#DC2626] tracking-[0.18em]">
                Logivis Technical Team
              </span>
              <h2 className="font-heading text-xl md:text-2xl font-bold text-[#0F172A] tracking-tight mt-0.5">
                Maintenance Guides &amp; DIY Tutorials
              </h2>
            </div>
            <Link
              href="/posts"
              className="text-xs font-bold uppercase tracking-wider text-[#0F172A] hover:text-[#DC2626] transition-colors"
            >
              All Guides →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {blogArticles.slice(0, 3).map((art) => (
              <article
                key={art.id}
                className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow"
              >
                <Link href={`/posts/${art.slug}`} className="block group">
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                    {art.image ? (
                      <img
                        loading="lazy"
                        src={art.image}
                        alt={art.title}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-300">
                        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                      </div>
                    )}
                  </div>
                  <div className="p-5">
                    <div className="flex items-center gap-2 text-[11px] font-semibold text-[#475569] mb-2">
                      <span>Logivis Technical Team</span>
                      {art.date && (
                        <>
                          <span>•</span>
                          <span>{art.date}</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-heading text-base font-bold text-[#0F172A] group-hover:text-[#DC2626] transition-colors leading-snug line-clamp-2">
                      {art.title}
                    </h3>
                    {art.desc && (
                      <p className="text-xs text-[#475569] mt-2 line-clamp-2 leading-relaxed">
                        {art.desc}
                      </p>
                    )}
                  </div>
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 9. MAINTENANCE REMINDERS & RESTOCK ALERTS */}
      <section className="w-full bg-[#1E293B] border-t border-slate-700 py-12 md:py-14 text-white mt-6 mb-0">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row items-center justify-between gap-8">
          <div className="text-center lg:text-left">
            <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
              Logivis Service Alerts
            </span>
            <h2 className="font-heading text-2xl md:text-3xl font-bold text-white mt-1 leading-tight">
              Get Genuine Restock &amp; Service Interval Alerts
            </h2>
            <p className="text-slate-300 text-xs sm:text-sm mt-1.5 font-medium">
              Stay updated on OEM filter arrivals, Liqui Moly drops, and Sri Lankan vehicle DIY guides.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSubscribed(true);
              setNewsletterEmail('');
            }}
            className="w-full lg:max-w-md flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
          >
            <input
              type="email"
              required
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Your email address"
              aria-label="Your email address"
              className="bg-white text-[#0F172A] w-full px-4 py-3 rounded-lg text-sm font-medium focus:outline-none placeholder-slate-400 focus:ring-2 focus:ring-[#DC2626]"
            />
            <button
              type="submit"
              className="w-full sm:w-auto bg-[#DC2626] hover:bg-red-700 text-white font-heading font-bold uppercase text-xs tracking-wider px-7 py-3 rounded-lg transition-colors shadow-md flex-shrink-0"
            >
              {subscribed ? 'Subscribed ✓' : 'Subscribe'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
