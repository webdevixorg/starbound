'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ArrowUpRight,
  Car,
  Clock,
  Headphones,
  Heart,
  MessageSquare,
  Package,
  Receipt,
  ShoppingBag,
  Star,
  MessagesSquare,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useWishlist } from '@/context/WishlistContext';
import { useSelectedVehicle } from '@/context/VehicleContext';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import {
  fetchUserOrders,
  fetchReviewsByUserId,
} from '@/services/apiProducts';
import { fetchVisitHistory, fetchConversations } from '@/services/api';
import { fetchUserForumPosts } from '@/services/forum';
import SafeImage from '@/components/UI/SafeImage';
import ProfileBreadcrumbs from '@/components/UI/ProfileBreadcrumbs';
import { getPublicImageUrl } from '@/helpers/media';
import type { ForumPost, Conversation } from '@/types/types';
import type { Review } from '@/types/review';

interface OrderItemSummary {
  id: number;
  name?: string;
  price?: number | string;
  quantity?: number;
}

interface DashboardOrder {
  id: number;
  order_number?: string;
  total?: number | string;
  fulfillment?: string;
  payment_status?: string;
  selected_payment_method?: string;
  created_at?: string;
  order_data?: OrderItemSummary[];
}

interface ActivityItem {
  id: string | number;
  title: string;
  subtitle?: string;
  href: string;
  date?: string;
  rating?: number;
}

interface VisitedProduct {
  id: number;
  title: string;
  slug?: string;
  image?: string;
  price: number;
  originalPrice?: number;
  category?: string | null;
  brand?: string | null;
  sku?: string | null;
  stockQuantity?: number | null;
  viewedAt?: string;
}

type ActivityTab = 'messages' | 'reviews' | 'forum';

function calculateOrderTotal(order: DashboardOrder): number {
  if (order.total !== undefined && order.total !== null && order.total !== '') {
    const parsed = Number(order.total);
    if (Number.isFinite(parsed)) return parsed;
  }
  if (!Array.isArray(order.order_data)) return 0;
  return order.order_data.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0),
    0
  );
}

function formatShortDate(raw?: string): string {
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(d);
}

function formatRelativeViewed(raw?: string): string {
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return '';
  const diffMs = Date.now() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Viewed just now';
  if (diffMins < 60) return `Viewed ${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `Viewed ${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Viewed yesterday';
  if (diffDays < 7) return `Viewed ${diffDays}d ago`;
  return `Viewed ${formatShortDate(raw)}`;
}

function getOrderBadge(order: DashboardOrder): { label: string; style: string } {
  const status = (order.fulfillment || order.payment_status || 'pending').toLowerCase();
  if (status === 'delivered' || status === 'completed' || status === 'paid') {
    return {
      label: status.charAt(0).toUpperCase() + status.slice(1),
      style: 'bg-emerald-50 text-[#3F7D1E] border-emerald-200/80',
    };
  }
  if (status === 'cancelled' || status === 'failed' || status === 'refunded') {
    return {
      label: status.charAt(0).toUpperCase() + status.slice(1),
      style: 'bg-slate-100 text-slate-600 border-slate-200/80',
    };
  }
  if (status === 'shipped') {
    return {
      label: 'Shipped',
      style: 'bg-sky-50 text-sky-700 border-sky-200/80',
    };
  }
  return {
    label: status.charAt(0).toUpperCase() + status.slice(1),
    style: 'bg-amber-50 text-amber-800 border-amber-200/80',
  };
}

function DashboardSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 animate-pulse">
      <ProfileBreadcrumbs />
      <div className="h-36 rounded-2xl bg-[#0B192C]/10" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200/80" />
        ))}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 space-y-6">
          <div className="h-72 rounded-2xl bg-white border border-slate-200/80" />
          <div className="h-60 rounded-2xl bg-white border border-slate-200/80" />
        </div>
        <div className="xl:col-span-5 space-y-6">
          <div className="h-44 rounded-2xl bg-white border border-slate-200/80" />
          <div className="h-72 rounded-2xl bg-white border border-slate-200/80" />
        </div>
      </div>
    </div>
  );
}

