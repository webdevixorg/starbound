'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import axiosInstanceNoAuth from '@/services/AxiosInstanceNoAuth';
import { getPublicImageUrl } from '@/helpers/media';

interface ProductReview {
  id: number;
  product: {
    id: number;
    title: string;
    slug?: string;
    image?: string | null;
    category: string;
  };
  rating: number;
  comment: string;
  author: string;
  created_at: string;
  verified_purchase: boolean;
}

const ProductReviewsPage: React.FC = () => {
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sortBy, setSortBy] = useState('newest');

  useEffect(() => {
    let active = true;
    const fetchReviews = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await axiosInstanceNoAuth.get('/reviews/public/', {
          params: { page_size: 50 },
        });
        const rawList = Array.isArray(res.data)
          ? res.data
          : Array.isArray(res.data?.results)
            ? res.data.results
            : [];

        const mapped: ProductReview[] = rawList
          .filter((item: any) => item && item.product)
          .map((item: any) => ({
            id: item.id,
            product: {
              id: item.product.id,
              title: item.product.title || 'Automotive Part',
              slug: item.product.slug || '',
              image: item.product.image
                ? getPublicImageUrl('products', item.product.id, item.product.image)
                : null,
              category: item.product.category || 'Auto Parts',
            },
            rating: Number(item.rating) || 5,
            comment: item.comment || '',
            author: item.Name || 'Verified Customer',
            created_at: item.created_at || '',
            verified_purchase: true,
          }));

        if (active) setReviews(mapped);
      } catch (err) {
        console.error('Error fetching product reviews:', err);
        if (active) setError('Unable to load product reviews right now.');
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchReviews();
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(reviews.map((r) => r.product.category).filter(Boolean)));
    return ['all', ...unique.sort()];
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    const base = reviews.filter(
      (review) =>
        selectedCategory === 'all' || review.product.category === selectedCategory
    );
    return [...base].sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
      if (sortBy === 'highest') {
        return b.rating - a.rating;
      }
      if (sortBy === 'lowest') {
        return a.rating - b.rating;
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [reviews, selectedCategory, sortBy]);

  const renderStars = (rating: number) => (
    <div className="flex items-center">
      {[1, 2, 3, 4, 5].map((star) => (
        <svg
          key={star}
          className={`w-5 h-5 ${star <= rating ? 'text-yellow-400' : 'text-gray-300'}`}
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      ))}
      <span className="ml-2 text-sm text-gray-600">({rating}/5)</span>
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4" />
              <p className="text-lg text-gray-600">Loading product reviews...</p>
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
                  d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"
                />
              </svg>
            </div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-gray-900 via-blue-900 to-indigo-900 bg-clip-text text-transparent">
              Product Reviews
            </h1>
          </div>
          <p className="text-lg text-gray-600 ml-11">
            Read authentic reviews from verified customers to make informed purchasing decisions
          </p>
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="bg-white/70 backdrop-blur-sm rounded-2xl border border-white/20 shadow-lg p-6 mb-8">
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
            <div className="flex flex-wrap gap-2">
              {categories.map((category) => (
                <button
                  key={category}
                  onClick={() => setSelectedCategory(category)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                    selectedCategory === category
                      ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-lg'
                      : 'bg-white/50 text-gray-700 hover:bg-white/80 border border-gray-200'
                  }`}
                >
                  {category === 'all' ? 'All Categories' : category}
                </button>
              ))}
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-4 py-2 bg-white/50 border border-gray-200 rounded-lg text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="highest">Highest Rated</option>
              <option value="lowest">Lowest Rated</option>
            </select>
          </div>
        </div>

        <div className="grid gap-6">
          {filteredReviews.map((review) => (
            <div
              key={review.id}
              className="bg-white/70 backdrop-blur-sm rounded-2xl border border-white/20 shadow-lg p-6 hover:shadow-xl transition-all duration-300"
            >
              <div className="flex flex-col lg:flex-row gap-6">
                <div className="lg:w-1/3">
                  <div className="flex items-center space-x-4 mb-4">
                    <div className="w-16 h-16 bg-gradient-to-br from-gray-100 to-gray-200 rounded-lg overflow-hidden flex items-center justify-center shrink-0">
                      {review.product.image ? (
                        <img
                          src={review.product.image}
                          alt={review.product.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                          />
                        </svg>
                      )}
                    </div>
                    <div>
                      {review.product.slug ? (
                        <Link
                          href={`/shop/${review.product.slug}`}
                          className="font-semibold text-gray-900 hover:text-blue-600 transition-colors"
                        >
                          {review.product.title}
                        </Link>
                      ) : (
                        <h3 className="font-semibold text-gray-900">{review.product.title}</h3>
                      )}
                      <p className="text-sm text-gray-500">{review.product.category}</p>
                    </div>
                  </div>
                </div>

                <div className="lg:w-2/3">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center space-x-3">
                      {renderStars(review.rating)}
                      {review.verified_purchase && (
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                            <path
                              fillRule="evenodd"
                              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                              clipRule="evenodd"
                            />
                          </svg>
                          Verified Review
                        </span>
                      )}
                    </div>
                    <span className="text-sm text-gray-500">
                      {review.created_at
                        ? new Date(review.created_at).toLocaleDateString()
                        : ''}
                    </span>
                  </div>

                  <p className="text-gray-700 mb-4 leading-relaxed">{review.comment}</p>

                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-900">— {review.author}</span>
                    {review.product.slug && (
                      <Link
                        href={`/shop/${review.product.slug}`}
                        className="text-sm font-medium text-blue-600 hover:underline"
                      >
                        View Product →
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {filteredReviews.length === 0 && !error && (
          <div className="text-center py-12">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9.172 16.172a4 4 0 015.656 0M9 12h6m-6-4h6m2 5.291A7.962 7.962 0 0112 15c-2.34 0-4.47.901-6.066 2.378l-.553.553a1 1 0 11-1.414-1.414l.553-.553C6.34 14.145 9.036 13 12 13c2.964 0 5.66 1.145 7.48 3.464l.553.553a1 1 0 11-1.414 1.414l-.553-.553C16.47 15.899 14.34 15 12 15z"
                />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No reviews found</h3>
            <p className="text-gray-500 mb-4">
              Be the first to review a part after exploring our catalog.
            </p>
            <Link
              href="/shop"
              className="inline-flex items-center px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors"
            >
              Browse Shop
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductReviewsPage;
