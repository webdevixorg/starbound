'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import ProductCardGrid from '@/components/PageComponents/ProductCardGrid';
import DealAndFeaturedSection from '@/components/PageComponents/DealAndFeaturedSection';
import { fetchLatestPosts, fetchCategories } from '@/services/api';
import { getPublicImageUrl } from '@/helpers/media';
import { Category, Product } from '@/types/types';
import { fetchProducts, fetchProductsForSections } from '@/services/apiProducts';
import { fetchBanners, Banner } from '@/services/apiBanners';
import { buildHomepageView, getHomepageCustomization } from '@/helpers/homepageCustomization';
import { NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL } from '@/utils/env';
import { fetchSiteSettings } from '@/services/apiSiteSettings';
import { useSelectedVehicle } from '@/context/VehicleContext';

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

const CategoryIcon: React.FC<{ slug?: string; name?: string }> = ({ slug = '', name = '' }) => {
  const key = `${slug} ${name}`.toLowerCase();
  if (key.includes('filter')) {
    return (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
      </svg>
    );
  }
  if (key.includes('brake')) {
    return (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    );
  }
  if (key.includes('ignition') || key.includes('spark') || key.includes('power') || key.includes('electric')) {
    return (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
      </svg>
    );
  }
  if (key.includes('wiper') || key.includes('visibility') || key.includes('bulb') || key.includes('light')) {
    return (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
      </svg>
    );
  }
  if (key.includes('oil') || key.includes('cvt') || key.includes('coolant') || key.includes('lubricant')) {
    return (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
      </svg>
    );
  }
  if (key.includes('accessor')) {
    return (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
      </svg>
    );
  }
  return (
    <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
    </svg>
  );
};