export default function CustomerProfileDashboard() {
  const router = useRouter();
  const { user, role, loading: authLoading } = useAuth();
  const { wishlist } = useWishlist();
  const { selectedVehicle } = useSelectedVehicle();
  const { convertPrice, baseCurrency, selectedCurrency } = useSiteSettings();
  const activeCurrency = selectedCurrency || baseCurrency || 'LKR';

  // Keep admin/staff separated from customer /profile/dashboard
  useEffect(() => {
    if (!authLoading && (role === 'admin' || role === 'staff')) {
      router.replace('/admin');
    }
  }, [authLoading, role, router]);

  const [isMounted, setIsMounted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<DashboardOrder[]>([]);
  const [visited, setVisited] = useState<VisitedProduct[]>([]);
  const [recentMessages, setRecentMessages] = useState<ActivityItem[]>([]);
  const [userReviews, setUserReviews] = useState<ActivityItem[]>([]);
  const [forumPosts, setForumPosts] = useState<ActivityItem[]>([]);
  const [activeTab, setActiveTab] = useState<ActivityTab>('messages');

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!isMounted || authLoading) return;

    let cancelled = false;

    const loadAll = async () => {
      setLoading(true);

      const [ordersRes, reviewsRes, forumRes, messagesRes, historyRes] =
        await Promise.allSettled([
          user?.id ? fetchUserOrders(user.id) : Promise.resolve([]),
          user?.id ? fetchReviewsByUserId(user.id) : Promise.resolve([]),
          user?.id ? fetchUserForumPosts(user.id, 5) : Promise.resolve({ results: [] }),
          user?.id ? fetchConversations() : Promise.resolve([]),
          fetchVisitHistory(),
        ]);

      if (cancelled) return;

      // Orders
      if (ordersRes.status === 'fulfilled') {
        const val = ordersRes.value;
        const list: DashboardOrder[] = Array.isArray(val)
          ? val
          : Array.isArray(val?.results)
            ? val.results
            : [];
        setOrders(list);
      } else {
        setOrders([]);
      }

      // User Reviews
      if (reviewsRes.status === 'fulfilled') {
        const val = reviewsRes.value;
        const list: Review[] = Array.isArray(val)
          ? val
          : Array.isArray(val?.results)
            ? val.results
            : [];
        setUserReviews(
          list.slice(0, 5).map((rev) => ({
            id: rev.id,
            title: rev.product?.title || 'Product Review',
            subtitle:
              rev.comment && rev.comment.length > 72
                ? `${rev.comment.slice(0, 72)}…`
                : rev.comment || 'No written comment',
            href: rev.product?.slug ? `/shop/${rev.product.slug}` : '/profile/my-reviews',
            date: formatShortDate(rev.created_at),
            rating: rev.rating,
          }))
        );
      } else {
        setUserReviews([]);
      }

      // Forum Posts
      if (forumRes.status === 'fulfilled') {
        const val = forumRes.value;
        const list: ForumPost[] = Array.isArray(val)
          ? val
          : Array.isArray(val?.results)
            ? val.results
            : [];
        setForumPosts(
          list.slice(0, 5).map((post) => ({
            id: post.id,
            title: post.title,
            subtitle: post.category?.name || 'Community',
            href: post.slug ? `/forum/${post.slug}` : `/forum/${post.id}`,
            date: formatShortDate(post.created_at),
          }))
        );
      } else {
        setForumPosts([]);
      }

      // Conversations / Messages
      if (messagesRes.status === 'fulfilled') {
        const list: Conversation[] = Array.isArray(messagesRes.value)
          ? messagesRes.value
          : [];
        setRecentMessages(
          list.slice(0, 5).map((conv) => {
            const lastMsg = conv.messages?.[conv.messages.length - 1];
            return {
              id: conv.id,
              title: conv.title || 'Support Conversation',
              subtitle: `${conv.participants?.length || 0} participant${
                (conv.participants?.length || 0) === 1 ? '' : 's'
              }`,
              href: `/profile/messages`,
              date: formatShortDate(lastMsg?.timestamp),
            };
          })
        );
      } else {
        setRecentMessages([]);
      }

      // Recently Visited Products (skip deleted/orphaned items without live catalog data)
      if (historyRes.status === 'fulfilled' && Array.isArray(historyRes.value)) {
        const list: VisitedProduct[] = historyRes.value
          .filter(
            (v: {
              item_id: number;
              product?: { title?: string } | null;
            }) => Boolean(v.product?.title)
          )
          .slice(0, 5)
          .map(
            (v: {
              item_id: number;
              timestamp?: string;
              product?: {
                price?: number | string;
                sale_price?: number | string | null;
                title?: string;
                slug?: string;
                image?: string;
                category?: string | null;
                brand?: string | null;
                sku?: string | null;
                part_number?: string | null;
                stock_quantity?: number | null;
              };
            }) => {
              const regularPrice = Number(v.product?.price) || 0;
              const salePrice = Number(v.product?.sale_price) || 0;
              const hasSale =
                salePrice > 0 && (regularPrice === 0 || salePrice < regularPrice);
              return {
                id: v.item_id,
                title: v.product?.title || `Product #${v.item_id}`,
                slug: v.product?.slug,
                image: v.product?.image,
                price: hasSale ? salePrice : regularPrice,
                originalPrice: hasSale && regularPrice > salePrice ? regularPrice : undefined,
                category: v.product?.category || null,
                brand: v.product?.brand || null,
                sku: v.product?.sku || v.product?.part_number || null,
                stockQuantity:
                  typeof v.product?.stock_quantity === 'number'
                    ? v.product.stock_quantity
                    : null,
                viewedAt: v.timestamp,
              };
            }
          );
        setVisited(list);
      } else {
        setVisited([]);
      }

      setLoading(false);
    };

    loadAll();
    return () => {
      cancelled = true;
    };
  }, [isMounted, authLoading, user?.id]);

  const activeOrderCount = useMemo(
    () =>
      orders.filter((o) => {
        const s = (o.fulfillment || 'pending').toLowerCase();
        return !['delivered', 'completed', 'cancelled', 'refunded'].includes(s);
      }).length,
    [orders]
  );

  const totalSpent = useMemo(
    () =>
      orders
        .filter((o) => {
          const s = (o.fulfillment || o.payment_status || '').toLowerCase();
          return !['cancelled', 'failed', 'refunded'].includes(s);
        })
        .reduce((sum, o) => sum + calculateOrderTotal(o), 0),
    [orders]
  );

  const displayName =
    user?.first_name?.trim() || user?.username?.trim() || 'Driver';

  const vehicleSummary = selectedVehicle?.brand
    ? [
        selectedVehicle.brand,
        selectedVehicle.model,
        selectedVehicle.chassisCode || selectedVehicle.engine,
      ]
        .filter(Boolean)
        .join(' ')
    : null;

  if (!isMounted || loading) {
    return <DashboardSkeleton />;
  }

  const activityItems: Record<ActivityTab, ActivityItem[]> = {
    messages: recentMessages,
    reviews: userReviews,
    forum: forumPosts,
  };

  const tabMeta: Record<
    ActivityTab,
    { label: string; emptyTitle: string; emptySub: string; viewAllHref: string }
  > = {
    messages: {
      label: 'Messages',
      emptyTitle: 'No messages yet',
      emptySub: 'Conversations with our parts & support team will appear here.',
      viewAllHref: '/profile/messages',
    },
    reviews: {
      label: 'Reviews',
      emptyTitle: 'No reviews written yet',
      emptySub: 'Share feedback on genuine parts you have ordered.',
      viewAllHref: '/profile/my-reviews',
    },
    forum: {
      label: 'Forum',
      emptyTitle: 'No forum topics yet',
      emptySub: 'Join Sri Lankan motorists discussing maintenance and fitment.',
      viewAllHref: '/profile/forum',
    },
  };

  const currentActivity = activityItems[activeTab];
  const currentTabMeta = tabMeta[activeTab];

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      <ProfileBreadcrumbs />

      {/* Editorial Welcome Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-[#0B192C] px-6 py-7 sm:px-8 sm:py-8 text-white shadow-[0_14px_38px_-18px_rgba(11,25,44,0.45)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/[0.04] blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 right-24 h-64 w-64 rounded-full bg-[#ff003eeb]/15 blur-3xl"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="min-w-0">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-slate-300/75">
              Customer Overview
            </p>
            <h1 className="mt-2 font-heading text-2xl sm:text-[30px] font-bold tracking-[-0.025em] leading-tight text-white">
              Welcome back, {displayName}
            </h1>
            <p className="mt-1.5 text-sm text-slate-300/85 max-w-xl">
              Track your deliveries, manage your saved vehicles, and revisit genuine OEM parts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/profile/vehicles"
              className="inline-flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/[0.07] hover:bg-white/[0.12] px-4 py-2.5 text-xs font-medium text-slate-100 backdrop-blur-sm transition-colors"
            >
              <Car className="h-4 w-4 text-[#00D4FF]" aria-hidden="true" />
              <span className="max-w-[200px] truncate">
                {vehicleSummary || 'Add your vehicle'}
              </span>
            </Link>

            <Link
              href="/shop"
              className="group inline-flex items-center gap-2 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-[0_10px_22px_-10px_rgba(255,0,62,0.65)] transition-all"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span>Shop Parts</span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>
      </section>

      {/* KPI Metrics Row */}
      <section aria-label="Account summary" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/profile/my-orders"
          className="group rounded-2xl border border-slate-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(11,25,44,0.04)] hover:border-slate-300 hover:shadow-md transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0B192C]/5 text-[#0B192C]">
              <Package className="h-4 w-4" aria-hidden="true" />
            </span>
            <ArrowUpRight
              className="h-4 w-4 text-slate-300 group-hover:text-[#C2002F] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all"
              aria-hidden="true"
            />
          </div>
          <p className="mt-4 text-xs font-medium text-slate-500">My Orders</p>
          <p className="mt-1 font-heading text-2xl font-bold tracking-[-0.02em] text-[#0B1320] tabular-nums">
            {orders.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {activeOrderCount > 0 ? `${activeOrderCount} in progress` : 'Order history'}
          </p>
        </Link>

        <Link
          href="/profile/wishlist"
          className="group rounded-2xl border border-slate-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(11,25,44,0.04)] hover:border-slate-300 hover:shadow-md transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF0F3] text-[#C2002F]">
              <Heart className="h-4 w-4" aria-hidden="true" />
            </span>
            <ArrowUpRight
              className="h-4 w-4 text-slate-300 group-hover:text-[#C2002F] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all"
              aria-hidden="true"
            />
          </div>
          <p className="mt-4 text-xs font-medium text-slate-500">Wishlist</p>
          <p className="mt-1 font-heading text-2xl font-bold tracking-[-0.02em] text-[#0B1320] tabular-nums">
            {wishlist.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Saved parts</p>
        </Link>

        <Link
          href="/profile/my-reviews"
          className="group rounded-2xl border border-slate-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(11,25,44,0.04)] hover:border-slate-300 hover:shadow-md transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <Star className="h-4 w-4" aria-hidden="true" />
            </span>
            <ArrowUpRight
              className="h-4 w-4 text-slate-300 group-hover:text-[#C2002F] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all"
              aria-hidden="true"
            />
          </div>
          <p className="mt-4 text-xs font-medium text-slate-500">My Reviews</p>
          <p className="mt-1 font-heading text-2xl font-bold tracking-[-0.02em] text-[#0B1320] tabular-nums">
            {userReviews.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Verified feedback</p>
        </Link>

        <Link
          href="/profile/wallet"
          className="group rounded-2xl border border-slate-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(11,25,44,0.04)] hover:border-slate-300 hover:shadow-md transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-[#3F7D1E]">
              <Receipt className="h-4 w-4" aria-hidden="true" />
            </span>
            <ArrowUpRight
              className="h-4 w-4 text-slate-300 group-hover:text-[#C2002F] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all"
              aria-hidden="true"
            />
          </div>
          <p className="mt-4 text-xs font-medium text-slate-500">Total Spent</p>
          <p className="mt-1 font-heading text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#0B1320] tabular-nums truncate">
            {convertPrice(totalSpent).formatted}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {activeCurrency} transactions
          </p>
        </Link>
      </section>

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Primary Column: Recent Orders + Recently Viewed Parts */}
        <div className="xl:col-span-7 space-y-6">
          {/* Recent Orders */}
          <section className="rounded-2xl border border-slate-200/85 bg-white shadow-[0_1px_2px_rgba(11,25,44,0.04)] overflow-hidden">
            <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <Package className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <h2 className="font-heading text-base font-bold text-[#0B1320]">
                  Recent Orders
                </h2>
              </div>
              <Link
                href="/profile/my-orders"
                className="text-xs font-semibold text-[#C2002F] hover:text-[#990025] inline-flex items-center gap-1 transition-colors"
              >
                <span>View all</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {orders.length === 0 ? (
              <div className="px-6 py-11 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                  <Package className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="mt-3 text-sm font-semibold text-[#0B1320]">No orders yet</p>
                <p className="mt-1 text-xs text-slate-500 max-w-xs mx-auto">
                  Explore genuine Toyota, Honda, Nissan, and Suzuki parts with 1–2 day island-wide courier delivery.
                </p>
                <Link
                  href="/shop"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#0B192C] hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-white transition-colors"
                >
                  <span>Browse parts</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {orders.slice(0, 5).map((order) => {
                  const items = Array.isArray(order.order_data) ? order.order_data : [];
                  const primaryItem = items[0]?.name || `Order #${order.order_number || order.id}`;
                  const extraCount = items.length > 1 ? ` +${items.length - 1} more` : '';
                  const refCode = order.order_number || `ORD-${order.id}`;
                  const badge = getOrderBadge(order);
                  const total = calculateOrderTotal(order);

                  return (
                    <li key={order.id}>
                      <Link
                        href={`/orders/${order.id}`}
                        className="group flex items-center justify-between gap-4 px-5 sm:px-6 py-4 hover:bg-slate-50/80 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[#0B1320] group-hover:text-[#C2002F] truncate transition-colors">
                            {primaryItem}
                            {extraCount && (
                              <span className="font-normal text-slate-400">{extraCount}</span>
                            )}
                          </p>
                          <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono font-medium text-slate-600">{refCode}</span>
                            {order.created_at && (
                              <>
                                <span aria-hidden="true" className="text-slate-300">•</span>
                                <span>{formatShortDate(order.created_at)}</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right">
                            <p className="font-mono text-sm font-bold text-[#0B1320] tabular-nums">
                              {convertPrice(total).formatted}
                            </p>
                            <span
                              className={`mt-1 inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${badge.style}`}
                            >
                              {badge.label}
                            </span>
                          </div>
                          <ArrowUpRight
                            className="h-4 w-4 text-slate-300 group-hover:text-[#C2002F] transition-colors hidden sm:block"
                            aria-hidden="true"
                          />
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Recently Viewed Parts */}
          <section className="rounded-2xl border border-slate-200/85 bg-white shadow-[0_1px_2px_rgba(11,25,44,0.04)] overflow-hidden">
            <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <h2 className="font-heading text-base font-bold text-[#0B1320]">
                  Recently Viewed Parts
                </h2>
              </div>
              <Link
                href="/profile/history"
                className="text-xs font-semibold text-[#C2002F] hover:text-[#990025] inline-flex items-center gap-1 transition-colors"
              >
                <span>History</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {visited.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                  <Clock className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="mt-3 text-sm font-semibold text-[#0B1320]">No browsing history yet</p>
                <p className="mt-1 text-xs text-slate-500">
                  Parts you view in the catalog will appear here for quick access.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {visited.map((item) => {
                  const metaParts: string[] = [];
                  if (item.category) metaParts.push(item.category);
                  if (
                    item.brand &&
                    item.brand.toLowerCase() !== (item.category || '').toLowerCase()
                  ) {
                    metaParts.push(item.brand);
                  } else if (item.sku && metaParts.length < 2) {
                    metaParts.push(item.sku);
                  }
                  const viewedLabel = formatRelativeViewed(item.viewedAt);
                  if (viewedLabel) metaParts.push(viewedLabel);

                  return (
                    <li key={item.id}>
                      <Link
                        href={item.slug ? `/shop/${item.slug}` : `/shop/${item.id}`}
                        className="group flex items-center gap-4 px-5 sm:px-6 py-3.5 hover:bg-slate-50/80 transition-colors"
                      >
                        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50">
                          {item.image ? (
                            <SafeImage
                              alt={item.title}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              images={[
                                {
                                  image_path: getPublicImageUrl('products', item.id, item.image),
                                },
                              ]}
                              width={48}
                              height={48}
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-slate-300">
                              <Package className="h-5 w-5" aria-hidden="true" />
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[#0B1320] group-hover:text-[#C2002F] truncate transition-colors">
                            {item.title}
                          </p>
                          {metaParts.length > 0 && (
                            <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 min-w-0 truncate">
                              {metaParts.map((part, idx) => (
                                <React.Fragment key={`${item.id}-meta-${idx}`}>
                                  {idx > 0 && (
                                    <span aria-hidden="true" className="text-slate-300">
                                      •
                                    </span>
                                  )}
                                  <span
                                    className={
                                      idx === 0 && item.category
                                        ? 'font-medium text-slate-600 truncate'
                                        : part === item.sku
                                          ? 'font-mono text-[11px] text-slate-500 truncate'
                                          : 'truncate'
                                    }
                                  >
                                    {part}
                                  </span>
                                </React.Fragment>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right">
                            {item.price > 0 ? (
                              <div className="flex items-baseline justify-end gap-1.5">
                                {item.originalPrice && (
                                  <span className="font-mono text-[11px] text-slate-400 line-through tabular-nums">
                                    {convertPrice(item.originalPrice).formatted}
                                  </span>
                                )}
                                <span className="font-mono text-sm font-bold text-[#0B1320] tabular-nums">
                                  {convertPrice(item.price).formatted}
                                </span>
                              </div>
                            ) : (
                              <span className="text-xs font-semibold text-[#C2002F]">
                                View Part
                              </span>
                            )}
                            {item.stockQuantity !== null && item.stockQuantity !== undefined && (
                              <p
                                className={`mt-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                                  item.stockQuantity > 0
                                    ? 'text-[#3F7D1E]'
                                    : 'text-slate-400'
                                }`}
                              >
                                {item.stockQuantity > 0 ? 'In Stock' : 'Out of Stock'}
                              </p>
                            )}
                          </div>
                          <ArrowUpRight
                            className="h-4 w-4 text-slate-300 group-hover:text-[#C2002F] transition-colors hidden sm:block"
                            aria-hidden="true"
                          />
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Right Column: Quick Shortcuts + Tabbed Activity */}
        <div className="xl:col-span-5 space-y-6">
          {/* Quick Shortcuts */}
          <section className="rounded-2xl border border-slate-200/85 bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(11,25,44,0.04)]">
            <h2 className="font-heading text-base font-bold text-[#0B1320] mb-4">
              Quick Actions
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <Link
                href="/shop"
                className="group flex items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 hover:bg-white hover:border-slate-300 hover:shadow-sm p-3.5 transition-all"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FFF0F3] text-[#C2002F]">
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0B1320] truncate">Shop Parts</p>
                  <p className="text-[11px] text-slate-500 truncate">Catalog</p>
                </div>
              </Link>

              <Link
                href="/profile/vehicles"
                className="group flex items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 hover:bg-white hover:border-slate-300 hover:shadow-sm p-3.5 transition-all"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0B192C]/5 text-[#0B192C]">
                  <Car className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0B1320] truncate">My Vehicles</p>
                  <p className="text-[11px] text-slate-500 truncate">Fitment</p>
                </div>
              </Link>

              <Link
                href="/profile/wallet"
                className="group flex items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 hover:bg-white hover:border-slate-300 hover:shadow-sm p-3.5 transition-all"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[#3F7D1E]">
                  <Receipt className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0B1320] truncate">Transactions</p>
                  <p className="text-[11px] text-slate-500 truncate">{activeCurrency} history</p>
                </div>
              </Link>

              <Link
                href="/profile/contact-support"
                className="group flex items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 hover:bg-white hover:border-slate-300 hover:shadow-sm p-3.5 transition-all"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
                  <Headphones className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0B1320] truncate">Support</p>
                  <p className="text-[11px] text-slate-500 truncate">Get help</p>
                </div>
              </Link>
            </div>
          </section>

          {/* Unified Activity Feed (Messages / Reviews / Forum) */}
          <section className="rounded-2xl border border-slate-200/85 bg-white shadow-[0_1px_2px_rgba(11,25,44,0.04)] overflow-hidden">
            <div className="px-5 pt-4 pb-3 border-b border-slate-100">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-heading text-base font-bold text-[#0B1320]">
                  Recent Activity
                </h2>
                <Link
                  href={currentTabMeta.viewAllHref}
                  className="text-xs font-semibold text-[#C2002F] hover:text-[#990025] inline-flex items-center gap-1 transition-colors"
                >
                  <span>View all</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100/80 p-1" role="tablist" aria-label="Activity sections">
                {(
                  [
                    { key: 'messages', label: 'Messages', count: recentMessages.length },
                    { key: 'reviews', label: 'Reviews', count: userReviews.length },
                    { key: 'forum', label: 'Forum', count: forumPosts.length },
                  ] as const
                ).map((tab) => {
                  const selected = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveTab(tab.key)}
                      className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 px-2 text-xs font-semibold transition-all ${
                        selected
                          ? 'bg-white text-[#0B1320] shadow-sm'
                          : 'text-slate-500 hover:text-[#0B1320]'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                          selected ? 'bg-slate-100 text-[#0B1320]' : 'bg-slate-200/70 text-slate-500'
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {currentActivity.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                  {activeTab === 'messages' ? (
                    <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  ) : activeTab === 'reviews' ? (
                    <Star className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <MessagesSquare className="h-4 w-4" aria-hidden="true" />
                  )}
                </div>
                <p className="mt-3 text-sm font-semibold text-[#0B1320]">
                  {currentTabMeta.emptyTitle}
                </p>
                <p className="mt-1 text-xs text-slate-500 max-w-xs mx-auto">
                  {currentTabMeta.emptySub}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {currentActivity.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      className="group flex items-start justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/80 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#0B1320] group-hover:text-[#C2002F] truncate transition-colors">
                          {item.title}
                        </p>
                        {item.subtitle && (
                          <p className="mt-0.5 text-xs text-slate-500 line-clamp-1">
                            {item.subtitle}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        {item.date && (
                          <span className="text-[11px] font-medium text-slate-400">
                            {item.date}
                          </span>
                        )}
                        {typeof item.rating === 'number' && (
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-600">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                            {item.rating}
                          </span>
                        )}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
