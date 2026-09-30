// filepath: c:\Web Server\GitHub\Starbound\frontend\app\profile\dashboard\page.tsx
'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useUserRole } from '@/hooks/useAuthRedirect';
import { useWishlist } from '@/context/WishlistContext';
import {
  fetchOrders,
  fetchAllReviews,
  fetchReviewsByUserId,
} from '@/services/apiProducts';
import { fetchVisitHistory, fetchConversations } from '@/services/api';
import { fetchUserForumPosts, fetchForumThreads } from '@/services/forum';
import LoadingSpinner from '@/components/Common/Loading';
import SummaryCard from '@/components/PageComponents/Dashboard/SummeryCard';
import SafeImage from '@/components/UI/SafeImage';
import ProfileBreadcrumbs from '@/components/UI/ProfileBreadcrumbs';
import { getPublicImageUrl } from '@/helpers/media';
import { ForumPost, Conversation } from '@/types/types';
import { Review } from '@/types/review';

type RecentItem = {
  price?: number;
  id: string | number;
  title: string;
  slug?: string;
  image?: string;
  subtitle?: string;
  date?: string;
  type?: 'product' | 'message' | 'comment' | 'forum';
};

const RecentList: React.FC<{
  title: string;
  items: RecentItem[];
  linkBase: string;
  showImage?: boolean;
  showDate?: boolean;
  emptyIcon?: string;
  emptyMessage?: string;
  viewAllLink?: string;
}> = ({
  title,
  items,
  linkBase,
  showImage = false,
  showDate = false,
  emptyIcon = '📝',
  emptyMessage = 'No recent items to display.',
  viewAllLink,
}) => {
  return (
    <div className="bg-white/60 backdrop-blur-2xl border border-white/40 rounded-3xl p-6 sm:p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-900">
            {title}
          </h2>
          {viewAllLink && (
            <Link
              href={viewAllLink}
              className="text-sm font-semibold text-[#e05c0b] hover:text-orange-600 transition-colors flex items-center gap-1"
            >
              View All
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
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </Link>
          )}
        </div>

        {items.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-4xl mb-3 opacity-80">{emptyIcon}</div>
            <p className="text-sm font-medium text-gray-500">{emptyMessage}</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {items.slice(0, 5).map((item) => (
              <li
                key={item.id}
                className="group bg-white/80 hover:bg-white rounded-2xl border border-gray-100 hover:border-orange-200/80 p-4 transition-all duration-200 shadow-sm hover:shadow-md"
              >
                <div className="flex items-center space-x-4">
                  {showImage && item.image && (
                    <div className="relative flex-shrink-0">
                      <div className="relative overflow-hidden rounded-xl bg-gray-100 ring-2 ring-white w-12 h-12">
                        <SafeImage
                          alt={item.title}
                          className="object-cover w-full h-full transform group-hover:scale-110 transition-transform duration-300"
                          images={[
                            {
                              image_path: getPublicImageUrl(
                                'products',
                                typeof item.id === 'string'
                                  ? parseInt(item.id, 10)
                                  : item.id,
                                item.image
                              ),
                            },
                          ]}
                          width={48}
                          height={48}
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <Link
                      href={
                        item.slug
                          ? `${linkBase}/${item.slug}`
                          : `${linkBase}/${item.id}`
                      }
                      className="block focus:outline-none"
                    >
                      <h3 className="text-sm font-semibold text-gray-900 truncate group-hover:text-[#e05c0b] transition-colors">
                        {item.title}
                      </h3>
                      {item.subtitle && (
                        <p className="text-xs text-gray-500 truncate mt-0.5 font-medium">
                          {item.subtitle}
                        </p>
                      )}
                    </Link>
                  </div>

                  {showDate && item.date && (
                    <div className="flex-shrink-0 text-right">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-gray-100/80 text-gray-600">
                        {new Date(item.date).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>
                  )}

                  <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Link
                      href={
                        item.slug
                          ? `${linkBase}/${item.slug}`
                          : `${linkBase}/${item.id}`
                      }
                      className="p-1.5 rounded-lg text-[#e05c0b] hover:bg-orange-50 transition-colors inline-block"
                    >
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
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                    </Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default function AutomotiveDashboard() {
  const router = useRouter();
  const { user, role, loading: authLoading } = useAuth();
  const { isClient: isClientRole } = useUserRole();
  const { wishlist } = useWishlist();

  // If user is admin or staff, always route to /admin
  useEffect(() => {
    if (!authLoading && (role === 'admin' || role === 'staff')) {
      router.replace('/admin');
    }
  }, [authLoading, role, router]);

  // Profile dashboard only shows user stats
  const isAdminOrStaff = false;

  const [loading, setLoading] = useState(true);
  const [orderCount, setOrderCount] = useState<number>(0);
  const [reviewsCount, setReviewsCount] = useState<number>(0);
  const [forumPosts, setForumPosts] = useState<RecentItem[]>([]);
  const [recentMessages, setRecentMessages] = useState<RecentItem[]>([]);
  const [userReviews, setUserReviews] = useState<RecentItem[]>([]);
  const [visited, setVisited] = useState<RecentItem[]>([]);
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  // Fetch dashboard data
  useEffect(() => {
    if (!isClient) return;

    const fetchDashboardData = async () => {
      try {
        setLoading(true);

        // Determine what data to fetch based on role
        const fetchForumData = isAdminOrStaff
          ? () => fetchForumThreads({ pageSize: 5 }) // All forum posts for admin/staff
          : () =>
              user
                ? fetchUserForumPosts(user.id, 5)
                : Promise.resolve({ results: [] }); // User's posts only

        const fetchMessageData = isAdminOrStaff
          ? () => fetchConversations() // All conversations for admin/staff
          : () => (user ? fetchConversations() : Promise.resolve([])); // User's conversations only

        const fetchReviewData = isAdminOrStaff
          ? () => fetchAllReviews() // All reviews for admin/staff
          : () => (user ? fetchReviewsByUserId(user.id) : Promise.resolve([])); // User's reviews only

        // Fetch all data concurrently
        const [
          ordersData,
          reviewsData,
          forumData,
          messagesData,
          userReviewsData,
        ] = await Promise.allSettled([
          fetchOrders(), // Always fetch orders (but count shows different meaning for admin vs user)
          fetchAllReviews(), // Always fetch all for count
          fetchForumData(),
          fetchMessageData(),
          fetchReviewData(),
        ]);

        // Handle orders
        if (ordersData.status === 'fulfilled') {
          setOrderCount(ordersData.value.results?.length || 0);
        } else {
          console.error('Failed to fetch orders:', ordersData.reason);
        }

        // Handle reviews count
        if (reviewsData.status === 'fulfilled') {
          setReviewsCount(reviewsData.value.results?.length || 0);
        } else {
          console.error('Failed to fetch reviews:', reviewsData.reason);
        }

        // Handle forum posts
        if (forumData.status === 'fulfilled') {
          const forumItems: RecentItem[] =
            forumData.value.results?.slice(0, 5).map((post: ForumPost) => ({
              id: post.id,
              title: post.title,
              slug: post.slug,
              subtitle: isAdminOrStaff
                ? `${post.category.name} • by ${post.user?.first_name || 'User'}`
                : post.category.name,
              date: new Date(post.created_at).toLocaleDateString(),
              type: 'forum',
            })) || [];
          setForumPosts(forumItems);
        } else {
          console.error('Failed to fetch forum posts:', forumData.reason);
          setForumPosts([]);
        }

        // Handle messages/conversations
        if (messagesData.status === 'fulfilled') {
          const messageItems: RecentItem[] =
            messagesData.value
              ?.slice(0, 5)
              .map((conversation: Conversation) => ({
                id: conversation.id,
                title: conversation.title || 'Conversation',
                subtitle: `${conversation.participants?.length || 0} participants`,
                date:
                  conversation.messages?.length > 0
                    ? new Date(
                        conversation.messages[
                          conversation.messages.length - 1
                        ].timestamp
                      ).toLocaleDateString()
                    : new Date().toLocaleDateString(),
                type: 'message',
              })) || [];
          setRecentMessages(messageItems);
        } else {
          console.error('Failed to fetch messages:', messagesData.reason);
          setRecentMessages([]);
        }

        // Handle user reviews (for comments section)
        if (userReviewsData.status === 'fulfilled') {
          // Handle different response structures - some APIs return {results: []} others return direct array
          const reviewsArray = Array.isArray(userReviewsData.value)
            ? userReviewsData.value
            : userReviewsData.value?.results || [];

          const reviewItems: RecentItem[] =
            reviewsArray?.slice(0, 5).map((review: Review) => ({
              id: review.id,
              title:
                review.comment?.length > 50
                  ? review.comment.substring(0, 50) + '...'
                  : review.comment || 'No comment',
              subtitle: review.product?.title || 'Product Review',
              date: new Date(review.created_at).toLocaleDateString(),
              type: 'comment',
            })) || [];
          setUserReviews(reviewItems);
        } else {
          console.error(
            'Failed to fetch user reviews:',
            userReviewsData.reason
          );
          setUserReviews([]);
        }
      } catch (err) {
        console.error('Failed to fetch dashboard data:', err);
      }
    };

    fetchDashboardData();
  }, [isClient, user, isAdminOrStaff]);

  // Fetch visit history
  useEffect(() => {
    if (!isClient) return;

    const fetchVisitData = async () => {
      try {
        const history = await fetchVisitHistory();
        const recent: RecentItem[] = history.slice(0, 5).map(
          (v: {
            item_id: number;
            product: {
              price: number;
              title: string;
              slug: string;
              image: string;
            };
          }) => ({
            id: v.item_id,
            title: v.product?.title || `Product #${v.item_id}`,
            slug: v.product?.slug,
            image: v.product?.image,
            price: v.product?.price ? `$${v.product.price}` : '',
            type: 'product',
          })
        );
        setVisited(recent);
      } catch (err) {
        console.error('Failed to fetch visit history:', err);
        setVisited([]);
      } finally {
        setLoading(false);
      }
    };

    fetchVisitData();
  }, [isClient]);

  if (!isClient) {
    return (
      <div className="mx-auto relative z-10">
        <ProfileBreadcrumbs />
        <div className="p-5 sm:p-6 rounded-2xl bg-white/60 backdrop-blur-2xl border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)] mb-6 animate-pulse">
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 bg-gray-200 rounded-xl shrink-0"></div>
            <div className="space-y-2">
              <div className="h-6 bg-gray-200 rounded-lg w-56"></div>
              <div className="h-3.5 bg-gray-200 rounded-md w-40"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto relative z-10">
        <ProfileBreadcrumbs />
        <div className="flex items-center justify-center min-h-[400px]">
          <LoadingSpinner />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto relative z-10">
        <ProfileBreadcrumbs />

        {/* Header Card */}
        <div className="mb-6 p-5 sm:p-6 rounded-2xl bg-white/60 backdrop-blur-2xl border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)] relative overflow-hidden flex items-center gap-4">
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
                d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
              />
            </svg>
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-[#e05c0b] to-orange-500 bg-clip-text text-transparent">
              Welcome back, {user?.first_name || 'User'}!
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-gray-600">
              Here&apos;s what&apos;s happening with your automotive journey.
            </p>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          <SummaryCard
            title={isClientRole ? 'My Orders' : 'Total Orders'}
            count={orderCount}
            href={isClientRole ? '/profile/my-orders' : '/admin/orders'}
            color="blue"
            icon="orders"
          />

          <SummaryCard
            title="Wishlist Items"
            count={wishlist.length}
            href="/profile/wishlist"
            color="green"
            icon="wishlist"
          />

          <SummaryCard
            title={isClientRole ? 'My Reviews' : 'All Reviews'}
            count={reviewsCount}
            href={isClientRole ? '/profile/my-reviews' : '/profile/reviews'}
            color="yellow"
            icon="reviews"
          />

          <SummaryCard
            title="Forum Posts"
            count={forumPosts.length}
            href="/profile/forum"
            color="purple"
            icon="forum"
          />
        </div>

        {/* Recent Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <RecentList
            title="Recently Visited Products"
            items={visited}
            linkBase="/shop"
            showImage
            emptyIcon="🛍️"
            emptyMessage="No recent product visits."
            viewAllLink="/profile/history"
          />

          <RecentList
            title={
              isAdminOrStaff ? 'Recent Forum Posts' : 'My Recent Forum Posts'
            }
            items={forumPosts}
            linkBase="/forum"
            showDate
            emptyIcon="💬"
            emptyMessage="No recent forum posts."
            viewAllLink={isAdminOrStaff ? '/forum' : '/profile/forum'}
          />

          <RecentList
            title="Recent Messages"
            items={recentMessages}
            linkBase="/profile/messages"
            showDate
            emptyIcon="📨"
            emptyMessage="No recent messages."
            viewAllLink="/profile/messages"
          />

          <RecentList
            title="Recent Reviews & Comments"
            items={userReviews}
            linkBase="/shop"
            showDate
            emptyIcon="⭐"
            emptyMessage="No recent reviews or comments."
            viewAllLink={isClientRole ? '/profile/my-reviews' : '/profile/reviews'}
          />
        </div>

        {/* Quick Actions */}
        <div className="mt-12 bg-white/60 backdrop-blur-2xl rounded-3xl p-8 border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
          <h2 className="text-2xl font-extrabold text-gray-900 mb-6">
            Quick Actions
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <Link
              href="/shop"
              className="group bg-white/80 hover:bg-white p-6 rounded-2xl text-center border border-gray-100 hover:border-orange-200 shadow-sm hover:shadow-md transition-all duration-200"
            >
              <div className="text-3xl mb-2 group-hover:scale-110 transition-transform duration-200">
                🛒
              </div>
              <div className="text-sm font-bold text-gray-800 group-hover:text-[#e05c0b] transition-colors">
                Shop Parts
              </div>
            </Link>

            <Link
              href="/profile/my-orders"
              className="group bg-white/80 hover:bg-white p-6 rounded-2xl text-center border border-gray-100 hover:border-orange-200 shadow-sm hover:shadow-md transition-all duration-200"
            >
              <div className="text-3xl mb-2 group-hover:scale-110 transition-transform duration-200">
                📦
              </div>
              <div className="text-sm font-bold text-gray-800 group-hover:text-[#e05c0b] transition-colors">
                {isClientRole ? 'My Orders' : 'Manage Orders'}
              </div>
            </Link>

            {isClientRole ? (
              <Link
                href="/profile/wishlist"
                className="group bg-white/80 hover:bg-white p-6 rounded-2xl text-center border border-gray-100 hover:border-orange-200 shadow-sm hover:shadow-md transition-all duration-200"
              >
                <div className="text-3xl mb-2 group-hover:scale-110 transition-transform duration-200">
                  ❤️
                </div>
                <div className="text-sm font-bold text-gray-800 group-hover:text-[#e05c0b] transition-colors">
                  My Wishlist
                </div>
              </Link>
            ) : (
              <Link
                href="/profile/reviews"
                className="group bg-white/80 hover:bg-white p-6 rounded-2xl text-center border border-gray-100 hover:border-orange-200 shadow-sm hover:shadow-md transition-all duration-200"
              >
                <div className="text-3xl mb-2 group-hover:scale-110 transition-transform duration-200">
                  ⭐
                </div>
                <div className="text-sm font-bold text-gray-800 group-hover:text-[#e05c0b] transition-colors">
                  Manage Reviews
                </div>
              </Link>
            )}

            <Link
              href="/forum"
              className="group bg-white/80 hover:bg-white p-6 rounded-2xl text-center border border-gray-100 hover:border-orange-200 shadow-sm hover:shadow-md transition-all duration-200"
            >
              <div className="text-3xl mb-2 group-hover:scale-110 transition-transform duration-200">
                💬
              </div>
              <div className="text-sm font-bold text-gray-800 group-hover:text-[#e05c0b] transition-colors">
                Forum
              </div>
            </Link>
          </div>
        </div>
    </div>
  );
}
