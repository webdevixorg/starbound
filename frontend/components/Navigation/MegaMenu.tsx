import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import NextImage from 'next/image';
import SafeImage from '@/components/UI/SafeImage';
import { normalizeImageUrl } from '@/utils/imageUtils';

import { Post, Product, Category } from '@/types/types';
import { fetchPosts, fetchCategories } from '@/services/api';
import { fetchFeaturedAds, fetchProductBySlug } from '@/services/apiProducts';
import BlogPostCard from '@/components/UI/Cards/BlogPostCard';
import MegaMenuProductCard from '@/components/UI/Cards/MegaMenuProductCard';
import HorizontalProductCard from '@/components/UI/Cards/HorizontalProductCard';

import { MegaMenuImage } from './Navigation';

const HorizontalProductCardSkeleton: React.FC = () => (
  <div
    aria-hidden="true"
    data-testid="horizontal-product-card-skeleton"
    className="flex items-stretch bg-white rounded-[4px] overflow-hidden animate-pulse"
  >
    <div className="w-24 min-h-24 flex-shrink-0 bg-gray-200/80" />
    <div className="flex-1 flex flex-col justify-center overflow-hidden p-3 md:p-4">
      <div className="space-y-1.5 mb-2">
        <div className="h-3.5 bg-gray-200/80 rounded w-11/12" />
        <div className="h-3.5 bg-gray-200/80 rounded w-2/3" />
      </div>
      <div className="h-4 bg-gray-200/80 rounded w-1/3" />
    </div>
  </div>
);

interface SubItem {
  label: string;
  href: string;
}

interface MenuItem {
  title: string;
  href: string;
  items: SubItem[];
}

interface MegaMenuProps {
  isOpen: boolean;
  menuItems: MenuItem[];
  label: string;
  images?: MegaMenuImage[];
  products?: string[];
  layout?: 'default' | 'showcase' | 'shop-by' | 'categories-products';
  showcaseTitle?: string;
  showcaseDescription?: string;
  showcaseLinkText?: string;
}

