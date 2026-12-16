'use client';

import React, { useState, useEffect } from 'react';
import NextImage from 'next/image';
import { createReview, fetchReviewsByProductID } from '@/services/apiProducts';
import StarIcon from '@/components/UI/Icons/Star';
import { toast } from 'react-toastify';

// Review type
interface Review {
  id?: number;
  name: string;
  email: string;
  rating: number;
  comment: string;
  product_id?: number;
  created_at?: string;
  profile_image?: string;
}

// Product type
interface Product {
  id: number;
  title: string;
}

// ReviewsList Component
interface ReviewsListProps {
  reviews: Review[];
}

const ReviewsList: React.FC<ReviewsListProps> = ({ reviews }) => {
  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-gray-100 pb-4">
        <h3 className="text-xl font-extrabold text-gray-900 tracking-tight">
          Customer Feedback
        </h3>
        <span className="text-xs uppercase font-bold tracking-wider px-3 py-1 bg-slate-100 text-slate-700 rounded-full">
          {reviews.length} {reviews.length === 1 ? 'Review' : 'Reviews'}
        </span>
      </div>

      {reviews.length > 0 ? (
        <div className="space-y-4">
          {reviews.map((review) => (
            <div
              key={review.id || review.email}
              className="p-6 rounded-2xl bg-white border border-gray-100 shadow-sm flex items-start gap-4 transition-all hover:border-gray-200"
            >
              <div className="w-12 h-12 flex-shrink-0 relative rounded-full overflow-hidden bg-slate-100 ring-2 ring-gray-100">
                <NextImage
                  src={review.profile_image || '/default-profile.jpg'}
                  alt={`${review.name}'s profile`}
                  fill
                  className="rounded-full object-cover"
                  onError={(e) => {
                    const target = e.currentTarget as HTMLImageElement;
                    if (!target.dataset.fallback) {
                      target.src = '/default-profile.jpg';
                      target.dataset.fallback = 'true';
                    }
                  }}
                />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <p className="font-bold text-gray-900 text-base">{review.name}</p>
                  <span className="text-xs text-gray-400 font-medium">
                    {formatDate(review.created_at)}
                  </span>
                </div>

                <div className="flex items-center gap-1 mb-3">
                  {Array.from({ length: 5 }, (_, i) => (
                    <StarIcon key={i} filled={i < review.rating} />
                  ))}
                </div>
                <p className="text-sm text-gray-700 leading-relaxed">{review.comment}</p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="py-12 px-6 rounded-3xl bg-slate-50/70 border border-dashed border-gray-200 text-center flex flex-col items-center justify-center">
          <div className="w-16 h-16 rounded-2xl bg-white shadow-sm flex items-center justify-center text-amber-500 mb-4">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
            </svg>
          </div>
          <h4 className="text-lg font-bold text-gray-900 mb-1">No Reviews Yet</h4>
          <p className="text-sm text-gray-500 max-w-sm">
            Have you purchased or used this item? Share your experience with other customers!
          </p>
        </div>
      )}
    </div>
  );
};

// ReviewForm Component
interface ReviewFormProps {
  onSubmit: (formData: Review) => Promise<boolean>;
}

const ReviewForm: React.FC<ReviewFormProps> = ({ onSubmit }) => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    rating: '5',
    comment: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const reviewToSubmit: Review = {
      ...formData,
      rating: parseInt(formData.rating, 10),
    };

    const success = await onSubmit(reviewToSubmit);
    if (success) {
      setFormData({ name: '', email: '', rating: '5', comment: '' });
    }
    setIsSubmitting(false);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-6 md:p-8 rounded-3xl bg-slate-50/70 border border-gray-200/80 shadow-sm space-y-5"
    >
      <div>
        <h4 className="text-lg font-extrabold text-gray-900 tracking-tight">Write a Review</h4>
        <p className="text-xs text-gray-500 mt-0.5">Your email will not be published publicly.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5" htmlFor="review-name">
            Your Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            id="review-name"
            name="name"
            value={formData.name}
            onChange={handleChange}
            required
            placeholder="e.g. John Doe"
            className="w-full px-4 py-3 text-sm bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#ff003eeb] focus:border-transparent outline-none transition-all placeholder:text-gray-400"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5" htmlFor="review-email">
            Your Email <span className="text-red-500">*</span>
          </label>
          <input
            type="email"
            id="review-email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            required
            placeholder="e.g. john@example.com"
            className="w-full px-4 py-3 text-sm bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#ff003eeb] focus:border-transparent outline-none transition-all placeholder:text-gray-400"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5" htmlFor="review-rating">
          Overall Rating <span className="text-red-500">*</span>
        </label>
        <select
          id="review-rating"
          name="rating"
          value={formData.rating}
          onChange={handleChange}
          required
          className="w-full px-4 py-3 text-sm bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#ff003eeb] focus:border-transparent outline-none transition-all text-gray-800 font-medium"
        >
          <option value="5">★★★★★ (5/5) - Outstanding / Exceeded Expectations</option>
          <option value="4">★★★★☆ (4/5) - Very Good / High Quality</option>
          <option value="3">★★★☆☆ (3/5) - Average / Decent Quality</option>
          <option value="2">★★☆☆☆ (2/5) - Below Average</option>
          <option value="1">★☆☆☆☆ (1/5) - Poor / Unsatisfactory</option>
        </select>
      </div>

      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5" htmlFor="review-comment">
          Your Review <span className="text-red-500">*</span>
        </label>
        <textarea
          id="review-comment"
          name="comment"
          rows={4}
          value={formData.comment}
          onChange={handleChange}
          required
          placeholder="Share details about quality, fitment, or performance..."
          className="w-full px-4 py-3 text-sm bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#ff003eeb] focus:border-transparent outline-none transition-all placeholder:text-gray-400 leading-relaxed"
        />
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className={`w-full py-3.5 px-6 rounded-xl font-extrabold text-sm uppercase tracking-wider text-white transition-all shadow-md ${
          isSubmitting
            ? 'bg-gray-400 cursor-not-allowed'
            : 'bg-[#ff003eeb] hover:bg-[#C2002F] active:scale-[0.99] shadow-orange-500/20'
        }`}
      >
        {isSubmitting ? 'Submitting Review...' : 'Submit Customer Review'}
      </button>
    </form>
  );
};

