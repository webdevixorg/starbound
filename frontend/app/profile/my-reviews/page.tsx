'use client';

import ProfileBreadcrumbs from '@/components/UI/ProfileBreadcrumbs';
import React, { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import ModalAlert from '@/components/Modals/ModalAlert';
import InlineLoaderIcon from '@/components/UI/Icons/InlineLoader';
import TableSkeleton from '@/components/UI/TableSkeleton';
import { EditReviewForm, Review, ReviewsState } from '@/types/review';
import { reviewService } from '@/services/reviewService';

// Filter and Sort Options
const FILTER_OPTIONS = [
  { value: 'all', label: 'All Ratings' },
  { value: '5', label: '5 Stars' },
  { value: '4', label: '4 Stars' },
  { value: '3', label: '3 Stars' },
  { value: '2', label: '2 Stars' },
  { value: '1', label: '1 Star' },
];

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'rating-high', label: 'Highest Rating' },
  { value: 'rating-low', label: 'Lowest Rating' },
  { value: 'helpful', label: 'Most Helpful' },
];

export default function ReviewsPage() {
  const router = useRouter();
  const { user } = useAuth();

  const [state, setState] = useState<ReviewsState>({
    loading: true,
    reviews: [],
    filteredReviews: [],
    deleting: null,
    editing: null,
    error: null,
    success: null,
    showDeleteModal: false,
    showEditModal: false,
    showErrorModal: false,
    showSuccessModal: false,
    reviewToDelete: null,
    reviewToEdit: null,
    isClient: false,
    sortBy: 'newest',
    filterBy: 'all',
    searchQuery: '',
  });

  const [editForm, setEditForm] = useState<EditReviewForm>({
    rating: 5,
    title: '',
    content: '',
    pros: '',
    cons: '',
    wouldRecommend: true,
  });

  // Ensure client-side rendering
  useEffect(() => {
    setState((prev) => ({ ...prev, isClient: true }));
  }, []);

  // Redirect if not authenticated
  useEffect(() => {
    if (state.isClient && !user) {
      router.push('/signin');
    }
  }, [user, router, state.isClient]);

  // Load reviews
  const loadReviews = useCallback(async () => {
    if (!state.isClient || !user) return;

    setState((prev) => ({ ...prev, loading: true }));

    try {
      const reviewsData = await reviewService.getUserReviews();
      let rawReviews: Review[] = [];
      if (Array.isArray(reviewsData)) {
        rawReviews = reviewsData;
      } else if (
        reviewsData &&
        Array.isArray((reviewsData as { results: Review[] }).results)
      ) {
        rawReviews = (reviewsData as { results: Review[] }).results;
      }

      // Transform backend data to frontend format
      const transformedReviews = Array.isArray(rawReviews)
        ? rawReviews.map(reviewService.transformReviewData)
        : [];

      setState((prev) => ({
        ...prev,
        reviews: transformedReviews,
        loading: false,
      }));
    } catch (error: unknown) {
      console.error('Error loading reviews:', error);

      let errorMessage = 'Failed to load your reviews. Please try again.';

      if (error && typeof error === 'object' && 'response' in error) {
        const axiosError = error as {
          response?: { status?: number; data?: { message?: string } };
        };
        if (axiosError.response?.status === 401) {
          errorMessage = 'Your session has expired. Please log in again.';
        } else if (axiosError.response?.status === 404) {
          errorMessage = 'No reviews found.';
        } else if (axiosError.response?.data?.message) {
          errorMessage = axiosError.response.data.message;
        }
      }

      setState((prev) => ({
        ...prev,
        error: errorMessage,
        showErrorModal: true,
        loading: false,
        reviews: [],
      }));
    }
  }, [state.isClient, user]);

  // Initial load
  useEffect(() => {
    if (state.isClient && user) {
      loadReviews();
    }
  }, [loadReviews, state.isClient, user]);

  // Filter and sort reviews
  useEffect(() => {
    let filtered = state.reviews;

    // Apply search filter
    if (state.searchQuery) {
      filtered = filtered.filter(
        (review) =>
          review.product?.title
            ?.toLowerCase()
            .includes(state.searchQuery.toLowerCase()) ||
          review.comment.toLowerCase().includes(state.searchQuery.toLowerCase())
      );
    }

    // Apply rating filter
    if (state.filterBy !== 'all') {
      filtered = filtered.filter(
        (review) => review.rating === parseInt(state.filterBy)
      );
    }

    // Apply sorting
    filtered.sort((a, b) => {
      switch (state.sortBy) {
        case 'oldest':
          return (
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
          );
        case 'rating-high':
          return b.rating - a.rating;
        case 'rating-low':
          return a.rating - b.rating;
        case 'helpful':
          return (b.helpful_votes || 0) - (a.helpful_votes || 0);
        case 'newest':
        default:
          return (
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          );
      }
    });

    setState((prev) => ({ ...prev, filteredReviews: filtered }));
  }, [state.reviews, state.searchQuery, state.filterBy, state.sortBy]);

  // Handle delete review
  const handleDeleteClick = useCallback((review: Review) => {
    setState((prev) => ({
      ...prev,
      reviewToDelete: review,
      showDeleteModal: true,
    }));
  }, []);

  const confirmDelete = useCallback(async () => {
    if (!state.reviewToDelete) return;

    setState((prev) => ({
      ...prev,
      deleting: String(state.reviewToDelete!.id),
      showDeleteModal: false,
    }));

    try {
      await reviewService.deleteUserReview(state.reviewToDelete.id);

      setState((prev) => ({
        ...prev,
        reviews: prev.reviews.filter((r) => r.id !== state.reviewToDelete!.id),
        deleting: null,
        reviewToDelete: null,
        success: 'Review deleted successfully.',
        showSuccessModal: true,
      }));
    } catch (error: unknown) {
      console.error('Error deleting review:', error);

      let errorMessage = 'Failed to delete review. Please try again.';

      if (error && typeof error === 'object' && 'response' in error) {
        const axiosError = error as {
          response?: { status?: number; data?: { message?: string } };
        };
        if (axiosError.response?.status === 401) {
          errorMessage = 'Your session has expired. Please log in again.';
        } else if (axiosError.response?.status === 404) {
          errorMessage = 'Review not found.';
        } else if (axiosError.response?.data?.message) {
          errorMessage = axiosError.response.data.message;
        }
      }

      setState((prev) => ({
        ...prev,
        error: errorMessage,
        showErrorModal: true,
        deleting: null,
      }));
    }
  }, [state.reviewToDelete]);

  const cancelDelete = useCallback(() => {
    setState((prev) => ({
      ...prev,
      showDeleteModal: false,
      reviewToDelete: null,
    }));
  }, []);

  // Handle edit review
  const handleEditClick = useCallback((review: Review) => {
    setEditForm({
      rating: review.rating,
      title: '',
      content: review.comment,
      pros: '',
      cons: '',
      wouldRecommend: review.wouldRecommend,
    });

    setState((prev) => ({
      ...prev,
      reviewToEdit: review,
      showEditModal: true,
    }));
  }, []);

  const handleEditFormChange = useCallback(
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >
    ) => {
      const { name, value, type } = e.target;
      setEditForm((prev) => ({
        ...prev,
        [name]:
          type === 'checkbox'
            ? (e.target as HTMLInputElement).checked
            : name === 'rating'
              ? parseInt(value)
              : value,
      }));
    },
    []
  );

  const submitEdit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!state.reviewToEdit) return;

      setState((prev) => ({
        ...prev,
        editing: String(state.reviewToEdit!.id),
      }));

      try {
        const updateData = {
          rating: editForm.rating,
          comment: editForm.content,
        };

        const updatedReview = await reviewService.updateUserReview(
          state.reviewToEdit.id,
          updateData
        );

        setState((prev) => ({
          ...prev,
          reviews: prev.reviews.map((r) =>
            r.id === state.reviewToEdit!.id ? { ...r, ...updatedReview } : r
          ),
          editing: null,
          reviewToEdit: null,
          showEditModal: false,
          success: 'Review updated successfully.',
          showSuccessModal: true,
        }));
      } catch (error: unknown) {
        console.error('Error updating review:', error);

        let errorMessage = 'Failed to update review. Please try again.';

        if (error && typeof error === 'object' && 'response' in error) {
          const axiosError = error as {
            response?: { status?: number; data?: { message?: string } };
          };
          if (axiosError.response?.status === 401) {
            errorMessage = 'Your session has expired. Please log in again.';
          } else if (axiosError.response?.status === 404) {
            errorMessage = 'Review not found.';
          } else if (axiosError.response?.data?.message) {
            errorMessage = axiosError.response.data.message;
          }
        }

        setState((prev) => ({
          ...prev,
          error: errorMessage,
          showErrorModal: true,
          editing: null,
        }));
      }
    },
    [state.reviewToEdit, editForm]
  );

  const cancelEdit = useCallback(() => {
    setState((prev) => ({
      ...prev,
      showEditModal: false,
      reviewToEdit: null,
      editing: null,
    }));
  }, []);

  // Handle filters and search
  const handleSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setState((prev) => ({ ...prev, searchQuery: e.target.value }));
    },
    []
  );

  const handleSortChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      setState((prev) => ({
        ...prev,
        sortBy: e.target.value as
          | 'newest'
          | 'oldest'
          | 'rating-high'
          | 'rating-low'
          | 'helpful',
      }));
    },
    []
  );

  const handleFilterChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      setState((prev) => ({
        ...prev,
        filterBy: e.target.value as 'all' | '5' | '4' | '3' | '2' | '1',
      }));
    },
    []
  );

  // Utility functions
  const formatDate = useCallback((dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }, []);

  const renderStars = useCallback(
    (rating: number, size: 'sm' | 'md' | 'lg' = 'md') => {
      const sizeClasses = {
        sm: 'w-4 h-4',
        md: 'w-5 h-5',
        lg: 'w-6 h-6',
      };

      return (
        <div className="flex items-center gap-0.5">
          {[...Array(5)].map((_, index) => (
            <svg
              key={index}
              className={`${sizeClasses[size]} ${
                index < rating ? 'text-amber-400 fill-amber-400' : 'text-gray-200 fill-gray-200'
              }`}
              viewBox="0 0 20 20"
            >
              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
            </svg>
          ))}
          <span className="ml-1.5 text-xs font-semibold text-gray-700">({rating}.0)</span>
        </div>
      );
    },
    []
  );

  // Loading skeleton matching my-orders
  if (state.loading) {
    return (
      <div className="mx-auto relative z-10">
        <ProfileBreadcrumbs />
        <div className="h-8 bg-gray-200 rounded-xl w-1/4 mb-6 animate-pulse"></div>
        <TableSkeleton columns={5} rows={5} />
      </div>
    );
  }

  return (
    <div className="mx-auto relative z-10">
        <ProfileBreadcrumbs />

        {/* Header */}
        <div className="mb-6 p-5 sm:p-6 rounded-2xl bg-white/60 backdrop-blur-2xl border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)] relative overflow-hidden">
          <div className="flex items-center gap-4 relative z-10">
            <div className="flex items-center justify-center w-11 h-11 bg-gradient-to-r from-[#FF003E] to-orange-500 rounded-xl shadow-md shadow-orange-500/20 shrink-0">
              <svg
                className="w-5 h-5 text-white"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.921-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-[#FF003E] to-orange-500 bg-clip-text text-transparent">
                My Reviews
              </h1>
              <p className="mt-0.5 text-xs sm:text-sm text-gray-600">
                Manage your product reviews, ratings, and feedback
              </p>
            </div>
          </div>
          {/* Decorative gradient overlay */}
          <div className="absolute top-0 right-0 -mt-4 -mr-4 w-32 h-32 bg-gradient-to-br from-orange-100 to-transparent rounded-full blur-2xl opacity-50 pointer-events-none"></div>
        </div>

        {/* Main Content Card */}
        <div className="bg-white/60 backdrop-blur-2xl rounded-3xl border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden relative z-10">
          {state.reviews.length > 0 && (
            /* Controls */
            <div className="p-6 border-b border-gray-200/50 bg-white/40">
              <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
                {/* Search */}
                <div className="flex-1 max-w-md w-full">
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <svg
                        className="h-5 w-5 text-gray-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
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
                      placeholder="Search reviews..."
                      value={state.searchQuery}
                      onChange={handleSearchChange}
                      className="block w-full pl-10 pr-3 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] transition-colors bg-white/50 backdrop-blur-sm text-sm"
                    />
                  </div>
                </div>

                <div className="flex items-center space-x-4">
                  {/* Filter by Rating */}
                  <select
                    value={state.filterBy}
                    onChange={handleFilterChange}
                    className="border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] transition-colors bg-white/50 backdrop-blur-sm text-sm"
                  >
                    {FILTER_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>

                  {/* Sort */}
                  <select
                    value={state.sortBy}
                    onChange={handleSortChange}
                    className="border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] transition-colors bg-white/50 backdrop-blur-sm text-sm"
                  >
                    {SORT_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Content */}
          {state.filteredReviews.length === 0 ? (
            <div className="text-center py-20 px-6">
              <div className="w-20 h-20 bg-white/60 backdrop-blur-sm border border-white/60 rounded-3xl shadow-sm mx-auto mb-6 flex items-center justify-center">
                <svg
                  className="w-8 h-8 text-gray-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.921-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"
                  />
                </svg>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                {state.searchQuery ? 'No reviews found' : 'No reviews yet'}
              </h3>
              <p className="text-gray-600 mb-6 max-w-md mx-auto">
                {state.searchQuery
                  ? `No reviews match "${state.searchQuery}". Try a different search term.`
                  : 'Start sharing your experiences by writing your first review!'}
              </p>
              {!state.searchQuery ? (
                <button
                  onClick={() => router.push('/destinations')}
                  className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-[#FF003E] to-orange-500 text-white text-sm font-semibold rounded-xl hover:shadow-lg hover:shadow-orange-500/30 transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#ff003eeb]"
                >
                  <svg
                    className="w-4 h-4 mr-2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                  Explore Products
                </button>
              ) : (
                <button
                  onClick={() =>
                    setState((prev) => ({ ...prev, searchQuery: '' }))
                  }
                  className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-[#FF003E] to-orange-500 text-white text-sm font-semibold rounded-xl hover:shadow-lg hover:shadow-orange-500/30 transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#ff003eeb]"
                >
                  Clear Search
                </button>
              )}
            </div>
          ) : (
            /* Reviews List */
            <div className="divide-y divide-gray-200/50">
              {state.filteredReviews.map((review) => (
                <div
                  key={review.id}
                  className="p-6 hover:bg-white/50 transition-all group"
                >
                  {/* Review Header */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-4">
                    <div className="flex items-start space-x-4">
                      {/* Product Placeholder Icon */}
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-50 to-orange-100/60 border border-orange-200/50 flex items-center justify-center flex-shrink-0 shadow-sm">
                        <svg
                          className="w-7 h-7 text-[#C2002F]"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={1.5}
                            d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
                          />
                        </svg>
                      </div>

                      {/* Review Info */}
                      <div>
                        <div className="flex items-center flex-wrap gap-2 mb-1">
                          <h3
                            className="text-base font-bold text-gray-900 group-hover:text-[#C2002F] transition-colors cursor-pointer"
                            onClick={() => {
                              if (review.product && review.product.slug) {
                                router.push(`/shop/${review.product.slug}`);
                              } else {
                                router.push(`/shop`);
                              }
                            }}
                          >
                            {review.product?.title || 'Product Review'}
                          </h3>
                          {review.status === 1 && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100/80 text-emerald-800 border border-emerald-200/60">
                              Verified
                            </span>
                          )}
                        </div>

                        <div className="flex items-center space-x-3 text-xs text-gray-500">
                          <span>{formatDate(review.created_at)}</span>
                          {review.updated_at && (
                            <>
                              <span>•</span>
                              <span>Updated: {formatDate(review.updated_at)}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center space-x-2 self-end sm:self-auto">
                      <button
                        onClick={() => handleEditClick(review)}
                        disabled={state.editing === String(review.id)}
                        className="p-2.5 rounded-xl border border-gray-200/80 bg-white/70 hover:bg-white text-gray-600 hover:text-[#C2002F] hover:border-[#FF003E]/40 transition-all shadow-sm disabled:opacity-50"
                        title="Edit review"
                      >
                        {state.editing === String(review.id) ? (
                          <InlineLoaderIcon className="w-4 h-4" />
                        ) : (
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                            />
                          </svg>
                        )}
                      </button>

                      <button
                        onClick={() => handleDeleteClick(review)}
                        disabled={state.deleting === String(review.id)}
                        className="p-2.5 rounded-xl border border-gray-200/80 bg-white/70 hover:bg-white text-gray-600 hover:text-red-600 hover:border-red-200 transition-all shadow-sm disabled:opacity-50"
                        title="Delete review"
                      >
                        {state.deleting === String(review.id) ? (
                          <InlineLoaderIcon className="w-4 h-4" />
                        ) : (
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                            />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Rating & Comment */}
                  <div className="bg-white/40 backdrop-blur-sm border border-gray-200/50 rounded-2xl p-4 mb-3">
                    <div className="mb-2">{renderStars(review.rating)}</div>
                    <p className="text-gray-700 text-sm leading-relaxed">
                      {review.comment}
                    </p>
                  </div>

                  {/* Card Footer */}
                  <div className="flex items-center justify-between text-xs text-gray-500">
                    <span className="flex items-center gap-1 font-medium">
                      <svg className="w-4 h-4 text-[#C2002F]" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-3a1 1 0 00-.867.5 1 1 0 11-1.731-1A3 3 0 0113 8a3.001 3.001 0 01-2 2.83V11a1 1 0 11-2 0v-1a1 1 0 011-1 1 1 0 100-2zm0 8a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
                      </svg>
                      {review.helpful_votes || 0} users found this helpful
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Footer Bar */}
          {!state.loading && state.filteredReviews.length > 0 && (
            <div className="p-6 border-t border-gray-200/50 bg-white/40 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-500">
              <div>
                Showing{' '}
                <span className="font-semibold text-gray-800">
                  {state.filteredReviews.length}
                </span>{' '}
                of{' '}
                <span className="font-semibold text-gray-800">
                  {state.reviews.length}
                </span>{' '}
                reviews
                {state.searchQuery && (
                  <span className="ml-1 text-[#C2002F]">
                    for &quot;{state.searchQuery}&quot;
                  </span>
                )}
              </div>
              <div className="flex items-center space-x-4">
                {(state.searchQuery || state.filterBy !== 'all' || state.sortBy !== 'newest') && (
                  <button
                    onClick={() => {
                      setState((prev) => ({
                        ...prev,
                        searchQuery: '',
                        filterBy: 'all',
                        sortBy: 'newest',
                      }));
                    }}
                    className="text-xs font-medium text-[#C2002F] hover:underline"
                  >
                    Reset filters
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

      {/* Edit Review Modal */}
      {state.showEditModal && state.reviewToEdit && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm overflow-y-auto h-full w-full z-50 flex items-center justify-center p-4">
          <div className="relative w-full max-w-xl shadow-2xl rounded-3xl bg-white/90 backdrop-blur-2xl border border-white/60 p-8 overflow-hidden">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold bg-gradient-to-r from-[#FF003E] to-orange-500 bg-clip-text text-transparent">
                Edit Review
              </h3>
              <button
                onClick={cancelEdit}
                className="p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4">
              Product: {state.reviewToEdit.product?.title || 'Selected Product'}
            </p>

            <form onSubmit={submitEdit} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Rating *
                </label>
                <select
                  name="rating"
                  value={editForm.rating}
                  onChange={handleEditFormChange}
                  disabled={state.editing === String(state.reviewToEdit.id)}
                  className="block w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] transition-colors bg-white/60 backdrop-blur-sm text-sm disabled:opacity-50"
                  required
                >
                  {[5, 4, 3, 2, 1].map((rating) => (
                    <option key={rating} value={rating}>
                      {rating} Star{rating !== 1 ? 's' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="edit-content"
                  className="block text-sm font-medium text-gray-700 mb-2"
                >
                  Review Content *
                </label>
                <textarea
                  id="edit-content"
                  name="content"
                  rows={5}
                  value={editForm.content}
                  onChange={handleEditFormChange}
                  disabled={state.editing === String(state.reviewToEdit.id)}
                  placeholder="Share your experience..."
                  className="block w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] transition-colors bg-white/60 backdrop-blur-sm text-sm disabled:opacity-50 resize-none"
                  required
                />
              </div>

              <div className="flex justify-end space-x-3 pt-2">
                <button
                  type="button"
                  onClick={cancelEdit}
                  disabled={state.editing === String(state.reviewToEdit.id)}
                  className="px-5 py-2.5 border border-gray-200 text-sm font-semibold rounded-xl text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#ff003eeb] disabled:opacity-50 transition-colors"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    state.editing === String(state.reviewToEdit.id) ||
                    !editForm.content.trim()
                  }
                  className="inline-flex items-center px-6 py-2.5 border border-transparent text-sm font-semibold rounded-xl text-white bg-gradient-to-r from-[#FF003E] to-orange-500 hover:shadow-lg hover:shadow-orange-500/30 focus:outline-none focus:ring-2 focus:ring-[#ff003eeb] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  {state.editing === String(state.reviewToEdit.id) ? (
                    <>
                      <InlineLoaderIcon className="mr-2" />
                      Updating...
                    </>
                  ) : (
                    'Update Review'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ModalAlert
        isOpen={state.showDeleteModal}
        title="Delete Review"
        message={`Are you sure you want to delete your review for "${state.reviewToDelete?.product?.title || 'this product'}"? This action cannot be undone.`}
        onClose={cancelDelete}
        onConfirm={confirmDelete}
        confirmText="Delete Review"
        cancelText="Cancel"
      />

      {/* Success Modal */}
      <ModalAlert
        isOpen={state.showSuccessModal}
        title="Success"
        message={state.success || 'Operation completed successfully.'}
        onClose={() =>
          setState((prev) => ({
            ...prev,
            showSuccessModal: false,
            success: null,
          }))
        }
        onConfirm={() =>
          setState((prev) => ({
            ...prev,
            showSuccessModal: false,
            success: null,
          }))
        }
        confirmText="OK"
        cancelText=""
      />

      {/* Error Modal */}
      <ModalAlert
        isOpen={state.showErrorModal}
        title="Error"
        message={state.error || 'An unexpected error occurred.'}
        onClose={() =>
          setState((prev) => ({ ...prev, showErrorModal: false, error: null }))
        }
        onConfirm={() =>
          setState((prev) => ({ ...prev, showErrorModal: false, error: null }))
        }
        confirmText="OK"
        cancelText=""
      />
    </div>
  );
}

