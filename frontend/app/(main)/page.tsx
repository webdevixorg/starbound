'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Splide as SplideOriginal, SplideSlide as SplideSlideOriginal } from '@splidejs/react-splide';

const Splide = SplideOriginal;
const SplideSlide = SplideSlideOriginal;
import '@splidejs/react-splide/css';
import ProductCardGrid from '@/components/PageComponents/ProdutctCardGrid';
import { fetchBrands } from '@/services/apiEntities';
import { reviewService } from '@/services/reviewService';
import { fetchLatestPosts, fetchCategories } from '@/services/api';
import { getPublicImageUrl } from '@/helpers/media';
import { Product } from '@/types/types';
import { fetchProductById, fetchProductsForSections } from '@/services/apiProducts';
import { fetchBanners, Banner } from '@/services/apiBanners';
import { buildHomepageView, getHomepageCustomization } from '@/helpers/homepageCustomization';
import { NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL } from '@/utils/env';
import { fetchSiteSettings } from '@/services/apiSiteSettings';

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
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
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
        try {
          const apiSettings = await fetchSiteSettings();
          if (apiSettings && apiSettings.front_page_config && Object.keys(apiSettings.front_page_config).length > 0) {
            customization = apiSettings.front_page_config as any;
          }
        } catch (err) {
          console.error("Failed to load front page config from API, using local storage fallback", err);
        }

        setHomepageView(buildHomepageView(customization));

        const [trendingRes, bestRes, newRes] = await Promise.all([
          fetchProductsForSections('popular', 8).catch(() => null),
          fetchProductsForSections('featured', 8).catch(() => null),
          fetchProductsForSections('latest', 8).catch(() => null),
        ]);

        setTrendingProducts(trendingRes?.results?.length ? trendingRes.results : []);
        setBestSellers(bestRes?.results?.length ? bestRes.results : []);
        setNewArrivals(newRes?.results?.length ? newRes.results : []);

        let selectedDealProduct: Product | null = null;
        if (customization.dealProductId) {
          try {
            selectedDealProduct = await fetchProductById(customization.dealProductId);
          } catch (error) {
            console.error('Failed to load customized deal product:', error);
          }
        }

        if (!selectedDealProduct && trendingRes?.results?.length) {
          selectedDealProduct = trendingRes.results[0];
        }

        setDealProduct(selectedDealProduct);

        const [fetchedBrands, fetchedReviews, postsRes, catsRes, fetchedBanners] = await Promise.all([
          fetchBrands().catch(() => []),
          reviewService.fetchTestimonials().catch(() => []),
          fetchLatestPosts(1, 3, 17).catch(() => null),
          fetchCategories(1, 100, 19).catch(() => null),
          fetchBanners().catch(() => []),
        ]);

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
              } catch(e) {}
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
              slug: c.slug,
              summary: getCategorySummary(c),
              image: imageUrl || 'https://via.placeholder.com/150'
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
    <div className="w-full bg-[#f8f9fa] text-gray-900 pb-0 font-sans">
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
          {/* Main Splide Slider (Left, 9 Columns) */}
          <div className="col-span-12 lg:col-span-8 xl:col-span-9 rounded-[5px] overflow-hidden shadow-md">
            {loading ? (
              <div className="w-full aspect-[4/3] sm:aspect-video lg:aspect-auto lg:h-full bg-gray-200 animate-pulse rounded-[5px]" />
            ) : (
              <Splide
              options={{
                type: 'fade',
                rewind: true,
                autoplay: true,
                interval: 5000,
                arrows: true,
                pagination: true,
                speed: 800,
                height: '100%',
                breakpoints: {
                  640: {
                    height: '100%',
                    arrows: false,
                  },
                  768: {
                    height: '100%',
                    arrows: false, // Hide arrows on mobile for better touch experience
                  },
                  1024: {
                    height: '100%',
                  }
                },
                classes: {
                  pagination: 'splide__pagination !bottom-4 md:!bottom-6 z-20 gap-2',
                  page: 'splide__pagination__page !w-2 !h-2 md:!w-2.5 md:!h-2.5 !bg-white/40 !rounded-full transition-all duration-300 [&.is-active]:!bg-[#e05c0b] [&.is-active]:!w-6 md:[&.is-active]:!w-8 [&.is-active]:!rounded-full',
                  arrow: 'splide__arrow !bg-black/10 hover:!bg-[#e05c0b] !text-white !w-10 !h-10 !opacity-80 hover:!opacity-100 transition-all hidden md:flex',
                },
              }}
            >
              {homepageView.heroSlides.map((slide) => (
                <SplideSlide key={slide.title || slide.badge || slide.link} className="h-full">
                  <div className="relative w-full h-full aspect-[4/3] sm:aspect-video lg:aspect-auto min-h-[160px]">
                    <img
                      src={slide.image || '/images/placeholder.jpg'}
                      alt={slide.title || 'Featured slide'}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-black/70 md:from-black/40 via-black/30 md:via-black/10 to-transparent flex items-center pl-6 sm:pl-10 md:pl-16">
                      <div className="max-w-[280px] sm:max-w-sm md:max-w-md text-white">
                        <span className={`font-black uppercase text-[10px] md:text-xs tracking-widest px-2.5 py-1 md:px-3 rounded-[5px] ${slide.invertBadge ? 'text-white bg-[#e05c0b]' : 'text-[#e05c0b] bg-white/95'}`}>
                          {slide.badge}
                        </span>
                        <h1 className="text-2xl sm:text-3xl md:text-5xl font-black uppercase mt-2 md:mt-3 leading-[1.1] md:leading-tight tracking-tight text-white whitespace-pre-line">
                          {slide.title}
                        </h1>
                        <p className="text-gray-100 text-xs sm:text-sm mt-2 md:mt-3 font-medium line-clamp-2 md:line-clamp-none">
                          {slide.description}
                        </p>
                        <div className="mt-5 md:mt-6">
                          <Link
                            href={slide.link || '/shop'}
                            className="inline-block bg-[#e05c0b] hover:bg-orange-700 text-white font-extrabold uppercase text-[11px] md:text-xs tracking-wider px-6 py-2.5 md:px-8 md:py-3.5 rounded-[5px] transition-all shadow-lg hover:shadow-orange-600/30"
                          >
                            {slide.ctaText}
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                </SplideSlide>
              ))}
            </Splide>
            )}
          </div>

          {/* Right Banner promos (3 Columns on large screens) */}
          <div className="col-span-12 lg:col-span-4 xl:col-span-3 flex flex-col gap-6 w-[90%] sm:w-4/5 lg:w-full mx-auto">
            {loading ? (
              <>
                <div className="flex-1 w-full rounded-[5px] bg-gray-200 animate-pulse min-h-[120px]" />
                <div className="flex-1 w-full rounded-[5px] bg-gray-200 animate-pulse min-h-[120px]" />
              </>
            ) : (
              ['home_right_top', 'home_right_bottom'].map((pos, idx) => {
              const customBanner = homepageView.rightBanners?.[idx];
              const backendBanner = banners.find(b => b.position === pos);
              
              // Only render if we have either a custom banner with a title or a backend banner
              if (!(customBanner?.title || customBanner?.image) && !backendBanner) return null;
              
              const title = customBanner?.title || backendBanner?.title;
              const subtitle = customBanner?.subtitle || backendBanner?.subtitle;
              const link = customBanner?.link || backendBanner?.link || '#';
              
              let imgUrl = customBanner?.image;
              if (!imgUrl && backendBanner) {
                const rawImgUrl = backendBanner.images && backendBanner.images.length > 0 ? backendBanner.images[0].image_path : '';
                imgUrl = rawImgUrl ? getPublicImageUrl('banners', backendBanner.id, rawImgUrl) : '';
              }
              
              return (
                <div key={pos} className="relative flex-1 group rounded-[5px] overflow-hidden min-h-[120px] shadow-sm">
                  {imgUrl && (
                    <img
                      src={imgUrl}
                      alt={title || ''}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 p-6 flex flex-col justify-center bg-black/5">
                    {subtitle && <span className="text-xs font-black uppercase text-[#e05c0b]">{subtitle}</span>}
                    {title && <h3 className="text-lg font-black text-gray-900 uppercase mt-1 leading-tight" dangerouslySetInnerHTML={{ __html: title }} />}
                    <Link href={link} className="text-xs font-extrabold text-gray-900 underline uppercase mt-3 hover:text-[#e05c0b] transition-colors">
                      Shop Now
                    </Link>
                  </div>
                </div>
              );
            })
            )}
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
                  <img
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
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/shop?category=${cat.slug}`}
                className="bg-white border border-gray-100 rounded-3xl p-3 sm:p-5 text-center shadow-sm hover:shadow-md transition-all duration-300 group flex flex-col items-center"
              >
                <div className="w-16 h-16 sm:w-24 sm:h-24 rounded-full overflow-hidden mb-3 sm:mb-4 border-2 border-transparent group-hover:border-[#e05c0b] transition-all bg-gray-50 flex items-center justify-center p-1">
                  {cat.image ? (
                    <img
                      src={cat.image}
                      alt={cat.name}
                      className="w-full h-full object-cover rounded-full transition-transform duration-500 group-hover:scale-110"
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
        <div className="flex flex-col sm:flex-row items-center justify-between pb-4 border-b border-gray-200 mb-8 gap-4">
          <div className="flex items-center gap-1.5">
            <h2 className="text-xl md:text-2xl font-black uppercase text-gray-900 tracking-tight">Trending Products</h2>
          </div>
          <div className="flex overflow-x-auto no-scrollbar w-full sm:w-auto pb-2 sm:pb-0 gap-2 md:gap-4">
            <button
              onClick={() => setActiveTab('trending')}
              className={`whitespace-nowrap px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all border ${
                activeTab === 'trending'
                  ? 'bg-[#e05c0b] border-[#e05c0b] text-white shadow-md'
                  : 'bg-white border-gray-200 text-gray-600 hover:border-[#e05c0b] hover:text-[#e05c0b]'
              }`}
            >
              Trending Products
            </button>
            <button
              onClick={() => setActiveTab('bestsellers')}
              className={`whitespace-nowrap px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all border ${
                activeTab === 'bestsellers'
                  ? 'bg-[#e05c0b] border-[#e05c0b] text-white shadow-md'
                  : 'bg-white border-gray-200 text-gray-600 hover:border-[#e05c0b] hover:text-[#e05c0b]'
              }`}
            >
              Best Sellers
            </button>
            <button
              onClick={() => setActiveTab('newarrivals')}
              className={`whitespace-nowrap px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all border ${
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
        {loading ? (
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
                return (
                  <div key={index} className="relative group rounded-3xl overflow-hidden min-h-[220px] shadow-sm">
                    {banner.image && (
                      <img
                        src={banner.image}
                        alt={banner.title || 'Promo Banner'}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    )}
                    <div className="absolute inset-0 p-8 flex flex-col justify-center bg-black/10 text-white">
                      {banner.subtitle && <span className="text-xs font-black uppercase text-[#e05c0b] bg-white px-2 py-0.5 rounded w-max">{banner.subtitle}</span>}
                      {banner.title && <h3 className="text-xl font-black uppercase mt-2 leading-tight" dangerouslySetInnerHTML={{ __html: banner.title }} />}
                      {banner.link && (
                        <Link href={banner.link} className="text-xs font-extrabold underline uppercase mt-4 hover:text-[#e05c0b] transition-colors w-max">
                          Shop Collection
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              ['home_triple_1', 'home_triple_2', 'home_triple_3'].map((pos) => {
                const banner = banners.find(b => b.position === pos);
                if (!banner) return null;
                
                const rawImgUrl = banner.images && banner.images.length > 0 ? banner.images[0].image_path : '';
                const imgUrl = rawImgUrl ? getPublicImageUrl('banners', banner.id, rawImgUrl) : '';
                
                return (
                  <div key={pos} className="relative group rounded-3xl overflow-hidden min-h-[220px] shadow-sm">
                    {imgUrl && (
                      <img
                        src={imgUrl}
                        alt={banner.title}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    )}
                    <div className="absolute inset-0 p-8 flex flex-col justify-center bg-black/10 text-white">
                      {banner.subtitle && <span className="text-xs font-black uppercase text-[#e05c0b] bg-white px-2 py-0.5 rounded w-max">{banner.subtitle}</span>}
                      {banner.title && <h3 className="text-xl font-black uppercase mt-2 leading-tight" dangerouslySetInnerHTML={{ __html: banner.title }} />}
                      <Link href={banner.link || '#'} className="text-xs font-extrabold underline uppercase mt-4 hover:text-[#e05c0b] transition-colors w-max">
                        Shop Collection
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
                <div className="bg-gray-100 rounded-3xl h-full min-h-[400px] flex items-center justify-center">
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
                <div className="relative group rounded-3xl overflow-hidden h-full min-h-[400px] shadow-sm">
                  {imgUrl && (
                    <img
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
              {bestSellers.slice(0, 3).map((product, idx) => (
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
                <h3 className="text-sm font-black uppercase text-gray-900">Worldwide Shipping</h3>
                <p className="text-xs text-gray-500 mt-0.5">Free shipping on orders above $100</p>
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

      {/* 8. DEAL OF THE WEEK (COUNTDOWN BANNER) */}
      {dealProduct && (
      <section className="container mx-auto px-4 py-8 md:py-12">
        <div className="relative rounded-[2rem] md:rounded-[3rem] overflow-hidden bg-gray-900 border border-gray-800 shadow-2xl group flex flex-col-reverse lg:grid lg:grid-cols-2">
          {/* Ambient Background Glows */}
          <div className="absolute top-0 right-0 w-[20rem] md:w-[40rem] h-[20rem] md:h-[40rem] bg-[#e05c0b]/20 rounded-full blur-[60px] md:blur-[100px] pointer-events-none transform translate-x-1/3 -translate-y-1/3 group-hover:bg-[#e05c0b]/30 transition-colors duration-1000 ease-in-out" />
          <div className="absolute bottom-0 left-0 w-[15rem] md:w-[30rem] h-[15rem] md:h-[30rem] bg-blue-500/10 rounded-full blur-[60px] md:blur-[80px] pointer-events-none transform -translate-x-1/3 translate-y-1/3" />
          
          <div className="relative z-10 flex flex-col justify-center p-6 sm:p-8 md:p-12 lg:p-20">
            {/* Left Deal Text & Timer */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 md:px-4 md:py-2 rounded-full bg-white/5 border border-white/10 backdrop-blur-md w-max mb-4 md:mb-8 shadow-sm">
              <span className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-[#e05c0b] animate-pulse" />
              <span className="text-[9px] md:text-xs font-bold uppercase tracking-widest text-[#e05c0b]">Deal Of The Week</span>
            </div>
            
            <h2 className="text-2xl sm:text-3xl md:text-5xl lg:text-6xl font-extrabold text-white tracking-tight leading-[1.1]">
              {dealProduct.title}
            </h2>
            
            <p className="mt-3 md:mt-6 text-sm sm:text-base md:text-lg text-gray-400 font-medium leading-relaxed max-w-lg line-clamp-3 md:line-clamp-none">
              {dealProduct.short_description || (dealProduct.description ? dealProduct.description.substring(0, 120) + '...' : '')}
            </p>
            
            <div className="flex items-end gap-3 md:gap-4 mt-4 md:mt-8">
              <span className="text-3xl sm:text-4xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-[#e05c0b] to-orange-400">
                ${dealProduct.price ? Number(dealProduct.price).toFixed(2) : '0.00'}
              </span>
              {dealProduct.compare_price && (
                <span className="text-base sm:text-lg md:text-xl text-gray-500 line-through font-semibold mb-1 md:mb-1.5">
                  ${Number(dealProduct.compare_price).toFixed(2)}
                </span>
              )}
            </div>

            {/* Elegant Countdown */}
            <div className="flex justify-between sm:justify-start items-center gap-1 sm:gap-4 md:gap-8 mt-6 md:mt-12 w-full max-w-xs sm:max-w-none">
              <div className="flex flex-col items-center">
                <span className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tighter text-white">{String(timeLeft.days).padStart(2, '0')}</span>
                <span className="text-[8px] sm:text-[9px] md:text-[10px] font-semibold uppercase tracking-widest text-gray-500 mt-1 md:mt-2">Days</span>
              </div>
              <span className="text-lg sm:text-xl md:text-2xl font-light text-gray-700 pb-4 md:pb-6">:</span>
              <div className="flex flex-col items-center">
                <span className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tighter text-white">{String(timeLeft.hours).padStart(2, '0')}</span>
                <span className="text-[8px] sm:text-[9px] md:text-[10px] font-semibold uppercase tracking-widest text-gray-500 mt-1 md:mt-2">Hours</span>
              </div>
              <span className="text-lg sm:text-xl md:text-2xl font-light text-gray-700 pb-4 md:pb-6">:</span>
              <div className="flex flex-col items-center">
                <span className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tighter text-white">{String(timeLeft.minutes).padStart(2, '0')}</span>
                <span className="text-[8px] sm:text-[9px] md:text-[10px] font-semibold uppercase tracking-widest text-gray-500 mt-1 md:mt-2">Mins</span>
              </div>
              <span className="text-lg sm:text-xl md:text-2xl font-light text-gray-700 pb-4 md:pb-6">:</span>
              <div className="flex flex-col items-center">
                <span className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tighter text-[#e05c0b]">{String(timeLeft.seconds).padStart(2, '0')}</span>
                <span className="text-[8px] sm:text-[9px] md:text-[10px] font-semibold uppercase tracking-widest text-[#e05c0b] mt-1 md:mt-2">Secs</span>
              </div>
            </div>
            
            <div className="mt-8 md:mt-12 w-full sm:w-auto">
              <Link 
                href={`/products/${dealProduct.slug || dealProduct.id}`} 
                className="flex sm:inline-flex items-center justify-center w-full sm:w-auto px-6 sm:px-8 md:px-10 py-3.5 md:py-4 text-xs md:text-sm font-bold uppercase tracking-widest text-white bg-gradient-to-r from-[#e05c0b] to-orange-500 hover:from-orange-600 hover:to-orange-500 rounded-full transition-all duration-300 hover:shadow-[0_0_30px_rgba(224,92,11,0.4)] hover:-translate-y-1"
              >
                Claim Offer Now
              </Link>
            </div>
          </div>

          {/* Right Product Spotlight Image */}
          <div className="relative z-10 flex items-center justify-center p-8 sm:p-10 md:p-12 lg:p-20 min-h-[200px] sm:min-h-[250px] md:min-h-[400px] border-b border-white/5 lg:border-b-0 lg:border-l">
            {dealProduct.images && dealProduct.images.length > 0 && dealProduct.images[0].image_path && (
              <img
                src={dealProduct.images[0].image_path.startsWith('http') ? dealProduct.images[0].image_path : `${NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL}/products/${dealProduct.id}/${dealProduct.images[0].image_path}`}
                alt={dealProduct.title}
                className="relative z-10 max-h-[180px] sm:max-h-[220px] md:max-h-[350px] lg:max-h-[450px] object-contain drop-shadow-[0_20px_20px_rgba(0,0,0,0.5)] md:drop-shadow-[0_30px_30px_rgba(0,0,0,0.6)] transform group-hover:scale-110 group-hover:-translate-y-2 md:group-hover:-translate-y-4 transition-all duration-700 ease-out"
              />
            )}
          </div>
        </div>
      </section>
      )}


      {/* 10. LATEST BLOG POSTS */}
      <section className="container mx-auto px-4 py-10">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="text-left">
            <span className="text-xs font-extrabold uppercase text-[#e05c0b] tracking-[0.2em]">Our Blog</span>
            <h2 className="text-2xl md:text-3xl font-black uppercase text-gray-900 mt-1">Latest Blog Posts</h2>
            <div className="w-12 h-1 bg-[#e05c0b] mt-2.5 rounded-full"></div>
          </div>
          <Link
            href="/posts"
            className="inline-flex items-center justify-center gap-2 self-start sm:self-auto rounded-xl bg-gradient-to-r from-blue-600 to-indigo-700 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wide text-white transition-all duration-200 hover:from-blue-700 hover:to-indigo-800"
          >
            All Posts
            <svg
              className="h-4 w-4"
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

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {blogArticles.map((art) => (
            <article
              key={art.id}
              className="bg-white rounded-3xl overflow-hidden shadow-sm border border-gray-100 hover:shadow-lg transition-all duration-300 group"
            >
              <Link href={`/posts/${art.slug}`} className="block">
                <div className="relative aspect-video w-full overflow-hidden bg-gray-100">
                  {art.image ? (
                    <img
                      src={art.image}
                      alt={art.title}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-100 to-gray-200">
                      <svg className="w-12 h-12 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                  )}
                  <div className="absolute top-4 left-4 bg-[#e05c0b] text-white text-[9px] font-black uppercase px-2 py-0.5 rounded shadow-sm">
                    {art.date}
                  </div>
                </div>
              </Link>
              <div className="p-6">
                <h3 className="text-sm font-black uppercase text-gray-900 leading-snug line-clamp-2 group-hover:text-[#e05c0b] transition-colors">
                  <Link href={`/posts/${art.slug}`}>
                    {art.title}
                  </Link>
                </h3>
                <time className="mt-2 block text-[10px] font-bold uppercase tracking-wide text-gray-400">
                  {art.date || 'Recently Published'}
                </time>
                <p className="text-gray-500 text-xs mt-2.5 line-clamp-3 leading-relaxed">
                  {art.desc}
                </p>
                <div className="mt-4 pt-4 border-t border-gray-100 flex justify-between items-center">
                  <Link
                    href={`/posts/${art.slug}`}
                    className="text-[10px] font-extrabold text-[#e05c0b] uppercase hover:underline flex items-center gap-1"
                  >
                    Read More
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </Link>
                </div>
              </div>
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
              Join Our Newsletter For $10 Off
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





