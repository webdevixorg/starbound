import React, { useEffect, useState } from 'react';
import BlogPostCard from '@/components/UI/Cards/BlogPostCard';
import FeaturedProductCard from '@/components/UI/Cards/FeaturedProductCard';
import { Post, Product } from '@/types/types';
import { fetchPosts } from '@/services/api';
import { fetchFeaturedAds, fetchProductBySlug } from '@/services/apiProducts';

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
        // Handle both paginated response and direct array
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
          // Load hand-picked products
          const productPromises = products.map(slug => fetchProductBySlug(slug));
          const fetchedProducts = await Promise.all(productPromises);
          setFeaturedProducts(fetchedProducts.filter(Boolean));
        } else {
          // Load fallback featured products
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
      className={`${
        isOpen ? 'block' : 'invisible'
      } sub-menu absolute inset-x-0 transform z-[100]`}
    >
      <div className="bg-white dark:bg-neutral-900 shadow-lg">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8">
          <div className="flex text-sm border-slate-200 dark:border-slate-700 py-6">
            {/* Menu Items */}
            <div className="flex-1 grid grid-cols-4 gap-6 pr-6 xl:pr-8">
              {menuItems.map((menu, index) => (
                <div key={index} className="mb-4">
                  <a
                    href={menu.href}
                    className="font-bold text-slate-900 dark:text-neutral-200"
                  >
                    {menu.title}
                  </a>
                  <ul className="grid mt-4">
                    {menu.items.map((item, idx) => (
                      <li key={idx}>
                        <a
                          className="font-normal text-slate-600 hover:text-black dark:text-slate-400 dark:hover:text-white transition-colors"
                          href={item.href}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {item.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {/* Custom Promotional Images Section */}
            {images && images.length > 0 && (
              <div className="w-[40%] flex flex-col gap-6 pl-4 mb-6">
                {images.map((img, idx) => (
                  <a key={idx} href={img.href} className="block overflow-hidden rounded-xl group relative shadow-sm border border-gray-100 dark:border-gray-800">
                    <img 
                      src={img.url} 
                      alt={img.alt} 
                      className="w-full h-auto object-cover transition-transform duration-500 group-hover:scale-105" 
                    />
                    <div className="absolute inset-0 bg-black/5 group-hover:bg-transparent transition-colors duration-300"></div>
                  </a>
                ))}
              </div>
            )}
            
            {/* Custom Hand-Picked Products Section */}
            {products && products.length > 0 && (
              <div className="w-[40%] pl-4">
                <div className="mb-4">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-neutral-200">
                    Featured Products
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-neutral-400">
                    Check out our top picks for you
                  </p>
                </div>
                
                {loadingProducts && (
                  <div className="grid grid-cols-2 gap-4">
                    {[1, 2].map((i) => (
                      <div key={i} className="animate-pulse">
                        <div className="h-32 bg-gray-200 rounded-lg mb-2"></div>
                        <div className="h-4 bg-gray-200 rounded w-3/4 mb-1"></div>
                        <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  {!loadingProducts &&
                    featuredProducts.map((product) => (
                      <FeaturedProductCard
                        key={product.id}
                        product={product}
                        variant="compact"
                        showPrice={true}
                        showCategory={true}
                      />
                    ))}
                </div>
              </div>
            )}

            {/* Blog Posts Section (Fallback) */}
            {(!images || images.length === 0) && (!products || products.length === 0) && label.toLowerCase() === 'blog' && (
              <div className="w-[40%]">
                <div className="mb-4">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-neutral-200">
                    Featured Posts
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-neutral-400">
                    Stay updated with our recent articles
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  {loadingPosts && (
                    <div className="col-span-full">
                      <div className="animate-pulse space-y-4">
                        <div className="h-32 bg-gray-200 rounded-lg"></div>
                        <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                        <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                      </div>
                    </div>
                  )}

                  {error && !loadingPosts && (
                    <div className="col-span-full">
                      <p className="text-red-600 text-sm">{error}</p>
                    </div>
                  )}

                  {!loadingPosts &&
                    !error &&
                    posts.map((post) => (
                      <BlogPostCard
                        key={post.id}
                        post={post}
                        variant="compact"
                        showExcerpt={true}
                        excerptLength={100}
                      />
                    ))}
                </div>
              </div>
            )}

            {/* Featured Products Section (Fallback) */}
            {(!images || images.length === 0) && (!products || products.length === 0) && (label.toLowerCase() === 'categories' ||
              label.toLowerCase() === 'product types' ||
              label.toLowerCase() === 'new collection') && (
              <div className="w-[40%]">
                <div className="mb-4">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-neutral-200">
                    Featured Products
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-neutral-400">
                    Check out our top picks
                  </p>
                </div>

                {loadingProducts && (
                  <div className="grid grid-cols-2 gap-4">
                    {[1, 2].map((i) => (
                      <div key={i} className="animate-pulse">
                        <div className="h-32 bg-gray-200 rounded-lg mb-2"></div>
                        <div className="h-4 bg-gray-200 rounded w-3/4 mb-1"></div>
                        <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                      </div>
                    ))}
                  </div>
                )}

                {error && !loadingProducts && (
                  <p className="text-red-600 text-sm">{error}</p>
                )}

                <div className="grid grid-cols-2 gap-4">
                  {!loadingProducts &&
                    !error &&
                    featuredProducts.map((product) => (
                      <FeaturedProductCard
                        key={product.id}
                        product={product}
                        variant="compact"
                        showPrice={true}
                        showCategory={true}
                      />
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
