'use client';
import ProfileBreadcrumbs from '@/components/UI/ProfileBreadcrumbs';


import React, {
  useEffect,
  useState,
  useRef,
  useCallback,
  useMemo,
} from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { fetchUpdates, markUpdateAsRead } from '@/services/api';
import { Update } from '@/types/types';
import SafeImage from '@/components/UI/SafeImage';
import LoadingSpinner from '@/components/Common/Loading';
import ModalAlert from '@/components/Modals/ModalAlert';
import InlineLoaderIcon from '@/components/UI/Icons/InlineLoader';
import { getPublicImageUrl } from '@/helpers/media';

interface UpdatesState {
  updates: Update[];
  loading: boolean;
  error: string | null;
  pageNumber: number;
  hasMore: boolean;
  isFetchingMore: boolean;
  showErrorModal: boolean;
  isClient: boolean;
  markingAsRead: { [key: number | string]: boolean };
}

const UPDATES_PER_PAGE = 8;
const SCROLL_THRESHOLD = 20;

export default function UpdatesPage() {
  const router = useRouter();
  const { user } = useAuth();

  const [state, setState] = useState<UpdatesState>({
    updates: [],
    loading: true,
    error: null,
    pageNumber: 1,
    hasMore: true,
    isFetchingMore: false,
    showErrorModal: false,
    isClient: false,
    markingAsRead: {},
  });

  const updatesEndRef = useRef<HTMLDivElement>(null);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Ensure client-side rendering
  useEffect(() => {
    setState((prev) => ({ ...prev, isClient: true }));
  }, []);

  // Redirect if not authenticated
  useEffect(() => {
    if (state.isClient && !user) {
      router.push('/auth/login');
    }
  }, [user, router, state.isClient]);

  // Load updates with pagination
  const loadUpdates = useCallback(
    async (pageNum: number, isLoadMore = false) => {
      if (!state.isClient || !user) return;

      setState((prev) => ({
        ...prev,
        [isLoadMore ? 'isFetchingMore' : 'loading']: true,
        error: null,
      }));

      try {
        const response = await fetchUpdates(pageNum, UPDATES_PER_PAGE);
        const { count, results } = response;

        setState((prev) => {
          const newUpdates = isLoadMore
            ? [...prev.updates, ...results]
            : results;

          const hasMoreUpdates = newUpdates.length < count;

          return {
            ...prev,
            updates: newUpdates,
            hasMore: hasMoreUpdates,
            loading: false,
            isFetchingMore: false,
          };
        });
      } catch (error) {
        console.error('Error fetching updates:', error);
        setState((prev) => ({
          ...prev,
          error: 'Failed to load updates. Please try again.',
          showErrorModal: true,
          loading: false,
          isFetchingMore: false,
        }));
      }
    },
    [state.isClient, user]
  );

  // Initial load
  useEffect(() => {
    if (state.isClient && user) {
      loadUpdates(1);
    }
  }, [loadUpdates, state.isClient, user]);

  // Load more updates when page number changes
  useEffect(() => {
    if (state.pageNumber > 1) {
      loadUpdates(state.pageNumber, true);
    }
  }, [state.pageNumber, loadUpdates]);

  // Infinite scroll handler
  const handleScroll = useCallback(() => {
    if (state.isFetchingMore || !state.hasMore) return;

    const { scrollTop, clientHeight, scrollHeight } = document.documentElement;

    if (scrollTop + clientHeight >= scrollHeight - SCROLL_THRESHOLD) {
      setState((prev) => ({
        ...prev,
        pageNumber: prev.pageNumber + 1,
      }));
    }
  }, [state.isFetchingMore, state.hasMore]);

  // Throttled scroll event listener
  useEffect(() => {
    const throttledHandleScroll = () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }

      scrollTimeoutRef.current = setTimeout(handleScroll, 100);
    };

    window.addEventListener('scroll', throttledHandleScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', throttledHandleScroll);
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, [handleScroll]);

  // Time ago calculation
  const getTimeAgoString = useCallback((timestamp: string): string => {
    const now = new Date();
    const updateTime = new Date(timestamp);
    const timeDiff = now.getTime() - updateTime.getTime();

    const seconds = Math.floor(timeDiff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    const weeks = Math.floor(days / 7);
    const years = Math.floor(days / 365);

    if (seconds < 60) {
      return `${seconds} second${seconds !== 1 ? 's' : ''} ago`;
    } else if (minutes < 60) {
      return `${minutes} minute${minutes !== 1 ? 's' : ''} ago`;
    } else if (hours < 24) {
      return `${hours} hour${hours !== 1 ? 's' : ''} ago`;
    } else if (days < 7) {
      return `${days} day${days !== 1 ? 's' : ''} ago`;
    } else if (weeks < 52) {
      return `${weeks} week${weeks !== 1 ? 's' : ''} ago`;
    } else {
      return `${years} year${years !== 1 ? 's' : ''} ago`;
    }
  }, []);

  // Mark update as read
  const handleUpdateClick = useCallback(
    async (update: Update) => {
      if (update.is_read || state.markingAsRead[update.id]) {
        return;
      }

      setState((prev) => ({
        ...prev,
        markingAsRead: {
          ...prev.markingAsRead,
          [update.id]: true,
        },
      }));

      try {
        await markUpdateAsRead(update.id);

        setState((prev) => ({
          ...prev,
          updates: prev.updates.map((u) =>
            u.id === update.id ? { ...u, is_read: true } : u
          ),
          markingAsRead: {
            ...prev.markingAsRead,
            [update.id]: false,
          },
        }));
      } catch (error) {
        console.error('Error marking update as read:', error);
        setState((prev) => ({
          ...prev,
          error: 'Failed to mark update as read.',
          showErrorModal: true,
          markingAsRead: {
            ...prev.markingAsRead,
            [update.id]: false,
          },
        }));
      }
    },
    [state.markingAsRead]
  );

  // Load more button handler
  const handleLoadMore = useCallback(() => {
    setState((prev) => ({
      ...prev,
      pageNumber: prev.pageNumber + 1,
    }));
  }, []);

  // Mark all as read
  const handleMarkAllAsRead = useCallback(async () => {
    const unreadUpdates = state.updates.filter((u) => !u.is_read);

    if (unreadUpdates.length === 0) return;

    setState((prev) => ({
      ...prev,
      markingAsRead: {
        ...prev.markingAsRead,
        all: true,
      },
    }));

    try {
      // Mark all unread updates as read
      await Promise.all(
        unreadUpdates.map((update) => markUpdateAsRead(update.id))
      );

      setState((prev) => ({
        ...prev,
        updates: prev.updates.map((u) => ({ ...u, is_read: true })),
        markingAsRead: {
          ...prev.markingAsRead,
          all: false,
        },
      }));
    } catch (error) {
      console.error('Error marking all updates as read:', error);
      setState((prev) => ({
        ...prev,
        error: 'Failed to mark all updates as read.',
        showErrorModal: true,
        markingAsRead: {
          ...prev.markingAsRead,
          all: false,
        },
      }));
    }
  }, [state.updates]);

  // Memoized update item component
  const UpdateItem = useMemo(() => {
    const Component = React.memo<{ update: Update }>(({ update }) => (
      <div
        className={`p-5 rounded-2xl border transition-all duration-200 cursor-pointer ${
          update.is_read
            ? 'bg-white/50 border-white/60 hover:bg-white/80 opacity-85'
            : 'bg-white/90 border-orange-200/80 shadow-md shadow-orange-500/5 hover:bg-white'
        }`}
        onClick={() => handleUpdateClick(update)}
      >
        <div className="flex items-start space-x-4">
          <div className="flex-shrink-0">
            <div className="w-12 h-12 rounded-2xl overflow-hidden ring-2 ring-white shadow-sm">
              <SafeImage
                alt={update.profile_image}
                className="relative rounded-2xl h-12 w-12 object-cover"
                images={[
                  {
                    image_path: getPublicImageUrl(
                      'update',
                      update.id,
                      update.profile_image
                    ),
                  },
                ]}
                width={48}
                height={48}
              />
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <p
              className={`text-sm sm:text-base leading-relaxed ${
                update.is_read ? 'text-gray-600' : 'text-gray-900 font-semibold'
              }`}
            >
              {update.message}
            </p>

            <div className="flex items-center justify-between mt-3">
              <span className="text-xs font-medium text-gray-400">
                {getTimeAgoString(update.timestamp)}
              </span>

              {!update.is_read && (
                <div className="w-2.5 h-2.5 bg-[#e05c0b] rounded-full ring-4 ring-orange-100 animate-pulse"></div>
              )}

              {state.markingAsRead[update.id] && (
                <InlineLoaderIcon className="w-4 h-4 text-[#e05c0b]" />
              )}
            </div>
          </div>
        </div>
      </div>
    ));

    Component.displayName = 'UpdateItem';
    return Component;
  }, [handleUpdateClick, getTimeAgoString, state.markingAsRead]);

  // Loading skeleton for SSR compatibility
  if (!state.isClient) {
    return (
      <div className="mx-auto relative z-10">
        <ProfileBreadcrumbs />
        <div className="p-5 sm:p-6 rounded-2xl bg-white/60 backdrop-blur-2xl border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)] mb-6 animate-pulse">
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 bg-gray-200 rounded-xl shrink-0"></div>
            <div className="space-y-2">
              <div className="h-6 bg-gray-200 rounded-lg w-48"></div>
              <div className="h-3.5 bg-gray-200 rounded-md w-32"></div>
            </div>
          </div>
        </div>
        <div className="bg-white/60 backdrop-blur-2xl rounded-3xl border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-6 space-y-4 animate-pulse">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="p-5 rounded-2xl bg-white/40 border border-white/60 flex items-center space-x-4">
              <div className="w-12 h-12 bg-gray-200 rounded-2xl"></div>
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                <div className="h-3 bg-gray-200 rounded w-1/4"></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (state.loading) {
    return (
      <div className="mx-auto relative z-10">
        <ProfileBreadcrumbs />
        <div className="flex items-center justify-center min-h-[400px]">
          <LoadingSpinner />
        </div>
      </div>
    );
  }

  if (!user) {
    return null; // Will redirect in useEffect
  }

  const unreadCount = state.updates.filter((u) => !u.is_read).length;

  return (
    <div className="mx-auto relative z-10">
        <ProfileBreadcrumbs />

        {/* Header Card */}
        <div className="mb-6 p-5 sm:p-6 rounded-2xl bg-white/60 backdrop-blur-2xl border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)] relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4 relative z-10">
            <div className="flex items-center justify-center w-11 h-11 bg-gradient-to-r from-[#e05c0b] to-orange-500 rounded-xl shadow-md shadow-orange-500/20 shrink-0">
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
                  d="M15 17h5l-5 5-5-5h5v-5a7.5 7.5 0 01-7.5-7.5c0-1.104.896-2 2-2s2 .896 2 2c0 2.485 2.015 4.5 4.5 4.5s4.5-2.015 4.5-4.5c0-1.104.896-2 2-2s2 .896 2 2a7.5 7.5 0 01-7.5 7.5V17z"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-[#e05c0b] to-orange-500 bg-clip-text text-transparent">
                Updates
              </h1>
              <p className="mt-0.5 text-xs sm:text-sm text-gray-600">
                {unreadCount > 0
                  ? `You have ${unreadCount} unread update${
                      unreadCount !== 1 ? 's' : ''
                    }`
                  : 'All caught up! No new updates'}
              </p>
            </div>
          </div>

          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllAsRead}
              disabled={state.markingAsRead.all}
              className="inline-flex items-center justify-center px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-[#e05c0b] to-orange-500 rounded-xl hover:from-[#c85008] hover:to-orange-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500 shadow-md shadow-orange-500/20 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {state.markingAsRead.all ? (
                <>
                  <InlineLoaderIcon className="mr-2 w-4 h-4" />
                  Marking all...
                </>
              ) : (
                'Mark all as read'
              )}
            </button>
          )}
        </div>

        {/* Error Alert */}
        {state.error && !state.showErrorModal && (
          <div className="mb-6 bg-red-50/80 backdrop-blur-md border border-red-200 rounded-2xl p-4 shadow-sm">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg
                  className="h-5 w-5 text-red-500"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-semibold text-red-800">Error</h3>
                <div className="mt-1 text-sm text-red-700">
                  <p>{state.error}</p>
                </div>
                <div className="mt-2">
                  <button
                    type="button"
                    onClick={() =>
                      setState((prev) => ({ ...prev, error: null }))
                    }
                    className="text-red-800 hover:text-red-600 text-sm font-medium underline"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Updates List */}
        <div className="bg-white/60 backdrop-blur-2xl rounded-3xl border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden">
          {state.updates.length > 0 ? (
            <div className="p-6 sm:p-8">
              <div className="space-y-4">
                {state.updates.map((update) => (
                  <UpdateItem key={update.id} update={update} />
                ))}
              </div>

              {/* Load More Section */}
              {state.hasMore && (
                <div ref={updatesEndRef} className="mt-8 text-center">
                  {state.isFetchingMore ? (
                    <div className="flex items-center justify-center space-x-2 py-3">
                      <InlineLoaderIcon className="w-5 h-5 text-[#e05c0b]" />
                      <span className="text-sm font-medium text-gray-600">
                        Loading more updates...
                      </span>
                    </div>
                  ) : (
                    <button
                      onClick={handleLoadMore}
                      className="inline-flex items-center px-6 py-3 border border-gray-200/80 text-sm font-semibold rounded-xl text-gray-700 bg-white/80 hover:bg-white focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500 shadow-sm transition-all"
                    >
                      <svg
                        className="w-4 h-4 mr-2 text-gray-500"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 9l-7 7-7-7"
                        />
                      </svg>
                      Show More Updates
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="p-16 text-center">
              <div className="w-16 h-16 bg-orange-50 text-[#e05c0b] rounded-2xl mx-auto mb-4 flex items-center justify-center border border-orange-100">
                <svg
                  className="w-8 h-8"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-1">
                No updates yet
              </h3>
              <p className="text-sm text-gray-500 max-w-sm mx-auto">
                When you receive updates, they&apos;ll appear here in real time.
              </p>
            </div>
          )}
        </div>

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
