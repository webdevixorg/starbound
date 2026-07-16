'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Splide, SplideSlide } from '@splidejs/react-splide';
import '@splidejs/react-splide/css';
import ProductCardGrid from '@/components/PageComponents/ProdutctCardGrid';
import { mockProducts } from '@/helpers/mockProducts';
import { fetchProductsForSections } from '@/services/apiProducts';
import { Product } from '@/types/types';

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
  title: string;
  date: string;
  desc: string;
  image: string;
}

export default function HomePage() {
  // Products states
  const [trendingProducts, setTrendingProducts] = useState<Product[]>([]);
  const [bestSellers, setBestSellers] = useState<Product[]>([]);
  const [newArrivals, setNewArrivals] = useState<Product[]>([]);
  
  // Loading states
  const [activeTab, setActiveTab] = useState<'trending' | 'bestsellers' | 'newarrivals'>('trending');
  const [loading, setLoading] = useState(true);

  // Countdown timer state
  const [timeLeft, setTimeLeft] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });
  const dealProduct = mockProducts.find(p => p.id === 1011) as Product;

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

  // Load products (fallback to mock products)
  useEffect(() => {
    const loadAllProducts = async () => {
      try {
        setLoading(true);
        // Attempt to fetch from API, default to mocks if database is empty or fails
        const trendingRes = await fetchProductsForSections('trending', 8).catch(() => null);
        const bestRes = await fetchProductsForSections('featured', 8).catch(() => null);
        const newRes = await fetchProductsForSections('latest', 8).catch(() => null);

        setTrendingProducts(trendingRes?.results?.length ? trendingRes.results : mockProducts.slice(0, 8));
        setBestSellers(bestRes?.results?.length ? bestRes.results : mockProducts.slice(4, 12));
        setNewArrivals(newRes?.results?.length ? newRes.results : mockProducts.slice(8, 16));
      } catch (err) {
        console.error('Error fetching backend products, loading mocks:', err);
        // Fallback directly to mock lists
        setTrendingProducts(mockProducts.slice(0, 8));
        setBestSellers(mockProducts.slice(4, 12));
        setNewArrivals(mockProducts.slice(8, 16));
      } finally {
        setLoading(false);
      }
    };

    loadAllProducts();
  }, []);

  // Category list definitions
  const categories = [
    { name: 'Seat Covers', image: 'https://prestashop.codezeel.com/PRS23/PRS230554/default/img/cms/cat-1.jpg', slug: 'seat-covers', count: '12 Items' },
    { name: 'Steering Wheels', image: 'https://prestashop.codezeel.com/PRS23/PRS230554/default/img/cms/cat-2.jpg', slug: 'steering-wheels', count: '9 Items' },
    { name: 'Gear Shifters', image: 'https://prestashop.codezeel.com/PRS23/PRS230554/default/img/cms/cat-3.jpg', slug: 'gear-shifters', count: '15 Items' },
    { name: 'Wheel Covers', image: 'https://prestashop.codezeel.com/PRS23/PRS230554/default/img/cms/cat-4.jpg', slug: 'wheel-covers', count: '22 Items' },
    { name: 'Lighting', image: 'https://prestashop.codezeel.com/PRS23/PRS230554/default/img/cms/cat-5.jpg', slug: 'lighting', count: '30 Items' },
    { name: 'Engine Oil', image: 'https://prestashop.codezeel.com/PRS23/PRS230554/default/img/cms/cat-6.jpg', slug: 'engine-oil', count: '18 Items' },
  ];

  // Brand logos definitions
  const brandLogos: BrandLogo[] = [
    { id: 1, name: 'Bosch', image: 'https://prestashop.codezeel.com/PRS23/PRS230554/default/img/m/1.jpg' },
    { id: 2, name: 'OMP', image: 'https://prestashop.codezeel.com/PRS23/PRS230554/default/img/m/2.jpg' },
    { id: 3, name: 'Motul', image: 'https://prestashop.codezeel.com/PRS23/PRS230554/default/img/m/3.jpg' },
    { id: 4, name: 'Thrustmaster', image: 'https://prestashop.codezeel.com/PRS23/PRS230554/default/img/m/4.jpg' },
    { id: 5, name: 'Pennzoil', image: 'https://prestashop.codezeel.com/PRS23/PRS230554/default/img/m/5.jpg' },
    { id: 6, name: 'Firestone', image: 'https://prestashop.codezeel.com/PRS23/PRS230554/default/img/m/6.jpg' },
    { id: 7, name: 'SUPAREE', image: 'https://prestashop.codezeel.com/PRS23/PRS230554/default/img/m/7.jpg' },
  ];

  // Testimonials definitions
  const testimonials: Testimonial[] = [
    {
      id: 1,
      name: 'John Doe',
      role: 'Automotive Blogger',
      text: '"Outstanding quality! The seat covers fit my sedan perfectly and the red trim details look amazing. Shipping was fast and the customer support answered all my questions within minutes."',
      avatar: 'https://prestashop.codezeel.com/PRS23/PRS230554/default/img/cms/author-1.png',
      rating: 5,
    },
    {
      id: 2,
      name: 'Sarah Connor',
      role: 'Head Mechanic',
      text: '"Highly recommend this store. I purchased the Bosch alternator and the engine filter. Both are top-notch OEM quality. Saved over $50 compared to local auto parts shops."',
      avatar: 'https://prestashop.codezeel.com/PRS23/PRS230554/default/img/cms/author-2.png',
      rating: 5,
    },
    {
      id: 3,
      name: 'Mike Tyson',
      role: 'Pro Racing Sim Driver',
      text: '"Superb customer service and high-performance racing gear. The Thrustmaster shifter has completed my gaming rig setup. Incredible feedback and fast shipping!"',
      avatar: 'https://prestashop.codezeel.com/PRS23/PRS230554/default/img/cms/author-3.png',
      rating: 4,
    },
  ];

  // Blog articles definitions
  const blogArticles: BlogArticle[] = [
    {
      id: 1,
      title: 'The Ultimate Guide to Selecting All-Season Performance Tires',
      date: 'July 15, 2026',
      desc: 'Tires are the only contact point between your vehicle and the road. Learn how all-season treads handle wet, dry, and light snow conditions.',
      image: 'https://prestashop.codezeel.com/PRS23/PRS230554/default/img/cms/blog-01.jpg',
    },
    {
      id: 2,
      title: 'How Fully Synthetic Engine Oil Enhances High-Mileage Durability',
      date: 'June 28, 2026',
      desc: 'High-mileage engines require specific wear protection. Discover how synthetic blends and thermal stabilizers extend the life of older vehicles.',
      image: 'https://prestashop.codezeel.com/PRS23/PRS230554/default/img/cms/blog-02.jpg',
    },
    {
      id: 3,
      title: 'Upgrading Car Projector Headlights for Maximum Night Visibility',
      date: 'May 12, 2026',
      desc: 'Poor headlights are a major hazard. Rebuilding your front headlights with LED project housings drastically increases luminous output.',
      image: 'https://prestashop.codezeel.com/PRS23/PRS230554/default/img/cms/blog-03.jpg',
    },
  ];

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
      
      {/* 1. HERO SLIDER & SIDEBAR BANNER SECTION */}
      <section className="container mx-auto px-4 py-8 relative z-0">
        <div className="grid grid-cols-12 gap-6">
          {/* Main Splide Slider (Left, 9 Columns) */}
          <div className="col-span-12 lg:col-span-8 xl:col-span-9 rounded-3xl overflow-hidden shadow-md">
            <Splide
              options={{
                type: 'fade',
                rewind: true,
                autoplay: true,
                interval: 5000,
                arrows: true,
                pagination: true,
                speed: 800,
                height: '450px',
                classes: {
                  pagination: 'splide__pagination !bottom-6 z-20 gap-2',
                  page: 'splide__pagination__page !w-2.5 !h-2.5 !bg-white/40 !rounded-full transition-all duration-300 [&.is-active]:!bg-[#e05c0b] [&.is-active]:!w-8 [&.is-active]:!rounded-full',
                  arrow: 'splide__arrow !bg-black/10 hover:!bg-[#e05c0b] !text-white !w-10 !h-10 !opacity-80 hover:!opacity-100 transition-all',
                },
              }}
            >
              <SplideSlide>
                <div className="relative w-full h-[450px]">
                  <img
                    src="https://prestashop.codezeel.com/PRS23/PRS230554/default/img/cms/main-banner-1.jpg"
                    alt="Slider 1"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/10 flex items-center pl-8 md:pl-16">
                    <div className="max-w-md text-white">
                      <span className="text-[#e05c0b] font-black uppercase text-xs tracking-widest bg-white/95 px-3 py-1 rounded">
                        From $149
                      </span>
                      <h1 className="text-3xl md:text-5xl font-black uppercase mt-3 leading-tight tracking-tight text-white">
                        Pro Wheel <br/> Black Rhino Primm
                      </h1>
                      <p className="text-gray-100 text-sm mt-3 font-medium">
                        Heavy duty alloy wheels for tough terrains.
                      </p>
                      <div className="mt-6">
                        <Link
                          href="/shop"
                          className="inline-block bg-[#e05c0b] hover:bg-orange-700 text-white font-extrabold uppercase text-xs tracking-wider px-8 py-3.5 rounded-xl transition-all shadow-lg hover:shadow-orange-600/30"
                        >
                          Shop Collection
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </SplideSlide>
              <SplideSlide>
                <div className="relative w-full h-[450px]">
                  <img
                    src="https://prestashop.codezeel.com/PRS23/PRS230554/default/img/cms/main-banner-2.jpg"
                    alt="Slider 2"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/10 flex items-center pl-8 md:pl-16">
                    <div className="max-w-md text-white">
                      <span className="text-white font-black uppercase text-xs tracking-widest bg-[#e05c0b] px-3 py-1 rounded">
                        25% Special Off
                      </span>
                      <h1 className="text-3xl md:text-5xl font-black uppercase mt-3 leading-tight tracking-tight text-white">
                        Performance <br/> Brake Systems
                      </h1>
                      <p className="text-gray-100 text-sm mt-3 font-medium">
                        Shorter stopping distances, cooler pads.
                      </p>
                      <div className="mt-6">
                        <Link
                          href="/shop"
                          className="inline-block bg-[#e05c0b] hover:bg-orange-700 text-white font-extrabold uppercase text-xs tracking-wider px-8 py-3.5 rounded-xl transition-all shadow-lg hover:shadow-orange-600/30"
                        >
                          Discover Now
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </SplideSlide>
            </Splide>
          </div>

          {/* Right Banner promos (3 Columns on large screens) */}
          <div className="col-span-12 lg:col-span-4 xl:col-span-3 flex flex-col gap-6">
            <div className="relative flex-1 group rounded-3xl overflow-hidden min-h-[210px] shadow-sm">
              <img
                src="https://prestashop.codezeel.com/PRS23/PRS230554/default/img/cms/sub-banner-1.jpg"
                alt="Promo 1"
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 p-6 flex flex-col justify-center bg-black/5">
                <span className="text-xs font-black uppercase text-[#e05c0b]">From $149</span>
                <h3 className="text-lg font-black text-gray-900 uppercase mt-1 leading-tight">Pro Wheel <br/>Black Rhino</h3>
                <Link href="/shop" className="text-xs font-extrabold text-gray-900 underline uppercase mt-3 hover:text-[#e05c0b] transition-colors">
                  Shop Now
                </Link>
              </div>
            </div>
            <div className="relative flex-1 group rounded-3xl overflow-hidden min-h-[210px] shadow-sm">
              <img
                src="https://prestashop.codezeel.com/PRS23/PRS230554/default/img/cms/sub-banner-2.jpg"
                alt="Promo 2"
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 p-6 flex flex-col justify-center bg-black/5">
                <span className="text-xs font-black uppercase text-[#e05c0b]">From $240</span>
                <h3 className="text-lg font-black text-gray-900 uppercase mt-1 leading-tight">Buy Brake <br/>Spin-On Lube</h3>
                <Link href="/shop" className="text-xs font-extrabold text-gray-900 underline uppercase mt-3 hover:text-[#e05c0b] transition-colors">
                  Shop Now
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. BRANDS MANUFACTURERS MARQUEE */}
      <section className="bg-white border-y border-gray-100 py-6 my-4 overflow-hidden">
        <div className="container mx-auto px-4">
          <div className="flex items-center space-x-12 animate-marquee whitespace-nowrap">
            {/* Render double set of logos for infinite marquee scroll loop */}
            {[...brandLogos, ...brandLogos].map((brand, idx) => (
              <div key={idx} className="inline-block w-40 flex-shrink-0 grayscale hover:grayscale-0 transition-all duration-300">
                <img
                  src={brand.image}
                  alt={brand.name}
                  className="mx-auto h-12 object-contain"
                />
              </div>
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
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-6">
          {categories.map((cat, index) => (
            <Link
              key={index}
              href={`/shop?category=${cat.slug}`}
              className="bg-white border border-gray-100 rounded-3xl p-5 text-center shadow-sm hover:shadow-md transition-all duration-300 group flex flex-col items-center"
            >
              <div className="w-24 h-24 rounded-full overflow-hidden mb-4 border-2 border-transparent group-hover:border-[#e05c0b] transition-all bg-gray-50 flex items-center justify-center p-1">
                <img
                  src={cat.image}
                  alt={cat.name}
                  className="w-full h-full object-cover rounded-full transition-transform duration-500 group-hover:scale-110"
                />
              </div>
              <h3 className="text-xs font-black uppercase text-gray-900 group-hover:text-[#e05c0b] transition-colors leading-tight">
                {cat.name}
              </h3>
              <span className="text-[10px] text-gray-400 mt-1.5 font-bold">{cat.count}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. TABBED PRODUCT GRID (Trending, Best Sellers, New Arrivals) */}
      <section className="container mx-auto px-4 py-10">
        {/* Tab Headers */}
        <div className="flex flex-col sm:flex-row items-center justify-between pb-4 border-b border-gray-200 mb-8 gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-6 bg-[#e05c0b] rounded-full"></span>
            <h2 className="text-xl md:text-2xl font-black uppercase text-gray-900 tracking-tight">Our Catalog</h2>
          </div>
          <div className="flex flex-wrap gap-2 md:gap-4">
            <button
              onClick={() => setActiveTab('trending')}
              className={`px-5 py-2.5 rounded-full text-xs font-black uppercase tracking-wider transition-all border ${
                activeTab === 'trending'
                  ? 'bg-[#e05c0b] border-[#e05c0b] text-white shadow-md'
                  : 'bg-white border-gray-200 text-gray-600 hover:border-[#e05c0b] hover:text-[#e05c0b]'
              }`}
            >
              Trending Products
            </button>
            <button
              onClick={() => setActiveTab('bestsellers')}
              className={`px-5 py-2.5 rounded-full text-xs font-black uppercase tracking-wider transition-all border ${
                activeTab === 'bestsellers'
                  ? 'bg-[#e05c0b] border-[#e05c0b] text-white shadow-md'
                  : 'bg-white border-gray-200 text-gray-600 hover:border-[#e05c0b] hover:text-[#e05c0b]'
              }`}
            >
              Best Sellers
            </button>
            <button
              onClick={() => setActiveTab('newarrivals')}
              className={`px-5 py-2.5 rounded-full text-xs font-black uppercase tracking-wider transition-all border ${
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
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="bg-white border border-gray-200 rounded-3xl h-96 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {getActiveProducts().map((product, idx) => (
              <ProductCardGrid
                key={product.id}
                product={product}
                imageHeight="aspect-square"
                index={idx}
              />
            ))}
          </div>
        )}
      </section>

      {/* 5. TRIPLE PROMO BANNERS */}
      <section className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="relative group rounded-3xl overflow-hidden min-h-[220px] shadow-sm">
            <img
              src="https://prestashop.codezeel.com/PRS23/PRS230554/default/img/cms/sub-banner-3.jpg"
              alt="Sub Promo 3"
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 p-8 flex flex-col justify-center bg-black/10 text-white">
              <span className="text-xs font-black uppercase text-[#e05c0b] bg-white px-2 py-0.5 rounded w-max">From $240</span>
              <h3 className="text-xl font-black uppercase mt-2 leading-tight">Disc Brake <br/>For Any Vehicle</h3>
              <Link href="/shop" className="text-xs font-extrabold underline uppercase mt-4 hover:text-[#e05c0b] transition-colors">
                Shop Collection
              </Link>
            </div>
          </div>

          <div className="relative group rounded-3xl overflow-hidden min-h-[220px] shadow-sm">
            <img
              src="https://prestashop.codezeel.com/PRS23/PRS230554/default/img/cms/sub-banner-4.jpg"
              alt="Sub Promo 4"
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 p-8 flex flex-col justify-center bg-black/10 text-white">
              <span className="text-xs font-black uppercase text-[#e05c0b] bg-white px-2 py-0.5 rounded w-max">From $150</span>
              <h3 className="text-xl font-black uppercase mt-2 leading-tight">Rear Shock <br/>Templehorse 280mm</h3>
              <Link href="/shop" className="text-xs font-extrabold underline uppercase mt-4 hover:text-[#e05c0b] transition-colors">
                Shop Collection
              </Link>
            </div>
          </div>

          <div className="relative group rounded-3xl overflow-hidden min-h-[220px] shadow-sm">
            <img
              src="https://prestashop.codezeel.com/PRS23/PRS230554/default/img/cms/sub-banner-5.jpg"
              alt="Sub Promo 5"
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 p-8 flex flex-col justify-center bg-black/10 text-white">
              <span className="text-xs font-black uppercase text-[#e05c0b] bg-white px-2 py-0.5 rounded w-max">From $199</span>
              <h3 className="text-xl font-black uppercase mt-2 leading-tight">Blue Wheel <br/>XP/Ranger 900</h3>
              <Link href="/shop" className="text-xs font-extrabold underline uppercase mt-4 hover:text-[#e05c0b] transition-colors">
                Shop Collection
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 6. LATEST PRODUCTS SIDEBAR BLOCK */}
      <section className="container mx-auto px-4 py-10">
        {/* Title positioned above the left top of the entire section */}
        <div className="flex items-center gap-2 mb-6">
          <span className="w-2.5 h-6 bg-[#e05c0b] rounded-full"></span>
          <h2 className="text-xl md:text-2xl font-black uppercase text-gray-900 tracking-tight">Latest Products</h2>
        </div>

        <div className="grid grid-cols-12 gap-6">
          {/* Vertical Banner Sidebar (Left, 3 columns) */}
          <div className="col-span-12 lg:col-span-4 xl:col-span-3">
            <div className="relative h-full min-h-[400px] rounded-3xl overflow-hidden group shadow-md">
              <img
                src="https://prestashop.codezeel.com/PRS23/PRS230554/default/img/cms/producst-banner-1.jpg"
                alt="Products Vertical Promo"
                className="w-full h-full object-cover transition-transform duration-[8000ms] ease-out group-hover:scale-105"
              />
              <div className="absolute inset-0 p-8 flex flex-col justify-between bg-gradient-to-t from-black/80 via-black/20 to-black/30 text-white">
                <div>
                  <span className="text-xs font-black uppercase text-[#e05c0b]">New Collection</span>
                  <h3 className="text-2xl font-black uppercase mt-2 leading-tight">Rubber Tubeless <br/>Tyres For Cars</h3>
                </div>
                <div>
                  <p className="text-gray-300 text-sm font-medium mb-4">
                    Grab up to 30% discount on first-class performance tires.
                  </p>
                  <Link href="/shop" className="inline-block bg-[#e05c0b] hover:bg-orange-700 text-white font-extrabold uppercase text-xs tracking-wider px-6 py-3 rounded-xl transition-all">
                    Shop Now
                  </Link>
                </div>
              </div>
            </div>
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
      <section className="bg-white border-y border-gray-100 py-12 my-6">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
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
      <section className="container mx-auto px-4 py-8">
        <div className="bg-[#1a1a1a] rounded-[2.5rem] overflow-hidden shadow-lg grid grid-cols-12">
          {/* Left Deal Text & Timer (6 Columns) */}
          <div className="col-span-12 lg:col-span-6 p-8 md:p-16 flex flex-col justify-center text-white relative">
            {/* Background Graphic Overlay */}
            <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-gradient-to-l from-black/20 to-transparent pointer-events-none" />
            <span className="text-[#e05c0b] font-black uppercase text-xs tracking-widest bg-white/10 px-3 py-1 rounded w-max">
              Deal Of The Week
            </span>
            <h2 className="text-3xl md:text-5xl font-black uppercase tracking-tight text-white mt-4 leading-tight">
                {dealProduct.title}
              </h2>
            <p className="text-gray-400 text-sm mt-4 max-w-md font-medium">
                {dealProduct.short_description}
              </p>

            {/* Countdown timers */}
            <div className="flex gap-4 mt-8 flex-wrap">
              <div className="bg-white/10 backdrop-blur-md rounded-2xl w-20 py-3 text-center border border-white/10">
                <span className="block text-2xl md:text-3xl font-black text-white">{String(timeLeft.days).padStart(2, '0')}</span>
                <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider mt-0.5 block">Days</span>
              </div>
              <div className="bg-white/10 backdrop-blur-md rounded-2xl w-20 py-3 text-center border border-white/10">
                <span className="block text-2xl md:text-3xl font-black text-white">{String(timeLeft.hours).padStart(2, '0')}</span>
                <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider mt-0.5 block">Hours</span>
              </div>
              <div className="bg-white/10 backdrop-blur-md rounded-2xl w-20 py-3 text-center border border-white/10">
                <span className="block text-2xl md:text-3xl font-black text-white">{String(timeLeft.minutes).padStart(2, '0')}</span>
                <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider mt-0.5 block">Mins</span>
              </div>
              <div className="bg-white/10 backdrop-blur-md rounded-2xl w-20 py-3 text-center border border-white/10">
                <span className="block text-2xl md:text-3xl font-black text-[#e05c0b]">{String(timeLeft.seconds).padStart(2, '0')}</span>
                <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider mt-0.5 block">Secs</span>
              </div>
            </div>

            <div className="mt-8 flex items-center gap-4">
              <span className="text-2xl font-black text-[#e05c0b]">${dealProduct.price.toFixed(2)}</span>
                <span className="text-sm text-gray-500 line-through font-bold">{dealProduct.compare_price ? `$${dealProduct.compare_price.toFixed(2)}` : ''}</span>
            </div>
          </div>

          {/* Right Product Spotlight Image (6 Columns) */}
          <div className="col-span-12 lg:col-span-6 relative min-h-[350px] bg-gradient-to-r from-orange-600 to-[#e05c0b] flex items-center justify-center p-8">
            {/* Background pattern */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-white/10 via-transparent to-transparent pointer-events-none" />
            <img
              src={dealProduct.images[0].image_path}
                alt={dealProduct.title}
                className="max-h-[320px] object-contain rounded-3xl shadow-2xl hover:scale-105 transition-transform duration-500 bg-white p-4"
            />
          </div>
        </div>
      </section>

      {/* 9. TESTIMONIALS SLIDER */}
      <section className="container mx-auto px-4 py-12">
        <div className="text-center mb-8">
          <span className="text-xs font-extrabold uppercase text-[#e05c0b] tracking-[0.2em]">Reviews</span>
          <h2 className="text-2xl md:text-3xl font-black uppercase text-gray-900 mt-1">What Our Clients Say</h2>
          <div className="w-12 h-1 bg-[#e05c0b] mx-auto mt-2.5 rounded-full"></div>
        </div>

        <div className="max-w-4xl mx-auto rounded-3xl overflow-hidden shadow-sm bg-white border border-gray-100">
          <Splide
            options={{
              type: 'loop',
              autoplay: true,
              interval: 6000,
              arrows: false,
              pagination: true,
              classes: {
                pagination: 'splide__pagination !bottom-4 z-20 gap-2',
                page: 'splide__pagination__page !w-2 !h-2 !bg-gray-300 transition-all [&.is-active]:!bg-[#e05c0b] [&.is-active]:!w-6',
              },
            }}
          >
            {testimonials.map((test) => (
              <SplideSlide key={test.id}>
                <div className="p-8 md:p-12 text-center flex flex-col items-center pb-12">
                  <div className="flex text-yellow-400 mb-4">
                    {[...Array(5)].map((_, i) => (
                      <svg
                        key={i}
                        className={`w-5 h-5 ${i < test.rating ? 'fill-current' : 'text-gray-200'}`}
                        viewBox="0 0 20 20"
                      >
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                      </svg>
                    ))}
                  </div>
                  <p className="text-gray-600 text-sm md:text-base leading-relaxed max-w-2xl italic">
                    {test.text}
                  </p>
                  <div className="mt-6 flex items-center gap-3">
                    <img
                      src={test.avatar}
                      alt={test.name}
                      className="w-12 h-12 rounded-full object-cover border-2 border-gray-100 shadow-sm"
                    />
                    <div className="text-left">
                      <h4 className="text-xs font-black uppercase text-gray-900 leading-tight">{test.name}</h4>
                      <span className="text-[10px] text-gray-400 font-bold">{test.role}</span>
                    </div>
                  </div>
                </div>
              </SplideSlide>
            ))}
          </Splide>
        </div>
      </section>

      {/* 10. FROM THE GALLERY (BLOG ARTICLES) */}
      <section className="container mx-auto px-4 py-10">
        <div className="text-left mb-8">
          <span className="text-xs font-extrabold uppercase text-[#e05c0b] tracking-[0.2em]">Our Blog</span>
          <h2 className="text-2xl md:text-3xl font-black uppercase text-gray-900 mt-1">From The Gallery</h2>
          <div className="w-12 h-1 bg-[#e05c0b] mt-2.5 rounded-full"></div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {blogArticles.map((art) => (
            <div
              key={art.id}
              className="bg-white rounded-3xl overflow-hidden shadow-sm border border-gray-100 hover:shadow-lg transition-all duration-300 group"
            >
              <div className="relative aspect-video w-full overflow-hidden">
                <img
                  src={art.image}
                  alt={art.title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute top-4 left-4 bg-[#e05c0b] text-white text-[9px] font-black uppercase px-2 py-0.5 rounded shadow-sm">
                  {art.date}
                </div>
              </div>
              <div className="p-6">
                <h3 className="text-sm font-black uppercase text-gray-900 leading-snug line-clamp-2 group-hover:text-[#e05c0b] transition-colors">
                  <Link href={`/posts`}>
                    {art.title}
                  </Link>
                </h3>
                <p className="text-gray-500 text-xs mt-2.5 line-clamp-3 leading-relaxed">
                  {art.desc}
                </p>
                <div className="mt-4 pt-4 border-t border-gray-100 flex justify-between items-center">
                  <Link
                    href={`/posts`}
                    className="text-[10px] font-extrabold text-[#e05c0b] uppercase hover:underline flex items-center gap-1"
                  >
                    Read More
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </Link>
                </div>
              </div>
            </div>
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
            className="w-full lg:max-w-md flex items-center gap-2"
          >
            <input
              type="email"
              required
              placeholder="Your email address"
              className="bg-white/95 text-gray-900 w-full px-5 py-3.5 rounded-xl text-xs font-semibold focus:outline-none placeholder-gray-400 focus:ring-2 focus:ring-white/50"
            />
            <button
              type="submit"
              className="bg-[#111111] hover:bg-black text-white font-extrabold uppercase text-[10px] tracking-wider px-8 py-3.5 rounded-xl transition-colors shadow-lg flex-shrink-0"
            >
              Subscribe
            </button>
          </form>
        </div>
      </section>

    </div>
  );
}
