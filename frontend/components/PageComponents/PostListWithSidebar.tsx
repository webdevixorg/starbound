'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import SafeImage from '../UI/SafeImage';
import HtmlContent from '@/helpers/content';
import { getPublicImageUrl } from '@/helpers/media';

import { Post } from '@/types/types';
import { fetchPostsByCategory } from '@/services/api';
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';

const PostListWithSidebar: React.FC<{
  categoryId: number;
  count: number;
  title?: string;
  viewAllLink?: string;
}> = ({ categoryId, count, title = 'Post List', viewAllLink = '/posts' }) => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loadingPosts, setLoadingPosts] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Ensure viewAllLink is never undefined
  const safeViewAllLink = viewAllLink || '/posts';

  useEffect(() => {
    const loadPosts = async () => {
      try {
        setLoadingPosts(true);
        setError(null);
        const data = await fetchPostsByCategory(categoryId, count);
        setPosts(data.results || []);
      } catch (error) {
        console.error('Error fetching posts:', error);
        setError('Failed to load posts. Please try again later.');
        setPosts([]);
      } finally {
        setLoadingPosts(false);
      }
    };

    loadPosts();
  }, [categoryId, count]);

  const popularPosts = posts
    .filter(
      (post) =>
        post.categories &&
        post.categories.length > 0 &&
        post.categories[0].slug === 'web-development'
    )
    .map((news) => news);

  return (
    <div className="container mx-auto px-4 flex flex-row flex-wrap">
      <div className="flex-shrink max-w-full w-full lg:w-2/3 order-first lg:pr-8 lg:pb-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6 pb-6 border-b border-gray-100">
          <div>
            <span className="text-[10px] md:text-xs font-black uppercase text-red-600 tracking-[0.25em] mb-2 block">
              Knowledge Base
            </span>
            <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 tracking-tight uppercase">
              {title}
            </h2>
            <div className="w-12 h-1 bg-red-600 mt-3 rounded-full"></div>
          </div>
          {!loadingPosts && posts.length > 0 && (
            <Link
              className="text-gray-900 font-bold uppercase text-xs tracking-widest flex items-center gap-2 hover:text-red-600 transition-colors group"
              href={safeViewAllLink}
            >
              View All
              <svg
                className="w-4 h-4 transition-transform group-hover:translate-x-1"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={3}
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </Link>
          )}
        </div>

        {/* Loading State */}
        {loadingPosts && (
          <div>
            {/* Header Skeleton */}
            <div className="border-b flex justify-between items-end mb-8 pb-6">
              <Skeleton height={32} width={200} />
              <Skeleton height={16} width={80} />
            </div>
            {/* Posts Grid Skeletons */}
            <div className="flex flex-row flex-wrap">
              {[...Array(count)].map((_, index) => (
                <div key={index} className="group w-full px-3 mb-8">
                  <div className="flex flex-col sm:flex-row max-w-full w-full pb-3 pt-3 sm:pt-0 border-b-2 sm:border-b-0 border-dotted border-gray-100">
                    <div
                      className="relative overflow-hidden flex-shrink-0"
                      style={{ height: '250px', width: '300px' }}
                    >
                      <Skeleton height="100%" width="100%" />
                    </div>
                    <div className="flex-grow sm:pl-6 sm:mt-0 space-y-2">
                      <Skeleton width="60%" height={16} />
                      <Skeleton count={2} height={24} />
                      <Skeleton width="80%" height={16} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Error State */}
        {error && !loadingPosts && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
            <div className="flex items-center justify-center mb-3">
              <svg
                className="w-8 h-8 text-red-500"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.118 16.5c-.77.833.192 2.5 1.732 2.5z"
                />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-red-800 mb-2">
              Unable to Load Posts
            </h3>
            <p className="text-red-600 mb-4">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors text-sm font-medium"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Empty State */}
        {!loadingPosts && !error && posts.length === 0 && (
          <div className="text-center py-12">
            <div className="flex items-center justify-center mb-4">
              <svg
                className="w-12 h-12 text-gray-300"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No Posts Found
            </h3>
            <p className="text-gray-500 mb-4">
              There are currently no posts in this category.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors text-sm font-medium"
            >
              Refresh
            </button>
          </div>
        )}
        {/* Posts Content */}
        {!loadingPosts && !error && posts.length > 0 && (
          <div className="flex flex-row flex-wrap">
            {posts.map((post) => (
              <div
                key={post.id}
                className="group cursor-pointer w-full px-3 mb-8"
              >
                <div
                  key={post.id}
                  className="flex flex-col sm:flex-row max-w-full w-full pb-3 pt-3 sm:pt-0 border-b-2 sm:border-b-0 border-dotted border-gray-100"
                >
                  <div
                    className="relative overflow-hidden bg-gray-100 dark:bg-gray-800 flex-shrink-0"
                    style={{ height: '250px', width: '300px' }} // Set a fixed height and width for consistency
                  >
                    <a
                      href={`posts/${post.slug}`}
                      className="h-full w-full block"
                    >
                      <SafeImage
                        alt={post.title}
                        className="h-full w-full object-cover transition-transform duration-500 ease-in-out transform hover:scale-110"
                        sizes="(max-width: 768px) 30vw, 33vw"
                        images={[
                          {
                            image_path: getPublicImageUrl(
                              'posts',
                              post.id,
                              post.images?.[0]?.image_path
                            ),
                          },
                        ]}
                        fill
                        width={400} // or your preferred width
                        height={300} // or your preferred height
                      />
                    </a>
                  </div>
                  <div className="flex-grow sm:pl-6 sm:mt-0">
                    <div className="text-gray-600 dark:text-gray-400 mb-4">
                      {post.categories && post.categories.length > 0 ? (
                        post.categories.map((category, index) => (
                          <span
                            key={`${post.id}-category-${category.id}-${index}`}
                            className="inline-block text-xs font-medium tracking-wider uppercase text-blue-600"
                          >
                            {category.name}
                          </span>
                        ))
                      ) : (
                        <span className="inline-block text-xs font-medium tracking-wider uppercase text-gray-600">
                          No categories available
                        </span>
                      )}
                    </div>
                    <Link href={`/posts/${post.slug}`}>
                      <h2 className="text-2xl font-bold capitalize text-gray-800 dark:text-white mb-3">
                        {post.title}
                      </h2>
                    </Link>
                    <div className="mt-2 line-clamp-3 text-sm text-gray-500 dark:text-gray-400">
                      <HtmlContent htmlContent={post.description} />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {/* Sidebar - Only show when posts are loaded and available */}
      {!loadingPosts && !error && posts.length > 0 && (
        <div className="flex-shrink max-w-full w-full lg:w-1/3">
          <div className="w-full bg-white mb-6">
            <div className="p-4 bg-gray-100">
              <h2 className="text-lg font-bold">Most Popular</h2>
            </div>
            <ul className="post-number">
              {popularPosts.length > 0 ? (
                popularPosts.map((post, index) => (
                  <li
                    key={index}
                    className="border-b border-gray-100 hover:bg-gray-50"
                  >
                    <a
                      className="text-sm font-semibold px-6 py-3 flex flex-row items-center"
                      href={`posts/${post.slug}`}
                    >
                      {post.title}
                    </a>
                  </li>
                ))
              ) : (
                <li className="px-6 py-4 text-sm text-gray-500">
                  No popular posts available
                </li>
              )}
            </ul>
          </div>
          <div className="text-sm sticky top-24">
            <div
              id="block-banner_grid_sidebar"
              className="relative group rounded-[2.5rem] overflow-hidden shadow-2xl min-h-[500px] border border-gray-100 bg-black"
            >
              <div className="banner-content has-overlay h-full absolute inset-0">
                <div className="banner-image h-full w-full">
                  <img
                    className="banner-list-image w-full h-full object-cover transition-transform duration-[1.5s] group-hover:scale-110 opacity-80"
                    loading="lazy"
                    alt="Promotion"
                    src="/images/banner/au_collec_img_3.jpg"
                  />
                </div>
                {/* Advanced Gradient Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent z-10" />

                {/* Decorative Elements */}
                <div className="absolute top-8 left-8 z-20">
                  <span className="px-4 py-1.5 bg-red-600 text-white text-[10px] font-black uppercase tracking-[0.25em] rounded-full shadow-2xl animate-pulse">
                    Flash Deal
                  </span>
                </div>

                <div className="absolute inset-0 flex flex-col items-start justify-end p-10 text-white z-20">
                  <div className="text-left w-full transform transition-all duration-700 group-hover:-translate-y-3">
                    <h2 className="text-5xl font-black uppercase leading-[0.85] mb-6 tracking-tighter">
                      Save <br />
                      <span className="text-red-500 block mt-2 text-6xl">
                        50%
                      </span>
                      <span className="text-xl font-light lowercase italic tracking-normal opacity-70 block mt-1 ml-1">
                        Limited time discount
                      </span>
                    </h2>
                    <p className="text-xs text-gray-300 mb-10 font-semibold max-w-[180px] leading-relaxed border-l-2 border-red-600 pl-4 uppercase tracking-widest">
                      Quality Gear <br /> Pure Performance
                    </p>
                    <Link
                      href="/shop"
                      className="inline-flex items-center gap-4 px-10 py-5 bg-white text-black font-black uppercase text-[11px] rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.3)] transition-all duration-500 hover:bg-red-600 hover:text-white group/btn hover:scale-105"
                    >
                      <span>Explore Shop</span>
                      <div className="p-1.5 rounded-full bg-black/5 group-hover/btn:bg-white/20 transition-colors">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="12"
                          height="12"
                          viewBox="0 0 8 13"
                          fill="none"
                          className="transition-transform group-hover/btn:translate-x-1"
                        >
                          <path
                            d="M7.46484 6.28516C7.72005 6.59505 7.72005 6.90495 7.46484 7.21484L2.21484 12.4648C1.90495 12.7201 1.59505 12.7201 1.28516 12.4648C1.02995 12.1549 1.02995 11.8451 1.28516 11.5352L6.07031 6.75L1.28516 1.96484C1.02995 1.65495 1.02995 1.34505 1.28516 1.03516C1.59505 0.779948 1.90495 0.779948 2.21484 1.03516L7.46484 6.28516Z"
                            fill="currentColor"
                          ></path>
                        </svg>
                      </div>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PostListWithSidebar;
