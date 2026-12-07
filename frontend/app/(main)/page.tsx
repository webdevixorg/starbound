'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Splide as SplideOriginal, SplideSlide as SplideSlideOriginal } from '@splidejs/react-splide';

const Splide = SplideOriginal;
const SplideSlide = SplideSlideOriginal;
import '@splidejs/react-splide/css';
import ProductCardGrid from '@/components/PageComponents/ProductCardGrid';
import DealAndFeaturedSection from '@/components/PageComponents/DealAndFeaturedSection';
import VehiclePartsFinder from '@/components/PageComponents/VehiclePartsFinder';
import { fetchBrands } from '@/services/apiEntities';
import { reviewService } from '@/services/reviewService';
import { fetchLatestPosts, fetchCategories } from '@/services/api';
import { getPublicImageUrl } from '@/helpers/media';
import { Product } from '@/types/types';
import { fetchProducts, fetchProductsForSections } from '@/services/apiProducts';
import { fetchBanners, Banner } from '@/services/apiBanners';
import { buildHomepageView, getHomepageCustomization } from '@/helpers/homepageCustomization';
import { NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL } from '@/utils/env';
import { fetchSiteSettings } from '@/services/apiSiteSettings';
import { useSelectedVehicle } from '@/context/VehicleContext';

// Types for structural items
interface BrandLogo {
  id: number;
  name: string;
  image: string;
}

interface Testimonial {
  id: number;
  name: string;
  role: string;
  text: string;
  avatar: string;
  rating: number;
}

interface BlogArticle {
  id: number;
  slug: string;
  title: string;
  date: string;
  desc: string;
  image: string;
}