const MegaMenu: React.FC<MegaMenuProps> = ({ 
  isOpen, 
  menuItems, 
  label, 
  images, 
  products, 
  layout,
  showcaseTitle,
  showcaseDescription,
  showcaseLinkText
}) => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingPosts, setLoadingPosts] = useState<boolean>(true);
  const [loadingProducts, setLoadingProducts] = useState<boolean>(true);
  const [loadingCategories, setLoadingCategories] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [page] = useState<number>(1);
  const [pageSize] = useState<number>(2);
  const [status] = useState<string>('Published');
  const [filter] = useState<string>('featured');

  const selectedProductSlugs = useMemo(
    () => (products ?? []).filter((slug): slug is string => typeof slug === 'string' && slug.trim().length > 0),
    [products]
  );

  const topRatedSkeletonCount = selectedProductSlugs.length > 0 ? selectedProductSlugs.length : 6;
  const showcaseSkeletonCount = selectedProductSlugs.length > 0 ? selectedProductSlugs.length : 4;
  const bestSellingSkeletonCount = selectedProductSlugs.length > 0 ? Math.min(selectedProductSlugs.length, 4) : 2;

  useEffect(() => {
    const loadFeaturedPosts = async () => {
      try {
        setLoadingPosts(true);
        const data = await fetchPosts(page, pageSize, filter, 'post');
        if (Array.isArray(data)) {
          setPosts(data);
        } else {
          setPosts(data?.results ?? []);
        }
      } catch (err) {
        console.error('Error fetching posts:', err);
        setError('Error fetching posts');
      } finally {
        setLoadingPosts(false);
      }
    };

    const loadFeaturedProducts = async () => {
      try {
        setLoadingProducts(true);
        if (selectedProductSlugs.length > 0) {
          const productPromises = selectedProductSlugs.map(slug => 
            fetchProductBySlug(slug, false, { skipGlobalToast: true }).catch(() => {
              console.warn(`Failed to fetch featured product for MegaMenu (slug: ${slug})`);
              return null;
            })
          );
          const fetchedProducts = await Promise.all(productPromises);
          setFeaturedProducts(fetchedProducts.filter((p): p is Product => p !== null));
        } else {
          const data = await fetchFeaturedAds();
          if (data && data.length > 0) {
            const isCustomLayout = layout === 'showcase' || (!layout && (label.toLowerCase() === 'product types' || label.toLowerCase() === 'new collection'));
            const isShopBy = layout === 'shop-by';
            setFeaturedProducts(data.slice(0, isShopBy ? 6 : (isCustomLayout ? 4 : 2)));
          } else {
            setFeaturedProducts([]);
          }
        }
      } catch (err) {
        console.error('Error fetching products:', err);
        setFeaturedProducts([]);
      } finally {
        setLoadingProducts(false);
      }
    };

    const loadCategories = async () => {
      if (layout === 'categories-products' || layout === 'shop-by') {
        try {
          setLoadingCategories(true);
          if (layout === 'shop-by') {
            // Fetch a large pool so we can prioritize categories with real uploaded images
            const response = await fetchCategories(1, 50);
            const allCats = Array.isArray(response) ? response : response?.results || [];
            // Sort: categories with a full Supabase URL image come first
            const withImage = allCats.filter((c: Category) =>
              c.images && c.images.length > 0 &&
              c.images[0].image_path?.startsWith('http')
            );
            const withoutImage = allCats.filter((c: Category) =>
              !c.images || c.images.length === 0 ||
              !c.images[0].image_path?.startsWith('http')
            );
            setCategories([...withImage, ...withoutImage].slice(0, 8));
          } else {
            const response = await fetchCategories(1, 6);
            setCategories(Array.isArray(response) ? response : response?.results || []);
          }
        } catch (err) {
          console.error('Error fetching categories:', err);
          setCategories([]);
        } finally {
          setLoadingCategories(false);
        }
      }
    };

    if (isOpen) {
      loadFeaturedPosts();
      loadFeaturedProducts();
      loadCategories();
    }
  }, [page, pageSize, status, filter, isOpen, selectedProductSlugs, layout, label]);

  return (
    <div
      className={`absolute inset-x-0 top-full transform z-[100] transition-all duration-300 ease-out origin-top ${
        isOpen 
          ? 'opacity-100 visible translate-y-0 scale-y-100' 
          : 'opacity-0 invisible -translate-y-4 scale-y-95'
      }`}
    >
      <div className="bg-white/95 backdrop-blur-2xl dark:bg-neutral-900/95 shadow-[0_20px_40px_rgba(0,0,0,0.08)] border-t border-gray-100 dark:border-neutral-800 relative overflow-hidden">
        
        {/* Subtle top gradient accent line */}
        <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-[#FF003E]/50 to-transparent opacity-50" />

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 max-w-[1450px]">
          {layout === 'shop-by' ? (
            <div className="flex flex-col lg:flex-row gap-8">
              {/* Left: Categories (8 items) */}
              <div className="w-full lg:w-1/2">
                <h3 className="text-[18px] font-bold text-gray-900 mb-6 text-center">Shop By</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-6">
                  {loadingCategories ? (
                    Array(8).fill(0).map((_, idx) => (
                      <div key={idx} className="flex flex-col items-center">
                        <div className="w-24 h-24 rounded-full border border-gray-100 p-2 mb-3 bg-gray-100 animate-pulse"></div>
                        <div className="h-4 bg-gray-100 w-16 animate-pulse rounded"></div>
                      </div>
                    ))
                  ) : (
                    categories.slice(0, 8).map((category) => (
                      <Link key={category.id} href={`/shop?category=${category.slug}`} className="flex flex-col items-center group">
                        <div className="w-24 h-24 rounded-full border-2 border-gray-100 group-hover:border-[#ff003eeb] p-2 mb-3 bg-white transition-all duration-300 flex items-center justify-center relative overflow-hidden">
                          {category.images && category.images.length > 0 ? (
                            <NextImage
                              src={normalizeImageUrl(category.images[0].image_path)}
                              alt={category.name}
                              fill
                              className="object-contain p-2"
                              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                            />
                          ) : (
                            <span className="text-gray-300 text-xs">No img</span>
                          )}
                        </div>
                        <span className="text-[13px] font-medium text-gray-800 group-hover:text-[#C2002F] transition-colors text-center">
                          {category.name}
                        </span>
                      </Link>
                    ))
                  )}
                </div>
              </div>

              {/* Right: Top Rated */}
              <div className="w-full lg:w-1/2 bg-[#fafafa] p-6 rounded-md">
                <h3 className="text-[18px] font-bold text-gray-900 mb-6 text-center">Top Rated</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {loadingProducts ? (
                    Array.from({ length: topRatedSkeletonCount }).map((_, idx) => (
                      <HorizontalProductCardSkeleton key={idx} />
                    ))
                  ) : (
                    featuredProducts.map((product, idx) => (
                      <HorizontalProductCard 
                        key={product.id} 
                        product={product} 
                        badgeType={idx % 3 === 1 ? 'pack' : 'discount'} 
                      />
                    ))
                  )}
                </div>
              </div>
            </div>
          ) : layout === 'showcase' || (!layout && (label.toLowerCase() === 'product types' || label.toLowerCase() === 'new collection')) ? (
            <div className="flex flex-col lg:flex-row gap-6">
              {/* Left Sidebar */}
              <div className="w-full lg:w-1/5 bg-[#fafafa] p-6 flex flex-col items-start border border-gray-100">
                <h3 className="text-[18px] font-bold text-gray-900 mb-4">{showcaseTitle || 'The New Collection'}</h3>
                <p className="text-gray-500 text-[13px] leading-relaxed mb-6">
                  {showcaseDescription || "It sounds like you're asking about new product arrivals for the year, This will help me give you the most relevant and up-to-date information!"}
                </p>
                <Link href="/shop" className="text-[14px] font-bold text-gray-900 border-b border-gray-900 pb-[1px] hover:text-[#C2002F] hover:border-[#ff003eeb] transition-colors inline-block mt-auto">
                  {showcaseLinkText || 'Shop Now'}
                </Link>
              </div>

              {/* Right Product Grid */}
              <div className="w-full lg:w-4/5">
                {loadingProducts ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 h-full">
                    {Array.from({ length: showcaseSkeletonCount }).map((_, idx) => (
                      <div key={idx} aria-hidden="true" className="animate-pulse bg-gray-50 border border-gray-100 h-[380px]"></div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                    {featuredProducts.map((product) => (
                      <MegaMenuProductCard key={product.id} product={product} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : layout === 'categories-products' ? (
            <div className="flex flex-col lg:flex-row gap-0">
              {/* Left section: Categories */}
              <div className="w-full lg:w-[65%] bg-white p-8 pr-12">
                <div className="grid grid-cols-2 md:grid-cols-3 gap-x-8 gap-y-12">
                  {loadingCategories ? (
                    [1, 2, 3, 4, 5, 6].map(i => (
                      <div key={i} className="animate-pulse space-y-4">
                        <div className="h-5 bg-gray-200 rounded w-1/2"></div>
                        <div className="space-y-2">
                          <div className="h-3 bg-gray-100 rounded w-3/4"></div>
                          <div className="h-3 bg-gray-100 rounded w-5/6"></div>
                          <div className="h-3 bg-gray-100 rounded w-2/3"></div>
                        </div>
                      </div>
                    ))
                  ) : (
                    categories.map((category) => (
                      <div key={category.id} className="flex flex-col">
                        <a href={`/shop?category=${category.slug}`} className="font-bold text-[15px] text-gray-900 mb-5 hover:text-[#C2002F] transition-colors">
                          {category.name}
                        </a>
                        <ul className="flex flex-col space-y-3.5">
                          {category.children && category.children.slice(0, 4).map((child) => (
                            <li key={child.id}>
                              <a href={`/shop?category=${child.slug}`} className="text-[14px] text-gray-500 hover:text-[#C2002F] transition-colors">
                                {child.name}
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Right section: Best Selling Products */}
              <div className="w-full lg:w-[35%] bg-[#f5f5f5] p-8">
                <h3 className="text-center font-bold text-[16px] text-gray-900 mb-8">Best Selling</h3>
                {loadingProducts ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {Array.from({ length: bestSellingSkeletonCount }).map((_, idx) => (
                      <HorizontalProductCardSkeleton key={idx} />
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {featuredProducts.slice(0, 4).map((product, idx) => (
                      <HorizontalProductCard 
                        key={product.id} 
                        product={product} 
                        badgeType={idx % 2 === 0 ? 'discount' : 'pack'} 
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col lg:flex-row gap-10">
            
            {/* Menu Items Grid */}
            <div className="flex-1 grid grid-cols-2 md:grid-cols-3 gap-x-8 gap-y-10 pr-0 lg:pr-8 lg:border-r border-gray-100/50 dark:border-gray-800/50">
              {menuItems.map((menu, index) => (
                <div key={index} className="flex flex-col">
                  <a
                    href={menu.href}
                    className="group flex items-center gap-2 mb-5"
                  >
                    <span className="font-bold text-gray-900 dark:text-white uppercase tracking-wider text-sm transition-colors group-hover:text-[#C2002F]">
                      {menu.title}
                    </span>
                    <span className="h-[2px] w-6 bg-[#ff003eeb] rounded-full transform origin-left transition-all duration-300 scale-x-0 group-hover:scale-x-100" />
                  </a>
                  
                  <ul className="flex flex-col space-y-3.5">
                    {menu.items.map((item, idx) => (
                      <li key={idx} className="relative">
                        <a
                          className="group/link flex items-center font-medium text-[15px] text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white transition-colors"
                          href={item.href}
                          {...(/^https?:\/\//.test(item.href)
                            ? { target: '_blank', rel: 'noopener noreferrer' }
                            : {})}
                        >
                          <span className="absolute -left-3 opacity-0 text-[#C2002F] transition-all duration-300 transform -translate-x-2 group-hover/link:opacity-100 group-hover/link:translate-x-0 text-xs">
                            ▸
                          </span>
                          <span className="transition-transform duration-300 group-hover/link:translate-x-2">
                            {item.label}
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {/* Custom Promotional Images Section */}
            {images && images.length > 0 && (
              <div className="w-full lg:flex-1 grid grid-cols-1 sm:grid-cols-2 gap-5">
                {images.map((img, idx) => (
                  <a 
                    key={idx} 
                    href={img.href} 
                    className={`block overflow-hidden rounded-[4px] group relative p-6 min-h-[200px] sm:min-h-[220px] transition-shadow hover:shadow-md ${
                      idx % 2 === 0 ? 'bg-[#f4f4f4]' : 'bg-[#cb3636]'
                    }`}
                  >
                    {/* Background Image Container */}
                    <div className="absolute inset-0 w-full h-full pointer-events-none overflow-hidden rounded-[4px]">
                      <SafeImage
                        imagePath={img.url} 
                        alt={img.alt} 
                        className="w-full h-full object-cover object-right transition-transform duration-700 ease-in-out group-hover:scale-105 opacity-90" 
                        fill
                      />
                    </div>
                    
                    {/* Content */}
                    <div className="relative z-10 w-2/3 flex flex-col h-full justify-center">
                      {img.badge && (
                        <span className="inline-block px-3 py-1 text-[10px] font-bold uppercase tracking-wider rounded-full mb-4 self-start shadow-sm bg-white text-gray-900">
                          {img.badge}
                        </span>
                      )}
                      {img.title && (
                        <h4 
                          className={`font-bold text-[17px] leading-tight mb-2 ${!img.textColor ? (idx % 2 === 0 ? 'text-gray-900' : 'text-white') : ''}`}
                          style={img.textColor ? { color: img.textColor } : undefined}
                        >
                          {img.title}
                        </h4>
                      )}
                      {img.subtitle && (
                        <p 
                          className={`text-[13px] ${!img.textColor ? (idx % 2 === 0 ? 'text-gray-600' : 'text-white/90') : 'opacity-90'}`}
                          style={img.textColor ? { color: img.textColor } : undefined}
                        >
                          {img.subtitle}
                        </p>
                      )}
                      {img.price && (
                        <span 
                          className={`font-bold text-[18px] mt-3 ${!img.textColor ? (idx % 2 === 0 ? 'text-gray-900' : 'text-white') : ''}`}
                          style={img.textColor ? { color: img.textColor } : undefined}
                        >
                          {img.price}
                        </span>
                      )}
                    </div>
                  </a>
                ))}
              </div>
            )}
            


            {/* Blog Posts Section (Fallback) */}
            {(!images || images.length === 0) && (!products || products.length === 0) && label.toLowerCase() === 'blog' && (
              <div className="w-full lg:w-[35%]">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white">Latest Articles</h3>
                    <p className="text-sm text-gray-500 mt-1">Insights and updates</p>
                  </div>
                  <Link href="/posts" className="text-sm font-semibold text-[#C2002F] hover:text-black transition-colors">
                    View All →
                  </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {loadingPosts && (
                    <div className="col-span-full">
                      <div className="animate-pulse bg-gray-50 rounded-2xl p-4 h-40"></div>
                    </div>
                  )}

                  {error && !loadingPosts && (
                    <div className="col-span-full bg-red-50 text-red-600 p-4 rounded-xl text-sm border border-red-100">
                      {error}
                    </div>
                  )}

                  {!loadingPosts && !error && posts.map((post) => (
                    <div key={post.id} className="transition-transform duration-300 hover:-translate-y-1">
                      <BlogPostCard
                        post={post}
                        variant="compact"
                        showExcerpt={false}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MegaMenu;
