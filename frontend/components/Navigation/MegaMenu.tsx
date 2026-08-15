import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import SafeImage from '@/components/UI/SafeImage';
import { getPublicImageUrl } from '@/helpers/media';
import { Post, Product } from '@/types/types';
import { fetchPosts } from '@/services/api';
import { fetchFeaturedAds, fetchProductBySlug } from '@/services/apiProducts';
import BlogPostCard from '@/components/UI/Cards/BlogPostCard';

import { MegaMenuImage } from './Navigation';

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
}

const MegaMenu: React.FC<MegaMenuProps> = ({ isOpen, menuItems, label, images, products }) => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [loadingPosts, setLoadingPosts] = useState<boolean>(true);
  const [loadingProducts, setLoadingProducts] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [page] = useState<number>(1);
  const [pageSize] = useState<number>(2);
  const [status] = useState<string>('Published');
  const [filter] = useState<string>('featured');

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
        if (products && products.length > 0) {
          const productPromises = products.map(slug => fetchProductBySlug(slug));
          const fetchedProducts = await Promise.all(productPromises);
          setFeaturedProducts(fetchedProducts.filter(Boolean));
        } else {
          const data = await fetchFeaturedAds();
          if (data && data.length > 0) {
            setFeaturedProducts(data.slice(0, 2));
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

    if (isOpen) {
      loadFeaturedPosts();
      loadFeaturedProducts();
    }
  }, [page, pageSize, status, filter, isOpen, products]);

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
        <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-[#e05c0b]/50 to-transparent opacity-50" />

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
          <div className="flex flex-col lg:flex-row gap-10">
            
            {/* Menu Items Grid */}
            <div className="flex-1 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-x-8 gap-y-10 pr-0 lg:pr-8 lg:border-r border-gray-100/50 dark:border-gray-800/50">
              {menuItems.map((menu, index) => (
                <div key={index} className="flex flex-col">
                  <a
                    href={menu.href}
                    className="group flex items-center gap-2 mb-5"
                  >
                    <span className="font-bold text-gray-900 dark:text-white uppercase tracking-wider text-sm transition-colors group-hover:text-[#e05c0b]">
                      {menu.title}
                    </span>
                    <span className="h-[2px] w-6 bg-[#e05c0b] rounded-full transform origin-left transition-all duration-300 scale-x-0 group-hover:scale-x-100" />
                  </a>
                  
                  <ul className="flex flex-col space-y-3.5">
                    {menu.items.map((item, idx) => (
                      <li key={idx} className="relative">
                        <a
                          className="group/link flex items-center font-medium text-[15px] text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white transition-colors"
                          href={item.href}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <span className="absolute -left-3 opacity-0 text-[#e05c0b] transition-all duration-300 transform -translate-x-2 group-hover/link:opacity-100 group-hover/link:translate-x-0 text-xs">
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
              <div className="w-full lg:w-[35%] flex flex-col gap-6">
                {images.map((img, idx) => (
                  <a 
                    key={idx} 
                    href={img.href} 
                    className="block overflow-hidden rounded-2xl group relative shadow-md shadow-black/5 border border-white/20"
                  >
                    <SafeImage
                      imagePath={img.url} 
                      alt={img.alt} 
                      className="w-full aspect-[16/9] object-cover transition-transform duration-700 ease-in-out group-hover:scale-110" 
                      fill
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent opacity-80 group-hover:opacity-90 transition-opacity duration-300" />
                    
                    <div className="absolute bottom-0 left-0 p-6 transform translate-y-2 group-hover:translate-y-0 transition-transform duration-300">
                      <span className="inline-block px-3 py-1 bg-[#e05c0b] text-white text-xs font-bold uppercase tracking-wider rounded-full mb-3 shadow-lg">Featured</span>
                      <h4 className="text-white font-bold text-xl drop-shadow-md">Shop Collection</h4>
                    </div>
                  </a>
                ))}
              </div>
            )}
            
            {/* Custom Hand-Picked Products Section */}
            {products && products.length > 0 && (
              <div className="w-full lg:w-[35%]">


                {loadingProducts && (
                  <div className="grid grid-cols-2 gap-5">
                    {[1, 2].map((i) => (
                      <div key={i} className="animate-pulse bg-gray-50 rounded-2xl p-4 h-48">
                        <div className="h-28 bg-gray-200 rounded-xl mb-3" />
                        <div className="h-4 bg-gray-200 rounded w-3/4 mb-2" />
                        <div className="h-3 bg-gray-200 rounded w-1/2" />
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-5">
                  {!loadingProducts && featuredProducts.map((product) => (
                    <Link href={`/shop/${product.slug}`} key={product.id} className="group flex flex-col gap-3 rounded-2xl transition-all duration-300">
                      <div className="w-full aspect-square rounded-2xl overflow-hidden bg-gray-100 dark:bg-neutral-800 relative shadow-sm border border-black/5 dark:border-white/5">
                        {product.images && product.images.length > 0 ? (
                           <SafeImage
                             images={[{ image_path: getPublicImageUrl('products', product.id, product.images[0].image_path) }]}
                             alt={product.title}
                             fill
                             className="object-cover group-hover:scale-110 transition-transform duration-700 ease-out"
                           />
                        ) : (
                           <div className="w-full h-full flex items-center justify-center text-gray-400">★</div>
                        )}
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors duration-300"></div>
                      </div>
                      <div className="flex flex-col">
                        <h4 className="text-[15px] font-bold text-gray-900 dark:text-white truncate group-hover:text-[#e05c0b] transition-colors">{product.title}</h4>
                        <p className="text-[13px] text-gray-500 dark:text-gray-400 mt-0.5 truncate">{product.categories?.[0]?.name || 'Premium Product'}</p>
                        <p className="text-sm font-bold text-[#e05c0b] mt-1">${typeof product.price === 'number' ? product.price.toFixed(2) : product.price}</p>
                      </div>
                    </Link>
                  ))}
                </div>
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
                  <a href="/blog" className="text-sm font-semibold text-[#e05c0b] hover:text-black transition-colors">
                    View All →
                  </a>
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

            {/* Featured Products Section (Fallback) */}
            {(!images || images.length === 0) && (!products || products.length === 0) && (label.toLowerCase() === 'categories' ||
              label.toLowerCase() === 'product types' ||
              label.toLowerCase() === 'new collection') && (
              <div className="w-full lg:w-[35%]">


                {loadingProducts && (
                  <div className="grid grid-cols-2 gap-5">
                    {[1, 2].map((i) => (
                      <div key={i} className="animate-pulse bg-gray-50 rounded-2xl p-4 h-48"></div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-5">
                  {!loadingProducts && !error && featuredProducts.map((product) => (
                    <Link href={`/shop/${product.slug}`} key={product.id} className="group flex flex-col gap-3 rounded-2xl transition-all duration-300">
                      <div className="w-full aspect-square rounded-2xl overflow-hidden bg-gray-100 dark:bg-neutral-800 relative shadow-sm border border-black/5 dark:border-white/5">
                        {product.images && product.images.length > 0 ? (
                           <SafeImage
                             images={[{ image_path: getPublicImageUrl('products', product.id, product.images[0].image_path) }]}
                             alt={product.title}
                             fill
                             className="object-cover group-hover:scale-110 transition-transform duration-700 ease-out"
                           />
                        ) : (
                           <div className="w-full h-full flex items-center justify-center text-gray-400">★</div>
                        )}
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors duration-300"></div>
                      </div>
                      <div className="flex flex-col">
                        <h4 className="text-[15px] font-bold text-gray-900 dark:text-white truncate group-hover:text-[#e05c0b] transition-colors">{product.title}</h4>
                        <p className="text-[13px] text-gray-500 dark:text-gray-400 mt-0.5 truncate">{product.categories?.[0]?.name || 'Premium Product'}</p>
                        <p className="text-sm font-bold text-[#e05c0b] mt-1">${typeof product.price === 'number' ? product.price.toFixed(2) : product.price}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
            
          </div>
        </div>
      </div>
    </div>
  );
};

export default MegaMenu;
