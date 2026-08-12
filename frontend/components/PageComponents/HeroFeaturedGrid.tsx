'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import SafeImage from '../UI/SafeImage';
import { fetchPosts } from '@/services/api';
import { Post } from '@/types/types';
import { getOptimizedImageUrl } from '@/services/images';
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';
import { SkeletonWrapper } from '../UI/SkeletonWrapper';

const HeroFeaturedGrid: React.FC<{ filter: string; count: number }> = ({
  filter,
  count,
}) => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loadingPosts, setLoadingPosts] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadPosts = async () => {
      try {
        setLoadingPosts(true);
        setError(null);
        const data = await fetchPosts(1, count, filter, 'post');
        setPosts(data.results.slice(0, count));
      } catch (error) {
        console.error('Error fetching posts:', error);
        setError('Failed to load posts. Please try again later.');
        setPosts([]);
      } finally {
        setLoadingPosts(false);
      }
    };

    loadPosts();
  }, [filter, count]);

  return (
    <SkeletonWrapper isLoading={loadingPosts} skeleton={<HeroSkeleton />}>
      {(!error && posts.length > 0) ? (
        <div className="container mx-auto px-4">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 h-auto md:h-[600px]">
        {/* Main Large Banner Tile */}
        <div className="md:col-span-8 relative group overflow-hidden rounded-3xl shadow-2xl min-h-[400px]">
          <link rel="preload" href="/images/banner/au_slide_3.jpg" as="image" />
          <img
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-[6000ms] ease-out group-hover:scale-105"
            src="/images/banner/au_slide_3.jpg"
            alt="Hero Banner"
            fetchPriority="high"
            loading="eager"
          />
          <div className="absolute inset-0 bg-gradient-to-tr from-black/85 via-black/40 to-transparent flex flex-col items-start justify-center p-8 md:p-16 text-white z-10">
            <div className="text-left max-w-xl">
              <span className="text-[10px] md:text-xs font-black uppercase text-red-500 tracking-[0.3em] mb-4 block">
                Performance Focus
              </span>
              <h2 className="text-fluid-hero-title font-black uppercase leading-[1.1] mb-6 tracking-tighter text-white">
                Save up to <br />
                <span className="text-red-500">50%</span> off
              </h2>
              <p className="text-fluid-hero-desc text-zinc-300 mb-10 max-w-sm font-medium leading-relaxed opacity-95">
                Equip your garage with professional-grade automotive tools, designed for precision and durability.
              </p>
              <Link
                href="/shop"
                className="inline-flex items-center gap-3 px-8 py-3.5 md:px-10 md:py-4.5 bg-red-600 text-white font-bold uppercase text-xs tracking-[0.2em] rounded-full shadow-lg shadow-red-600/20 hover:bg-white hover:text-black transition-all duration-300 hover:scale-105 group/btn"
              >
                shop now
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="10"
                  height="16"
                  viewBox="0 0 8 13"
                  fill="none"
                  className="transition-transform group-hover/btn:translate-x-2"
                >
                  <path
                    d="M7.46484 6.28516C7.72005 6.59505 7.72005 6.90495 7.46484 7.21484L2.21484 12.4648C1.90495 12.7201 1.59505 12.7201 1.28516 12.4648C1.02995 12.1549 1.02995 11.8451 1.28516 11.5352L6.07031 6.75L1.28516 1.96484C1.02995 1.65495 1.02995 1.34505 1.28516 1.03516C1.59505 0.779948 1.90495 0.779948 2.21484 1.03516L7.46484 6.28516Z"
                    fill="currentColor"
                  ></path>
                </svg>
              </Link>
            </div>
          </div>
        </div>

        {/* Side Posts Grid - "Others" */}
        <div className="md:col-span-4 grid grid-cols-1 gap-6 h-full">
          {posts.slice(0, 2).map((post) => (
            <div
              key={post.id}
              className="relative group overflow-hidden rounded-3xl shadow-xl h-full min-h-[250px]"
            >
              <SafeImage
                alt={post.title}
                className="object-cover w-full h-full transition-transform duration-700 ease-out group-hover:scale-105"
                images={[
                  {
                    image_path: getOptimizedImageUrl(
                      post.images?.[0]?.image_path || '',
                      'medium',
                      'post',
                      post.id
                    ),
                  },
                ]}
                fill
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent flex flex-col justify-end p-4 md:p-6">
                <div className="bg-black/35 backdrop-blur-md border border-white/10 rounded-2xl p-5 transform translate-y-3 group-hover:translate-y-0 opacity-95 group-hover:opacity-100 transition-all duration-500">
                  {post.categories?.[0] && (
                    <span className="text-[9px] font-black uppercase text-red-500 tracking-[0.2em] mb-1.5 block">
                      {post.categories[0].name}
                    </span>
                  )}
                  <Link href={`/posts/${post.slug}`}>
                    <h3 className="text-sm md:text-base font-extrabold text-white mb-3 line-clamp-2 hover:text-red-500 transition-colors leading-snug">
                      {post.title}
                    </h3>
                  </Link>
                  <Link
                    href={`/posts/${post.slug}`}
                    className="text-white/80 text-[10px] font-bold uppercase tracking-widest hover:text-white transition-colors flex items-center gap-2 group/read"
                  >
                    Read Story
                    <svg
                      className="w-3 h-3 transition-transform group-hover/read:translate-x-1"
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
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      </div>
      ) : <div />}
    </SkeletonWrapper>
  );
};

const HeroSkeleton: React.FC = () => (
  <div className="container mx-auto px-4">
    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 h-auto md:h-[600px]">
      <div className="md:col-span-8 rounded-3xl overflow-hidden min-h-[400px]">
        <Skeleton height="100%" />
      </div>
      <div className="md:col-span-4 grid gap-6">
        <Skeleton count={2} height="100%" />
      </div>
    </div>
  </div>
);

export default HeroFeaturedGrid;