// Main ReviewsSystem Component
interface ReviewsSystemProps {
  product: Product;
}

const ReviewsSystem: React.FC<ReviewsSystemProps> = ({ product }) => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [nextPageUrl, setNextPageUrl] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    const loadReviews = async () => {
      try {
        const response = await fetchReviewsByProductID(product.id);
        if (response && response.results) {
          setReviews(response.results);
          setNextPageUrl(response.next);
        } else {
          setReviews(Array.isArray(response) ? response : []);
          setNextPageUrl(null);
        }
      } catch (error) {
        console.error('Error fetching reviews:', error);
      } finally {
        setLoading(false);
      }
    };

    loadReviews();
  }, [product.id]);

  const loadMoreReviews = async () => {
    if (!nextPageUrl) return;
    setLoadingMore(true);
    try {
      const response = await fetch(nextPageUrl);
      const data = await response.json();
      if (data && data.results) {
        setReviews(prev => [...prev, ...data.results]);
        setNextPageUrl(data.next);
      }
    } catch (error) {
      console.error('Error fetching more reviews:', error);
      toast.error('Failed to load more reviews.');
    } finally {
      setLoadingMore(false);
    }
  };

  const addReview = async (newReview: Review): Promise<boolean> => {
    try {
      const reviewToCreate = { ...newReview, product_id: product.id };
      const createdReview = await createReview(reviewToCreate);
      setReviews((prevReviews) => [createdReview, ...prevReviews]);
      toast.success('Thank you! Your review has been submitted.');
      return true;
    } catch (error) {
      console.error('Error adding review:', error);
      toast.error('Failed to submit your review. Please check all fields.');
      return false;
    }
  };

  return (
    <div className="w-full">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6 xl:col-span-7">
          {loading ? (
            <div className="py-12 text-center text-gray-400 font-medium">Loading customer reviews...</div>
          ) : (
            <>
              <ReviewsList reviews={reviews} />
              {nextPageUrl && (
                <div className="mt-6 text-center">
                  <button 
                    onClick={loadMoreReviews} 
                    disabled={loadingMore}
                    className="bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold py-2.5 px-6 rounded-xl transition-colors text-xs uppercase tracking-wider"
                  >
                    {loadingMore ? 'Loading...' : 'Load More Reviews'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        <div className="lg:col-span-6 xl:col-span-5">
          <ReviewForm onSubmit={addReview} />
        </div>
      </div>
    </div>
  );
};

export default ReviewsSystem;
