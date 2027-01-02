'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import axiosInstanceNoAuth from '@/services/AxiosInstanceNoAuth';
import { getPublicImageUrl } from '@/helpers/media';

interface HowToGuide {
  id: number;
  slug: string;
  title: string;
  description: string;
  category: string;
  thumbnail: string | null;
  video_url: string | null;
  views: number;
  created_at: string;
  author: string;
}

function stripHtml(html: string): string {
  return (html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function extractVideoUrl(html: string): string | null {
  const match = (html || '').match(
    /https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/|vimeo\.com\/)[^\s"'<>]+/i
  );
  return match ? match[0] : null;
}

const HowToVideosPage: React.FC = () => {
  const [guides, setGuides] = useState<HowToGuide[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    let active = true;
    const fetchGuides = async () => {
      try {
        setLoading(true);
        setError(null);
        const [postsRes, catsRes] = await Promise.all([
          axiosInstanceNoAuth.get('/posts/f/', { params: { page_size: 50 } }),
          axiosInstanceNoAuth.get('/categories/', { params: { page_size: 100 } }).catch(() => ({ data: [] })),
        ]);

        const catRaw = Array.isArray(catsRes.data)
          ? catsRes.data
          : Array.isArray(catsRes.data?.results)
            ? catsRes.data.results
            : [];
        const categoryNameById = new Map<number, string>();
        for (const c of catRaw) {
          if (c?.id && c?.name) categoryNameById.set(c.id, c.name);
        }

        const rawPosts = Array.isArray(postsRes.data)
          ? postsRes.data
          : Array.isArray(postsRes.data?.results)
            ? postsRes.data.results
            : [];

        const mapped: HowToGuide[] = rawPosts.map((post: any) => {
          const firstCatId = Array.isArray(post.categories) ? post.categories[0] : null;
          const catName =
            typeof firstCatId === 'object' && firstCatId?.name
              ? firstCatId.name
              : typeof firstCatId === 'number'
                ? categoryNameById.get(firstCatId) || 'Automotive Guide'
                : 'Automotive Guide';
          const firstImg = Array.isArray(post.images) && post.images[0]?.image_path
            ? getPublicImageUrl('posts', post.id, post.images[0].image_path)
            : null;
          const authorObj = post.author || {};
          const authorName =
            [authorObj.first_name, authorObj.last_name].filter(Boolean).join(' ').trim() ||
            authorObj.username ||
            'Logivis Technical Team';

          return {
            id: post.id,
            slug: post.slug || String(post.id),
            title: post.title || 'Untitled Guide',
            description: stripHtml(post.description || ''),
            category: catName,
            thumbnail: firstImg,
            video_url: extractVideoUrl(post.description || ''),
            views: Number(post.aggregated_visitor_counts?.total_visits || 0),
            created_at: post.created_at || '',
            author: authorName,
          };
        });

        if (active) setGuides(mapped);
      } catch (err) {
        console.error('Error fetching how-to guides:', err);
        if (active) setError('Unable to load tutorials and video guides right now.');
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchGuides();
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(guides.map((g) => g.category).filter(Boolean)));
    return ['all', ...unique.sort()];
  }, [guides]);

  const filteredGuides = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return guides.filter((guide) => {
      const matchesCategory =
        selectedCategory === 'all' || guide.category === selectedCategory;
      const matchesSearch =
        !q ||
        guide.title.toLowerCase().includes(q) ||
        guide.description.toLowerCase().includes(q) ||
        guide.category.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [guides, selectedCategory, searchTerm]);

  const formatViews = (views: number) => {
    if (views >= 1000000) return `${(views / 1000000).toFixed(1)}M`;
    if (views >= 1000) return `${(views / 1000).toFixed(1)}K`;
    return views.toString();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4" />
              <p className="text-lg text-gray-600">Loading how-to guides...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-10">
          <div className="flex items-center space-x-3 mb-4">
            <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-lg">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                />
              </svg>
            </div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-gray-900 via-blue-900 to-indigo-900 bg-clip-text text-transparent">
              How-To Videos &amp; Guides
            </h1>
          </div>
          <p className="text-lg text-gray-600 ml-11">
            Learn from expert tutorials, installation walkthroughs, and step-by-step guides
          </p>
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="bg-white/70 backdrop-blur-sm rounded-2xl border border-white/20 shadow-lg p-6 mb-8">
          <div className="flex flex-col gap-4">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
              </div>
              <input
                type="text"
                placeholder="Search tutorials, installation guides, or topics..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="block w-full pl-10 pr-3 py-3 border border-gray-200 rounded-lg bg-white/50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div className="flex flex-wrap gap-2 items-center">
              <span className="text-sm font-medium text-gray-700 py-2">Categories:</span>
              {categories.map((category) => (
                <button
                  key={category}
                  onClick={() => setSelectedCategory(category)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                    selectedCategory === category
                      ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-lg'
                      : 'bg-white/50 text-gray-700 hover:bg-white/80 border border-gray-200'
                  }`}
                >
                  {category === 'all' ? 'All' : category}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredGuides.map((guide) => (
            <Link
              key={guide.id}
              href={`/posts/${guide.slug}`}
              className="bg-white/70 backdrop-blur-sm rounded-2xl border border-white/20 shadow-lg overflow-hidden hover:shadow-xl transition-all duration-300 group flex flex-col"
            >
              <div className="relative aspect-video bg-gradient-to-br from-slate-800 to-slate-900 overflow-hidden">
                {guide.thumbnail ? (
                  <img
                    src={guide.thumbnail}
                    alt={guide.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : null}
                <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                  <div className="w-14 h-14 bg-blue-600/90 rounded-full flex items-center justify-center group-hover:bg-blue-700 group-hover:scale-105 transition-all duration-200 shadow-lg">
                    <svg className="w-7 h-7 text-white ml-0.5" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M6.3 2.841A1.5 1.5 0 004 4.11V15.89a1.5 1.5 0 002.3 1.269l9.344-5.89a1.5 1.5 0 000-2.538L6.3 2.84z" />
                    </svg>
                  </div>
                </div>
                {guide.video_url && (
                  <span className="absolute top-2 left-2 px-2 py-1 rounded text-xs font-medium bg-red-600 text-white">
                    Video Embedded
                  </span>
                )}
              </div>

              <div className="p-6 flex-1 flex flex-col">
                <h3 className="font-semibold text-gray-900 line-clamp-2 leading-tight group-hover:text-blue-600 transition-colors duration-200 mb-2">
                  {guide.title}
                </h3>

                <p className="text-gray-600 text-sm mb-4 line-clamp-2 flex-1">
                  {guide.description || 'Step-by-step automotive installation and maintenance guide.'}
                </p>

                <div className="flex items-center justify-between text-sm text-gray-500 mb-3">
                  <span>{guide.author}</span>
                  <span>{formatViews(guide.views)} views</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs bg-blue-100 text-blue-800 px-2.5 py-1 rounded font-medium">
                    {guide.category}
                  </span>
                  <span className="text-xs text-gray-500">
                    {guide.created_at ? new Date(guide.created_at).toLocaleDateString() : ''}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>

        {filteredGuides.length === 0 && !error && (
          <div className="text-center py-12">
            <h3 className="text-lg font-medium text-gray-900 mb-2">No guides found</h3>
            <p className="text-gray-500 mb-4">
              Try adjusting your search terms or browse our full automotive knowledge base.
            </p>
            <div className="flex justify-center gap-3">
              <Link
                href="/posts"
                className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors"
              >
                Browse Articles
              </Link>
              <Link
                href="/obd-codes"
                className="px-5 py-2.5 rounded-lg bg-white border border-gray-200 text-gray-700 text-sm font-medium hover:bg-gray-50 transition-colors"
              >
                OBD-II Code Lookup
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default HowToVideosPage;