interface HomepageCategory {
  id: number;
  name: string;
  slug: string;
  summary: string;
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
    // Markdown links: [label](url) -> label
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    // Markdown headings/lists/quotes/code fences
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/`{1,3}([^`]+)`{1,3}/g, '$1');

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

const getCategorySummary = (category: any): string => {
  if (typeof category?.description === 'string') {
    const description = category.description.trim();
    if (description) {
      const shortDescription = description.replace(/\s+/g, ' ');
      if (shortDescription.length <= 32) {
        return shortDescription;
      }
    }
  }

  const childCount = Array.isArray(category?.children) ? category.children.length : 0;
  if (childCount > 0) {
    return `${childCount} subcategories`;
  }

  return 'Explore now';
};

export default function HomePage() {
  // Products states
  const [trendingProducts, setTrendingProducts] = useState<Product[]>([]);
  const [bestSellers, setBestSellers] = useState<Product[]>([]);
  const [newArrivals, setNewArrivals] = useState<Product[]>([]);
  
  // Brand, Testimonials, and Blogs states
  const [brandLogos, setBrandLogos] = useState<BrandLogo[]>([]);
  const [_testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [blogArticles, setBlogArticles] = useState<BlogArticle[]>([]);
  const [categories, setCategories] = useState<HomepageCategory[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);

  // Loading states
  const [activeTab, setActiveTab] = useState<'trending' | 'bestsellers' | 'newarrivals'>('trending');
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  // Countdown timer state
  const [timeLeft, setTimeLeft] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });
  const [dealProduct, setDealProduct] = useState<Product | null>(null);
  const [homepageView, setHomepageView] = useState(() => buildHomepageView());
  const { selectedVehicle } = useSelectedVehicle();
  const [productsLoading, setProductsLoading] = useState(true);

  // Calculate target date (7 days from load)
  useEffect(() => {
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + 7);

    const interval = setInterval(() => {
      const now = new Date().getTime();
      const difference = targetDate.getTime() - now;

      if (difference <= 0) {
        clearInterval(interval);
      } else {
        const days = Math.floor(difference / (1000 * 60 * 60 * 24));
        const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((difference % (1000 * 60)) / 1000);

        setTimeLeft({ days, hours, minutes, seconds });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // Load products, brands, testimonials, and blog posts
  useEffect(() => {
    const loadAllData = async () => {
      try {
        setLoading(true);
        setDataError(null);

        let customization = getHomepageCustomization();

        const [apiSettings, fetchedBrands, fetchedReviews, postsRes, catsRes, fetchedBanners] = await Promise.all([
          fetchSiteSettings().catch((err) => {
            console.error("Failed to load front page config from API, using local storage fallback", err);
            return null;
          }),
          fetchBrands({ has_image: true, no_page: true }).catch(() => []),
          reviewService.fetchTestimonials().catch(() => []),
          fetchLatestPosts(1, 3, 17).catch(() => null),
          fetchCategories(1, 100, 19).catch(() => null),
          fetchBanners().catch(() => []),
        ]);

        if (apiSettings && apiSettings.front_page_config && Object.keys(apiSettings.front_page_config).length > 0) {
          customization = apiSettings.front_page_config as any;
        }

        setHomepageView(buildHomepageView(customization));

        if (fetchedBrands && fetchedBrands.length > 0) {
          const mappedBrands = fetchedBrands.map((b) => {
            return {
              id: b.id,
              name: b.name,
              image: b.image_url ? getPublicImageUrl('brands', b.id, b.image_url) : ''
            };
          });
          setBrandLogos(mappedBrands);
        } else {
          setBrandLogos([]);
        }

        if (fetchedReviews && fetchedReviews.length > 0) {
          const mappedTestimonials = fetchedReviews.map((r) => {
            const name = r.Name || 'Client';
            const role = r.Role || 'Verified Buyer';
            const avatarPath = r.ProfileImage;
            const userId = typeof r.user === 'object' && r.user !== null ? r.user.id : (r.user || r.id);
            const avatar = avatarPath ? getPublicImageUrl('users', userId as number, avatarPath) : '';
            
            return {
              id: r.id,
              name: name,
              role: role,
              text: r.comment,
              avatar: avatar,
              rating: r.rating
            };
          });
          setTestimonials(mappedTestimonials);
        } else {
          setTestimonials([]);
        }

        if (postsRes && postsRes.results && postsRes.results.length > 0) {
          const latestPosts = [...postsRes.results].sort((a, b) => {
            const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
            const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
            return bTime - aTime;
          });

          const mappedArticles = latestPosts.map((post) => {
            const postImg = post.images && post.images.length > 0 ? post.images[0].image_path : '';
            const imageUrl = postImg ? getPublicImageUrl('posts', post.id, postImg) : '';
            
            let formattedDate = '';
            if (post.created_at) {
              try {
                const dateObj = new Date(post.created_at);
                formattedDate = dateObj.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
              } catch(_e) {}
            }

            return {
              id: post.id,
              slug: post.slug,
              title: normalizeBlogText(post.title || '', 120),
              date: formattedDate,
              desc: normalizeBlogText(post.description || '', 180),
              image: imageUrl
            };
          });
          setBlogArticles(mappedArticles);
        } else {
          setBlogArticles([]);
        }

        const catsData = catsRes?.results || (Array.isArray(catsRes) ? catsRes : []);
        if (catsData.length > 0) {
          const baseUrl = NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL || 'https://aoietcpdxtssvenorbqi.supabase.co/storage/v1/object/public/starbound-media';
          const mappedCats = catsData.map((c: any) => {
            const catImg = c.images && c.images.length > 0 ? c.images[0].image_path : '';
            let imageUrl = catImg;
            if (catImg && !catImg.startsWith('http')) {
              imageUrl = `${baseUrl}/categories/${catImg}`;
            }
            return {
              id: c.id,
              name: c.name,
              slug: (c.slug || '').trim(),
              summary: getCategorySummary(c),
              image: imageUrl || ''
            };
          });
          setCategories(mappedCats);
        } else {
          setCategories([]);
        }

        setBanners(fetchedBanners);
      } catch (error) {
        console.error('Error loading homepage data:', error);
        setDataError('Some homepage content could not be loaded right now. Please refresh the page.');
        setBrandLogos([]);
        setTestimonials([]);
        setBlogArticles([]);
        setCategories([]);
        setBanners([]);
        setTrendingProducts([]);
        setBestSellers([]);
        setNewArrivals([]);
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

        // Deduplicate products across Trending, Best Sellers, and New Arrivals
        // so each homepage tab displays unique products (5 per tab) whenever possible.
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

          // Graceful fallback only if the entire filtered catalog has fewer unique items than limit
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

        // 1. New Arrivals: newest products first
        const uniqueNewArrivals = pickUnique(rawNew, rawFallback, usedIds, 5);
        uniqueNewArrivals.forEach((p) => usedIds.add(p.id));

        // 2. Trending Products: popular products not already in New Arrivals
        const uniqueTrending = pickUnique(rawTrending, rawFallback, usedIds, 5);
        uniqueTrending.forEach((p) => usedIds.add(p.id));

        // 3. Best Sellers: featured / high-value products not in New Arrivals or Trending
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

  // Categories are now fetched from API via state

  // Active products selection based on tab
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

  return (
    <div className="w-full bg-white text-gray-900 pb-0 font-sans">
      {dataError && !loading && (
        <section className="container mx-auto px-4 pt-6">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
            {dataError}
          </div>
        </section>
      )}
      
      {/* 1. HERO SLIDER & SIDEBAR BANNER SECTION */}
      <section className="max-w-[1700px] w-full lg:w-[98%] mx-auto px-2 sm:px-4 py-8 relative z-0">
        <div className="grid grid-cols-12 gap-6">
          {/* Left: Vehicle Parts Search Section (1/3 Width - 4 Columns) */}
          <div className="col-span-12 lg:col-span-4 flex flex-col justify-center">
            <VehiclePartsFinder />
          </div>

          {/* Right: Main Splide Slider (2/3 Width - 8 Columns) */}
          <div className="col-span-12 lg:col-span-8 rounded-2xl overflow-hidden shadow-sm hover:shadow-md border border-gray-200 flex flex-col justify-center relative transition-shadow duration-300 h-full group bg-gray-100">
            {loading ? (
              <div className="w-full h-full min-h-[360px] bg-gray-200 animate-pulse rounded-2xl" />
            ) : (
              <div className="h-full w-full [&_.splide\_\_track]:h-full [&_.splide\_\_list]:h-full">
                <Splide
                  options={{
                    type: 'fade',
                    rewind: true,
                    autoplay: true,
                    interval: 6000,
                    arrows: true,
                    pagination: true,
                    speed: 1000,
                    height: '100%',
                    breakpoints: {
                      640: {
                        height: '100%',
                        arrows: false,
                      },
                      768: {
                        height: '100%',
                        arrows: false,
                      },
                      1024: {
                        height: '100%',
                      }
                    },
                    classes: {
                      pagination: 'splide__pagination !bottom-4 md:!bottom-6 z-20 gap-2',
                      page: 'splide__pagination__page !w-2 !h-2 md:!w-2.5 md:!h-2.5 !bg-white/40 !rounded-full transition-all duration-300 [&.is-active]:!bg-[#e05c0b] [&.is-active]:!w-6 md:[&.is-active]:!w-8 [&.is-active]:!rounded-full',
                      arrow: 'splide__arrow !bg-black/20 hover:!bg-[#e05c0b] !text-white !w-10 !h-10 !opacity-0 group-hover:!opacity-100 transition-all duration-300 hidden md:flex backdrop-blur-sm',
                    },
                  }}
                >
                  {homepageView.heroSlides.map((slide) => (
                    <SplideSlide key={slide.title || slide.badge || slide.link}>
                      <div className="h-full hero-slide relative w-full min-h-[220px] sm:min-h-[300px] lg:min-h-[460px] group/slide overflow-hidden">
                        <img loading="lazy"
                          src={slide.image || '/images/placeholder.jpg'}
                          alt={slide.title || 'Featured slide'}
                          className="w-full h-full object-cover transition-transform duration-[10000ms] group-hover/slide:scale-105 absolute inset-0"
                        />
                        <div className="absolute inset-0 bg-gradient-to-r from-black/80 md:from-black/60 via-black/40 md:via-black/20 to-transparent flex items-center pl-6 sm:pl-10 md:pl-14">
                          <div className="max-w-[280px] sm:max-w-sm md:max-w-lg text-white">
                            <span className={`hero-anim hero-badge inline-block font-black uppercase text-[10px] md:text-[11px] tracking-[0.15em] px-3 py-1 md:px-4 md:py-1.5 rounded-lg mb-3 shadow-lg backdrop-blur-md opacity-0 translate-y-4 transition-all duration-700 ease-out ${slide.invertBadge ? 'text-white bg-[#e05c0b]/90 border border-[#e05c0b]/50' : 'text-[#e05c0b] bg-white/95 border border-white/50'}`}>
                              {slide.badge}
                            </span>
                            <h1 className="hero-anim hero-title text-2xl sm:text-3xl md:text-5xl font-black uppercase mt-1 leading-[1.1] md:leading-[1.15] tracking-tight text-white whitespace-pre-line drop-shadow-lg opacity-0 translate-y-6 transition-all duration-700 ease-out">
                              {slide.title}
                            </h1>
                            <p className="hero-anim hero-desc text-gray-100/90 text-xs sm:text-sm md:text-base mt-3 md:mt-4 font-medium line-clamp-2 md:line-clamp-none max-w-[85%] drop-shadow-md opacity-0 translate-y-4 transition-all duration-700 ease-out">
                              {slide.description}
                            </p>
                            <div className="hero-anim hero-btn mt-5 md:mt-8 flex items-center gap-4 opacity-0 translate-y-4 transition-all duration-700 ease-out">
                              <Link
                                href={slide.link || '/shop'}
                                className="inline-flex items-center justify-center bg-[#e05c0b] hover:bg-orange-700 text-white font-black uppercase text-[11px] md:text-xs tracking-wider px-6 py-2.5 md:px-8 md:py-3.5 rounded-xl transition-all shadow-lg hover:shadow-orange-600/40 active:scale-[0.98] group/btn"
                              >
                                <span>{slide.ctaText}</span>
                                <svg className="w-4 h-4 ml-2 transition-transform group-hover/btn:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                                </svg>
                              </Link>
                            </div>
                          </div>
                        </div>
                      </div>
                    </SplideSlide>
                  ))}
                </Splide>
              </div>
            )}

            {/* Custom Styles for Splide Active Transitions */}
            <style jsx global>{`
              .splide__slide.is-active .hero-badge {
                opacity: 1 !important;
                transform: translateY(0) !important;
                transition-delay: 100ms;
              }
              .splide__slide.is-active .hero-title {
                opacity: 1 !important;
                transform: translateY(0) !important;
                transition-delay: 250ms;
              }
              .splide__slide.is-active .hero-desc {
                opacity: 1 !important;
                transform: translateY(0) !important;
                transition-delay: 400ms;
              }
              .splide__slide.is-active .hero-btn {
                opacity: 1 !important;
                transform: translateY(0) !important;
                transition-delay: 550ms;
              }
            `}</style>
          </div>
        </div>
      </section>

      {/* 2. BRANDS MANUFACTURERS MARQUEE */}
      <section className="bg-white border-y border-gray-100 py-6 my-4 overflow-hidden">
        <div className="container mx-auto px-4">
          <div className="flex items-center space-x-12 animate-marquee whitespace-nowrap">
            {/* Render double set of logos for infinite marquee scroll loop */}
            {[...brandLogos, ...brandLogos].map((brand, idx) => (
              brand.image ? (
                <div key={idx} className="inline-block w-40 flex-shrink-0 grayscale hover:grayscale-0 transition-all duration-300">
                  <img loading="lazy"
                    src={brand.image}
                    alt={brand.name}
                    className="mx-auto h-12 object-contain"
                  />
                </div>
              ) : null
            ))}
          </div>
        </div>
        <style jsx global>{`
          @keyframes marquee {
            0% { transform: translateX(0%); }
            100% { transform: translateX(-50%); }
          }
          .animate-marquee {
            display: flex;
            width: max-content;
            animation: marquee 25s linear infinite;
          }
          .animate-marquee:hover {
            animation-play-state: paused;
          }
        `}</style>
      </section>

      {/* 3. CATEGORIES NAVIGATION */}
      <section className="container mx-auto px-4 py-10">
        <div className="text-center mb-8">
          <span className="text-xs font-extrabold uppercase text-[#e05c0b] tracking-[0.2em]">Quick Find</span>
          <h2 className="text-2xl md:text-3xl font-black uppercase text-gray-900 mt-1">Shop By Categories</h2>
          <div className="w-12 h-1 bg-[#e05c0b] mx-auto mt-2.5 rounded-full"></div>
        </div>
        {categories.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-6">
            {categories.slice(0, 6).map((cat) => (
              <Link
                key={cat.id}
                href={`/shop?category=${cat.slug}`}
                className="bg-white border border-gray-100 rounded-[5px] p-3 sm:p-5 text-center shadow-sm hover:shadow-md transition-all duration-300 group flex flex-col items-center"
              >
                <div className="w-16 h-16 sm:w-24 sm:h-24 rounded-full overflow-hidden mb-3 sm:mb-4 border-2 border-gray-100 group-hover:border-[#e05c0b] transition-all bg-white flex items-center justify-center p-1.5">
                  {cat.image ? (
                    <img loading="lazy"
                      src={cat.image}
                      alt={cat.name}
                      className="w-full h-full object-contain rounded-full transition-transform duration-500 group-hover:scale-110"
                    />
                  ) : (
                    <svg className="w-10 h-10 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M4 10h16M4 14h8" />
                    </svg>
                  )}
                </div>
                <h3 className="text-xs font-black uppercase text-gray-900 group-hover:text-[#e05c0b] transition-colors leading-tight">
                  {cat.name}
                </h3>
                <span className="text-[10px] text-gray-400 mt-1.5 font-bold">{cat.summary}</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-gray-200 bg-white/70 p-8 text-center">
            <p className="text-sm font-medium text-gray-600">Categories are being updated.</p>
            <Link href="/shop" className="mt-3 inline-block text-sm font-bold text-[#e05c0b] hover:underline">
              Browse all products
            </Link>
          </div>
        )}
      </section>

      {/* 4. TABBED PRODUCT GRID (Trending, Best Sellers, New Arrivals) */}
      <section className="container mx-auto px-4 py-10">
        {/* Tab Headers */}
        <div className="flex flex-col sm:flex-row items-center justify-between pb-4 mb-4 md:mb-8 gap-4">
          <div className="flex items-center gap-1.5">
            <h2 className="text-xl md:text-2xl font-black uppercase text-gray-900 tracking-tight">
              {activeTab === 'bestsellers' ? 'Best Sellers' : activeTab === 'newarrivals' ? 'New Arrivals' : 'Trending Products'}
            </h2>
          </div>
          <div className="flex overflow-x-auto no-scrollbar w-full sm:w-auto pb-2 sm:pb-0 gap-2 md:gap-4">
            <button
              onClick={() => setActiveTab('trending')}
              className={`whitespace-nowrap px-4 sm:px-5 py-2 sm:py-2.5 rounded-[5px] text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all border ${
                activeTab === 'trending'
                  ? 'bg-[#e05c0b] border-[#e05c0b] text-white shadow-md'
                  : 'bg-white border-gray-200 text-gray-600 hover:border-[#e05c0b] hover:text-[#e05c0b]'
              }`}
            >
              Trending Products
            </button>
            <button
              onClick={() => setActiveTab('bestsellers')}
              className={`whitespace-nowrap px-4 sm:px-5 py-2 sm:py-2.5 rounded-[5px] text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all border ${
                activeTab === 'bestsellers'
                  ? 'bg-[#e05c0b] border-[#e05c0b] text-white shadow-md'
                  : 'bg-white border-gray-200 text-gray-600 hover:border-[#e05c0b] hover:text-[#e05c0b]'
              }`}
            >
              Best Sellers
            </button>
            <button
              onClick={() => setActiveTab('newarrivals')}
              className={`whitespace-nowrap px-4 sm:px-5 py-2 sm:py-2.5 rounded-[5px] text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all border ${
                activeTab === 'newarrivals'
                  ? 'bg-[#e05c0b] border-[#e05c0b] text-white shadow-md'
                  : 'bg-white border-gray-200 text-gray-600 hover:border-[#e05c0b] hover:text-[#e05c0b]'
              }`}
            >
              New Arrivals
            </button>
          </div>
        </div>

        {/* Product Cards Grid */}
        {productsLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-6">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="bg-white border border-gray-200 rounded-3xl h-96 animate-pulse" />
            ))}
          </div>
        ) : getActiveProducts().length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-6">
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
          <div className="rounded-3xl border border-dashed border-gray-200 bg-white p-10 text-center">
            <p className="text-base font-semibold text-gray-700">No products found for this section right now.</p>
            <Link href="/shop" className="mt-3 inline-block text-sm font-bold text-[#e05c0b] hover:underline">
              Continue to shop
            </Link>
          </div>
        )}
      </section>

      {/* 5. TRIPLE PROMO BANNERS */}
      {homepageView.showTriplePromoBanners && (
        <section className="container mx-auto px-4 py-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {homepageView.tripleBanners && homepageView.tripleBanners.some(b => b.title || b.image) ? (
              homepageView.tripleBanners.map((banner, index) => {
                if (!banner || (!banner.title && !banner.image)) return <div key={`empty-${index}`}></div>;
                const isLightText = banner.textColor === 'light' || (index === 1 && banner.textColor !== 'dark');
                const bgColor = banner.backgroundColor || (index === 1 ? '#e05c0b' : '#f4f4f4');
                return (
                  <div key={index} style={{ backgroundColor: bgColor }} className="relative group rounded-[5px] overflow-hidden aspect-[2/1] sm:aspect-[16/9] lg:aspect-[1.8/1] shadow-sm flex items-center">
                    <div className="absolute right-0 top-0 bottom-0 w-[55%] flex items-center justify-end z-0">
                      <img loading="lazy"
                        src={banner.image}
                        alt={banner.title ? banner.title.replace(/<[^>]*>?/gm, ' ') : 'Promo Banner'}
                        className="w-full h-full object-contain object-right transition-transform duration-700 group-hover:scale-110"
                      />
                    </div>
                    <div className="w-[60%] p-4 md:p-6 lg:p-8 z-10 flex flex-col justify-center h-full relative">
                      {banner.subtitle && (
                        <span className={`text-xs md:text-sm font-semibold mb-1 md:mb-2 ${isLightText ? 'text-white' : 'text-[#e05c0b]'}`}>
                          {banner.subtitle}
                        </span>
                      )}
                      {banner.title && (
                        <h3 className={`text-lg md:text-xl lg:text-2xl font-black uppercase leading-tight ${isLightText ? 'text-white' : 'text-gray-900'}`}>
                          {banner.title}
                        </h3>
                      )}
                      {(banner as any).description && (
                        <p className={`text-[11px] md:text-xs font-bold tracking-wide mt-1 ${isLightText ? 'text-white/90' : 'text-gray-800'}`}>
                          {(banner as any).description}
                        </p>
                      )}
                      {banner.link && (
                        <Link 
                          href={banner.link} 
                          className={`text-[10px] md:text-xs font-bold underline uppercase mt-3 md:mt-5 transition-colors w-max hover:opacity-80 ${isLightText ? 'text-white' : 'text-[#e05c0b]'}`}
                          style={{ textUnderlineOffset: '4px' }}
                        >
                          Shop Now
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              ['home_triple_1', 'home_triple_2', 'home_triple_3'].map((pos, index) => {
                const banner = banners.find(b => b.position === pos);
                if (!banner) return null;
                
                const rawImgUrl = banner.images && banner.images.length > 0 ? banner.images[0].image_path : '';
                const imgUrl = rawImgUrl ? getPublicImageUrl('banners', banner.id, rawImgUrl) : '';
                const isLightText = index === 1;
                const bgColor = index === 1 ? '#e05c0b' : '#f6f6f6';
                
                return (
                  <div key={pos} style={{ backgroundColor: bgColor }} className="relative group rounded-[5px] overflow-hidden aspect-[2/1] sm:aspect-[16/9] lg:aspect-[1.8/1] shadow-sm flex items-center">
                    {imgUrl && (
                      <div className="absolute right-0 top-0 bottom-0 w-[55%] flex items-center justify-end z-0">
                        <img loading="lazy"
                          src={imgUrl}
                          alt={banner.title ? banner.title.replace(/<[^>]*>?/gm, ' ') : 'Promo Banner'}
                          className="w-full h-full object-contain object-right transition-transform duration-700 group-hover:scale-110"
                        />
                      </div>
                    )}
                    <div className="w-[60%] p-4 md:p-6 lg:p-8 z-10 flex flex-col justify-center h-full relative">
                      {banner.subtitle && (
                        <span className={`text-xs md:text-sm font-semibold mb-1 md:mb-2 ${isLightText ? 'text-white' : 'text-[#e05c0b]'}`}>
                          {banner.subtitle}
                        </span>
                      )}
                      {banner.title && (
                        <h3 className={`text-lg md:text-xl lg:text-2xl font-black uppercase leading-tight ${isLightText ? 'text-white' : 'text-gray-900'}`}>
                          {banner.title}
                        </h3>
                      )}
                      {(banner as any).description && (
                        <p className={`text-[11px] md:text-xs font-bold tracking-wide mt-1 ${isLightText ? 'text-white/90' : 'text-gray-800'}`}>
                          {(banner as any).description}
                        </p>
                      )}
                      <Link 
                        href={banner.link || '#'} 
                        className={`text-[10px] md:text-xs font-bold underline uppercase mt-3 md:mt-5 transition-colors w-max hover:opacity-80 ${isLightText ? 'text-white' : 'text-[#e05c0b]'}`}
                        style={{ textUnderlineOffset: '4px' }}
                      >
                        Shop Now
                      </Link>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* 6. LATEST PRODUCTS SIDEBAR BLOCK */}
      <section className="container mx-auto px-4 py-10">
        {/* Title positioned above the left top of the entire section */}
        <div className="flex items-center gap-2 mb-6">
          <h2 className="text-xl md:text-2xl font-black uppercase text-gray-900 tracking-tight">Latest Products</h2>
        </div>

        <div className="grid grid-cols-12 gap-6">
          {/* Vertical Banner Sidebar (Left, 3 columns) */}
          <div className="col-span-12 lg:col-span-4 xl:col-span-3">
            {(() => {
              const customSidebarBanner = homepageView.sidebarBanner;
              const apiSidebarBanner = banners.find(b => b.position === 'home_sidebar');
              
              if (!customSidebarBanner && !apiSidebarBanner) return (
                <div className="bg-gray-100 rounded-[5px] h-full min-h-[400px] flex items-center justify-center">
                  <span className="text-gray-400 font-bold uppercase">Sidebar Banner</span>
                </div>
              );
              
              const title = customSidebarBanner?.title || apiSidebarBanner?.title || '';
              const subtitle = customSidebarBanner?.subtitle || apiSidebarBanner?.subtitle || '';
              const link = customSidebarBanner?.link || apiSidebarBanner?.link || '#';
              
              let imgUrl = '';
              if (customSidebarBanner?.image) {
                imgUrl = customSidebarBanner.image;
              } else if (apiSidebarBanner && apiSidebarBanner.images && apiSidebarBanner.images.length > 0) {
                imgUrl = getPublicImageUrl('banners', apiSidebarBanner.id, apiSidebarBanner.images[0].image_path);
              }
              
              return (
                <div className="relative group rounded-[5px] overflow-hidden h-full min-h-[400px] shadow-sm">
                  {imgUrl && (
                    <img loading="lazy"
                      src={imgUrl}
                      alt={title}
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 p-8 flex flex-col justify-end bg-gradient-to-t from-black/80 via-black/20 to-transparent text-white z-10">
                    {subtitle && <span className="text-xs font-black uppercase text-[#e05c0b] bg-white px-2 py-0.5 rounded w-max mb-2">{subtitle}</span>}
                    {title && <h3 className="text-2xl font-black uppercase leading-tight mb-4" dangerouslySetInnerHTML={{ __html: title }} />}
                    <Link href={link} className="inline-flex items-center justify-center w-full bg-[#e05c0b] text-white px-6 py-3 rounded-full text-sm font-black uppercase tracking-wider hover:bg-gray-900 transition-colors">
                      Shop Now
                    </Link>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Latest Products Grid (Right, 9 columns) - Limit to 1 row */}
          <div className="col-span-12 lg:col-span-8 xl:col-span-9 flex flex-col justify-center">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
              {newArrivals.slice(0, 3).map((product, idx) => (
                <ProductCardGrid
                  key={product.id}
                  product={product}
                  imageHeight="aspect-square"
                  index={idx}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 7. SERVICE FEATURE HIGHLIGHTS */}
      <section className="bg-white border-y border-gray-100 py-8 md:py-12 my-6">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-8">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-orange-50 rounded-2xl flex items-center justify-center text-[#e05c0b] flex-shrink-0">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                </svg>
              </div>
              <div>
                <h3 className="text-sm font-black uppercase text-gray-900">Islandwide Delivery</h3>
                <p className="text-xs text-gray-500 mt-0.5">Free delivery on orders above Rs. 5000</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-orange-50 rounded-2xl flex items-center justify-center text-[#e05c0b] flex-shrink-0">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <div>
                <h3 className="text-sm font-black uppercase text-gray-900">Money Back Guarantee</h3>
                <p className="text-xs text-gray-500 mt-0.5">100% money back returns policy</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-orange-50 rounded-2xl flex items-center justify-center text-[#e05c0b] flex-shrink-0">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
                </svg>
              </div>
              <div>
                <h3 className="text-sm font-black uppercase text-gray-900">Offers & Discounts</h3>
                <p className="text-xs text-gray-500 mt-0.5">Save up to 30% off every weekend</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-orange-50 rounded-2xl flex items-center justify-center text-[#e05c0b] flex-shrink-0">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              </div>
              <div>
                <h3 className="text-sm font-black uppercase text-gray-900">24/7 Support Services</h3>
                <p className="text-xs text-gray-500 mt-0.5">Dedicated live phone support lines</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. DEAL OF THE WEEK & FEATURED PRODUCTS */}
      <DealAndFeaturedSection dealProduct={dealProduct} featuredProducts={bestSellers} timeLeft={timeLeft} />


      {/* 10. FROM THE GALLERY (LATEST BLOG POSTS) */}
      <section className="container mx-auto px-4 py-12 font-sans">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-[20px] md:text-[22px] font-bold text-[#111] tracking-normal">From The Gallery</h2>
          <div className="flex gap-2">
            <button className="w-8 h-8 rounded-full border border-gray-100 flex items-center justify-center text-gray-300 bg-white">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M15 19l-7-7 7-7" /></svg>
            </button>
            <button className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-800 hover:bg-gray-50 transition-colors bg-white">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 5l7 7-7 7" /></svg>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {blogArticles.slice(0, 3).map((art) => (
            <article key={art.id} className="block">
              <Link href={`/posts/${art.slug}`}>
                <div className="relative aspect-[1.6] w-full overflow-hidden rounded-[5px] mb-3.5 bg-transparent">
                  {art.image ? (
                    <img loading="lazy"
                      src={art.image}
                      alt={art.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-transparent">
                      <svg className="w-6 h-6 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                  )}
                </div>
                <h3 className="text-[16px] font-bold text-gray-900 leading-snug">
                  {art.title}
                </h3>
              </Link>
            </article>
          ))}
        </div>
      </section>

      {/* 11. NEWSLETTER SIGNUP */}
      <section className="w-full bg-[#e05c0b] py-12 md:py-16 text-white mt-8 mb-0">
        <div className="container mx-auto px-4 flex flex-col lg:flex-row items-center justify-between gap-8">
          <div className="text-center lg:text-left">
            <span className="text-[10px] font-black uppercase tracking-widest text-orange-200">Exclusive Voucher</span>
            <h2 className="text-2xl md:text-3xl font-black uppercase text-white mt-1 leading-tight">
              Join Our Newsletter
            </h2>
            <p className="text-orange-100 text-xs mt-1.5 font-medium">
              Get our latest news and special sales delivered right to your inbox.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              alert('Thank you for subscribing!');
            }}
            className="w-full lg:max-w-md flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-4"
          >
            <input
              type="email"
              required
              placeholder="Your email address"
              className="bg-white/95 text-gray-900 w-full px-5 py-3 md:py-3.5 rounded-xl text-xs font-semibold focus:outline-none placeholder-gray-400 focus:ring-2 focus:ring-white/50"
            />
            <button
              type="submit"
              className="w-full sm:w-auto bg-[#111111] hover:bg-black text-white font-extrabold uppercase text-[10px] tracking-wider px-8 py-3 md:py-3.5 rounded-xl transition-colors shadow-lg flex-shrink-0"
            >
              Subscribe
            </button>
          </form>
        </div>
      </section>

    </div>
  );
}