export default function HomePage() {
  // Products states
  const [trendingProducts, setTrendingProducts] = useState<Product[]>([]);
  const [bestSellers, setBestSellers] = useState<Product[]>([]);
  const [newArrivals, setNewArrivals] = useState<Product[]>([]);

  // Editorial, Categories & Banners states
  const [blogArticles, setBlogArticles] = useState<BlogArticle[]>([]);
  const [apiCategories, setApiCategories] = useState<Category[]>([]);
  const [totalProductCount, setTotalProductCount] = useState<number | null>(null);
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
        if (typeof fallbackPoolRes?.count === 'number' && (!brand && !model)) {
          setTotalProductCount(fallbackPoolRes.count);
        }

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
    <div className="w-full bg-[#F4F7FB] text-[#0F172A] pb-0 font-sans">
      {dataError && !loading && (
        <section className="container mx-auto px-4 sm:px-6 lg:px-8 pt-5">
          <div className="rounded-xl border border-amber-200 bg-amber-50/90 backdrop-blur-sm px-4 py-3 text-sm font-medium text-amber-900">
            {dataError}
          </div>
        </section>
      )}

      {/* 1. SHOP BY 6 CORE MAINTENANCE PILLARS */}
      <section className="container mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              {selectedVehicle?.brand && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#2E6B12] bg-[#EFF8E9] border border-[#5CAA2E]/30 px-3 py-1 rounded-full">
                  <span>✓</span>
                  <span>
                    Tailored for {[selectedVehicle.brand, selectedVehicle.model].filter(Boolean).join(' ')}
                  </span>
                </span>
              )}
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl md:text-[34px] font-bold text-[#0B1320] tracking-tight leading-tight">
              Shop By Category
            </h1>
          </div>
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 self-start md:self-auto rounded-xl bg-white hover:bg-[#ff003eeb] text-[#0B1320] hover:text-white border border-[#DCE3EC] hover:border-[#ff003eeb] px-4 py-2.5 text-xs font-heading font-bold uppercase tracking-wider shadow-xs transition-all duration-200"
          >
            <span>
              {totalProductCount !== null && totalProductCount > 0
                ? `Browse All ${totalProductCount} Products`
                : 'Browse All Products'}
            </span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {loading && apiCategories.length === 0 ? (
            Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={`cat-skeleton-${idx}`}
                className="rounded-2xl bg-white/95 border border-[#DCE3EC] p-3.5 animate-pulse space-y-3"
              >
                <div className="flex items-start gap-3">
                  <div className="w-14 h-14 rounded-xl bg-slate-200 shrink-0" />
                  <div className="flex-1 space-y-2 pt-1">
                    <div className="h-4 bg-slate-200 rounded w-2/3" />
                    <div className="h-3 bg-slate-100 rounded w-full" />
                  </div>
                </div>
                <div className="pt-2 border-t border-slate-100 flex gap-1.5">
                  <div className="h-6 bg-slate-100 rounded-full w-20" />
                  <div className="h-6 bg-slate-100 rounded-full w-24" />
                </div>
              </div>
            ))
          ) : (
            apiCategories.map((cat) => {
              const rawImg = cat.images?.[0]?.image_path || '';
              const catImgUrl = rawImg
                ? rawImg.startsWith('http')
                  ? rawImg
                  : `${baseMediaUrl}/categories/${rawImg}`
                : '';
              const catSlug = (cat.slug || '').trim();
              const baseHref = catSlug
                ? `/shop?category=${encodeURIComponent(catSlug)}`
                : `/shop?query=${encodeURIComponent(cat.name)}`;
              const vehicleSuffix = selectedVehicle?.brand
                ? `&brand=${encodeURIComponent(selectedVehicle.brand)}`
                : '';
              const href = `${baseHref}${vehicleSuffix}`;
              const subCats = Array.isArray(cat.children) ? cat.children : [];
              const catDescription =
                (cat.description || '').trim() ||
                (subCats.length > 0
                  ? subCats
                      .slice(0, 3)
                      .map((sub) => sub.name)
                      .join(', ')
                  : 'Genuine OEM parts & automotive essentials');

              return (
                <div
                  key={cat.id}
                  className="group relative overflow-hidden rounded-2xl bg-white/95 backdrop-blur-md border border-[#DCE3EC] hover:border-[#FF003E]/55 shadow-glass hover:shadow-glass-hover transition-all duration-300 flex flex-col justify-between p-3 sm:p-3.5"
                >
                  {/* Subtle crimson radial accent glow on hover */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-14 -right-14 w-36 h-36 rounded-full bg-gradient-to-br from-[#ff003eeb]/10 via-[#ff003eeb]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                  />

                  <div className="flex items-start gap-3">
                    {/* Top Row: Framed Icon/Thumb */}
                    <div className="shrink-0">
                      <Link
                        href={href}
                        aria-label={`Browse ${cat.name}`}
                        className="w-14 h-14 rounded-xl overflow-hidden border border-[#E2E8F0] group-hover:border-[#FF003E]/40 bg-gradient-to-br from-[#F8FAFC] to-[#EEF2F7] group-hover:from-[#FFF0F3] group-hover:to-white flex items-center justify-center p-2 text-[#0B1320] group-hover:text-[#C2002F] transition-all duration-300 shrink-0 shadow-xs"
                      >
                        {catImgUrl ? (
                          <img
                            loading="lazy"
                            src={catImgUrl}
                            alt={cat.name}
                            className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-110"
                          />
                        ) : (
                          <CategoryIcon slug={catSlug} name={cat.name} />
                        )}
                      </Link>
                    </div>

                    {/* Title & Subtitle from DB */}
                    <Link href={href} className="block min-w-0 flex-1">
                      <h2 className="font-heading text-base sm:text-lg font-bold text-[#0B1320] group-hover:text-[#C2002F] transition-colors leading-snug">
                        {cat.name}
                      </h2>
                      <p className="text-xs sm:text-[13px] text-[#475569] mt-1 leading-relaxed line-clamp-2">
                        {catDescription}
                      </p>
                    </Link>
                  </div>

                  {/* Live DB Sub-Category Filter Chips + Explore Link */}
                  <div className="mt-2.5 pt-2 border-t border-[#EDF2F7] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {subCats.map((sub) => {
                        const subSlug = (sub.slug || '').trim();
                        const subHref =
                          catSlug && subSlug
                            ? `/shop?category=${encodeURIComponent(catSlug)}&subcategory=${encodeURIComponent(subSlug)}${vehicleSuffix}`
                            : `/shop?query=${encodeURIComponent(sub.name)}${vehicleSuffix}`;

                        return (
                          <Link
                            key={sub.id}
                            href={subHref}
                            className="rounded-full bg-[#F4F7FB] hover:bg-[#ff003eeb] border border-[#DCE3EC] hover:border-[#ff003eeb] px-2.5 py-1 text-[11px] font-semibold text-[#334155] hover:text-white transition-colors"
                          >
                            {sub.name}
                          </Link>
                        );
                      })}
                    </div>

                    <Link
                      href={href}
                      className="inline-flex items-center gap-1 text-xs font-heading font-bold text-[#C2002F] group-hover:translate-x-0.5 transition-transform shrink-0"
                    >
                      <span>Explore</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* 2. ISLAND-WIDE COURIER-READY TRENDING PARTS & CAR CARE */}
      <section className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-4 mb-4 md:mb-6 gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase text-[#C2002F] tracking-[0.18em]">
              Island-Wide Courier Ready
            </span>
            <h2 className="font-heading text-xl md:text-2xl font-bold text-[#0B1320] tracking-tight mt-0.5">
              {activeTab === 'bestsellers'
                ? 'Best Sellers'
                : activeTab === 'newarrivals'
                  ? 'New Arrivals'
                  : 'Trending Parts & Car Care'}
            </h2>
          </div>
          <div className="grid grid-cols-3 sm:flex w-full sm:w-auto gap-1.5 sm:gap-2 p-1 rounded-xl bg-[#E8EEF5]/90 border border-[#DCE3EC]">
            <button
              type="button"
              onClick={() => setActiveTab('trending')}
              className={`whitespace-nowrap px-3 sm:px-5 py-2 rounded-lg text-[11px] sm:text-xs font-heading font-bold uppercase tracking-wider transition-all text-center ${
                activeTab === 'trending'
                  ? 'bg-[#ff003eeb] text-white shadow-xs'
                  : 'text-[#334155] hover:bg-white/80 hover:text-[#C2002F]'
              }`}
            >
              Trending
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('bestsellers')}
              className={`whitespace-nowrap px-3 sm:px-5 py-2 rounded-lg text-[11px] sm:text-xs font-heading font-bold uppercase tracking-wider transition-all text-center ${
                activeTab === 'bestsellers'
                  ? 'bg-[#ff003eeb] text-white shadow-xs'
                  : 'text-[#334155] hover:bg-white/80 hover:text-[#C2002F]'
              }`}
            >
              Best Sellers
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('newarrivals')}
              className={`whitespace-nowrap px-3 sm:px-5 py-2 rounded-lg text-[11px] sm:text-xs font-heading font-bold uppercase tracking-wider transition-all text-center ${
                activeTab === 'newarrivals'
                  ? 'bg-[#ff003eeb] text-white shadow-xs'
                  : 'text-[#334155] hover:bg-white/80 hover:text-[#C2002F]'
              }`}
            >
              New Arrivals
            </button>
          </div>
        </div>

        {productsLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4 md:gap-5">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="bg-white/80 border border-[#DCE3EC] rounded-2xl h-96 animate-pulse" />
            ))}
          </div>
        ) : getActiveProducts().length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4 md:gap-5">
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
          <div className="rounded-2xl border border-dashed border-[#DCE3EC] bg-white/80 backdrop-blur-md p-10 text-center">
            <p className="text-base font-semibold text-[#0B1320]">
              No products matched your active filter right now.
            </p>
            <Link
              href="/shop"
              className="mt-3 inline-block text-sm font-bold text-[#C2002F] hover:underline"
            >
              Browse full catalog →
            </Link>
          </div>
        )}
      </section>

      {/* 3. THREE PROMOTIONAL ADVERTISEMENTS GRID */}
      {homepageView.showTriplePromoBanners && (
        <section className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {loading
              ? [0, 1, 2].map((i) => (
                  <div
                    key={`promo-skeleton-${i}`}
                    aria-hidden="true"
                    className="rounded-2xl border border-[#DCE3EC] bg-slate-200/70 animate-pulse aspect-[2/1] sm:aspect-[16/9] lg:aspect-[1.8/1]"
                  />
                ))
              : homepageView.tripleBanners &&
            homepageView.tripleBanners.some((b) => b.title || b.image)
              ? homepageView.tripleBanners.map((banner, index) => {
                  if (!banner || (!banner.title && !banner.image)) {
                    return <div key={`empty-${index}`}></div>;
                  }
                  const isAccentCard = index === 1;
                  return (
                    <div
                      key={index}
                      className={`relative group rounded-2xl border overflow-hidden aspect-[2/1] sm:aspect-[16/9] lg:aspect-[1.8/1] shadow-glass hover:shadow-glass-hover transition-all flex items-center ${
                        isAccentCard
                          ? 'bg-gradient-to-br from-[#FFF0F3] via-[#FFF6F8] to-[#F4F7FB] border-[#FF003E]/35'
                          : 'bg-white/90 backdrop-blur-md border-[#DCE3EC]'
                      }`}
                    >
                      <div className="absolute inset-0 w-full h-full z-0 bg-slate-200/70 animate-pulse">
                        <img
                          loading="lazy"
                          src={banner.image}
                          alt={banner.title ? banner.title.replace(/<[^>]*>?/gm, ' ') : 'Promo Banner'}
                          className="w-full h-full object-cover opacity-0 transition-[opacity,transform] duration-700 group-hover:scale-105"
                          ref={(el) => {
                            if (el && el.complete && el.naturalWidth > 0) {
                              el.classList.remove('opacity-0');
                              el.parentElement?.classList.remove('animate-pulse', 'bg-slate-200/70');
                            }
                          }}
                          onLoad={(e) => {
                            e.currentTarget.classList.remove("opacity-0");
                            e.currentTarget.parentElement?.classList.remove("animate-pulse", "bg-slate-200/70");
                          }}
                        />
                      </div>
                      <div className="w-[62%] p-5 md:p-6 z-10 flex flex-col justify-center h-full relative">
                        {banner.subtitle && (
                          <span className="text-xs font-bold mb-1 text-[#C2002F]">
                            {banner.subtitle}
                          </span>
                        )}
                        {banner.title && (
                          <h3 className="font-heading text-lg md:text-xl font-bold uppercase leading-tight text-[#0B1320]">
                            {banner.title}
                          </h3>
                        )}
                        {banner.link && (
                          <Link
                            href={banner.link}
                            className="text-xs font-bold underline uppercase mt-3 transition-colors w-max text-[#C2002F] hover:text-[#0B1320]"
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
                  const isAccentCard = index === 1;

                  return (
                    <div
                      key={pos}
                      className={`relative group rounded-2xl border overflow-hidden aspect-[2/1] sm:aspect-[16/9] lg:aspect-[1.8/1] shadow-glass hover:shadow-glass-hover transition-all flex items-center ${
                        isAccentCard
                          ? 'bg-gradient-to-br from-[#FFF0F3] via-[#FFF6F8] to-[#F4F7FB] border-[#FF003E]/35'
                          : 'bg-white/90 backdrop-blur-md border-[#DCE3EC]'
                      }`}
                    >
                      {imgUrl && (
                        <div className="absolute inset-0 w-full h-full z-0 bg-slate-200/70 animate-pulse">
                          <img
                            loading="lazy"
                            src={imgUrl}
                            alt={banner.title ? banner.title.replace(/<[^>]*>?/gm, ' ') : 'Promo Banner'}
                            className="w-full h-full object-cover opacity-0 transition-[opacity,transform] duration-700 group-hover:scale-105"
                          ref={(el) => {
                            if (el && el.complete && el.naturalWidth > 0) {
                              el.classList.remove('opacity-0');
                              el.parentElement?.classList.remove('animate-pulse', 'bg-slate-200/70');
                            }
                          }}
                          onLoad={(e) => {
                            e.currentTarget.classList.remove("opacity-0");
                            e.currentTarget.parentElement?.classList.remove("animate-pulse", "bg-slate-200/70");
                          }}
                          />
                        </div>
                      )}
                      <div className="w-[62%] p-5 md:p-6 z-10 flex flex-col justify-center h-full relative">
                        {banner.subtitle && (
                          <span className="text-xs font-bold mb-1 text-[#C2002F]">
                            {banner.subtitle}
                          </span>
                        )}
                        {banner.title && (
                          <h3 className="font-heading text-lg md:text-xl font-bold uppercase leading-tight text-[#0B1320]">
                            {banner.title}
                          </h3>
                        )}
                        <Link
                          href={banner.link || '/shop'}
                          className="text-xs font-bold underline uppercase mt-3 transition-colors w-max text-[#C2002F] hover:text-[#0B1320]"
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

      {/* 4. SPECIALIST PICK & FAST-MOVING MAINTENANCE ESSENTIALS */}
      <DealAndFeaturedSection dealProduct={dealProduct} featuredProducts={bestSellers} />

      {/* 5. MAINTENANCE GUIDES & DIY TUTORIALS */}
      {blogArticles.length > 0 && (
        <section className="container mx-auto px-4 sm:px-6 lg:px-8 py-12 font-sans">
          <div className="flex items-center justify-between mb-6">
            <div>
              <span className="text-xs font-bold uppercase text-[#C2002F] tracking-[0.18em]">
                Logivis Technical Team
              </span>
              <h2 className="font-heading text-xl md:text-2xl font-bold text-[#0B1320] tracking-tight mt-0.5">
                Maintenance Guides &amp; DIY Tutorials
              </h2>
            </div>
            <Link
              href="/posts"
              className="text-xs font-bold uppercase tracking-wider text-[#C2002F] hover:text-[#0B1320] transition-colors"
            >
              All Guides →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {blogArticles.slice(0, 3).map((art) => (
              <article
                key={art.id}
                className="bg-white/90 backdrop-blur-md border border-[#DCE3EC] rounded-2xl overflow-hidden shadow-glass hover:shadow-glass-hover hover:border-[#FF003E]/55 transition-all"
              >
                <Link href={`/posts/${art.slug}`} className="block group">
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#E8EEF5]">
                    {art.image ? (
                      <img
                        loading="lazy"
                        src={art.image}
                        alt={art.title}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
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
                    <h3 className="font-heading text-base font-bold text-[#0B1320] group-hover:text-[#C2002F] transition-colors leading-snug line-clamp-2">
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

      {/* 6. GENUINE RESTOCK & SERVICE INTERVAL ALERTS */}
      <section className="w-full surface-metallic border-t border-[#DCE3EC] py-12 md:py-14 mt-6 mb-0">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="glass-panel rounded-3xl p-6 sm:p-8 lg:p-10 flex flex-col lg:flex-row items-center justify-between gap-8">
            <div className="text-center lg:text-left">
              <span className="text-[11px] font-bold uppercase tracking-widest text-[#C2002F]">
                Logivis Service Alerts
              </span>
              <h2 className="font-heading text-2xl md:text-3xl font-bold text-[#0B1320] mt-1 leading-tight">
                Get Genuine Restock &amp; Service Interval Alerts
              </h2>
              <p className="text-[#475569] text-xs sm:text-sm mt-1.5 font-medium">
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
                className="bg-white border border-[#DCE3EC] text-[#0B1320] w-full px-4 py-3 rounded-xl text-sm font-medium focus:outline-none placeholder-[#64748B] focus:border-[#ff003eeb] focus:ring-2 focus:ring-[#FF003E]/20"
              />
              <button
                type="submit"
                className="w-full sm:w-auto bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] text-white font-heading font-bold uppercase text-xs tracking-wider px-7 py-3 rounded-xl transition-colors shadow-xs flex-shrink-0"
              >
                {subscribed ? 'Subscribed ✓' : 'Subscribe'}
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
