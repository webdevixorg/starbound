// filepath: c:\Users\infow\Desktop\Github\Starbound Project\starbound\frontend\app\admin\page.tsx
'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import {
  fetchOrders,
  fetchAllReviews,
  fetchProducts,
} from '@/services/apiProducts';
import { fetchForumThreads } from '@/services/forum';
import LoadingSpinner from '@/components/Common/Loading';
import SummaryCard from '@/components/PageComponents/Dashboard/SummeryCard';

export default function AdminDashboard() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  
  const [productCount, setProductCount] = useState<number>(0);
  const [orderCount, setOrderCount] = useState<number>(0);
  const [reviewsCount, setReviewsCount] = useState<number>(0);
  const [forumCount, setForumCount] = useState<number>(0);
  
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    if (!isClient) return;

    const fetchDashboardData = async () => {
      try {
        setLoading(true);

        const [
          productsData,
          ordersData,
          reviewsData,
          forumData,
        ] = await Promise.allSettled([
          fetchProducts('id', 1, 1, []), // Fetch 1 product just to get the total count
          fetchOrders(),
          fetchAllReviews(),
          fetchForumThreads({ pageSize: 1 }), // Fetch 1 thread just to get the total count
        ]);

        if (productsData.status === 'fulfilled') {
          setProductCount(productsData.value.count || 0);
        }
        
        if (ordersData.status === 'fulfilled') {
          setOrderCount(ordersData.value.count || ordersData.value.results?.length || 0);
        }

        if (reviewsData.status === 'fulfilled') {
          setReviewsCount(reviewsData.value.count || reviewsData.value.results?.length || 0);
        }

        if (forumData.status === 'fulfilled') {
          setForumCount(forumData.value.count || forumData.value.results?.length || 0);
        }

      } catch (err) {
        console.error('Failed to fetch admin dashboard data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [isClient]);

  if (!isClient) {
    return (
      <div className="p-6 h-screen flex flex-col gap-6 animate-pulse">
        <div className="h-20 bg-gray-200/50 rounded-2xl w-full"></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-32 bg-gray-200/50 rounded-2xl"></div>
          ))}
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[600px]">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/50">
      <div className="mx-auto">
        {/* Premium Header */}
        <div className="mb-6 p-5 sm:p-6 rounded-2xl bg-white/60 backdrop-blur-2xl border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)] relative overflow-hidden">
          {/* Subtle decorative background gradient */}
          <div className="absolute -top-24 -right-24 w-96 h-96 bg-[#FF003E]/10 blur-3xl rounded-full pointer-events-none"></div>
          <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-blue-500/5 blur-3xl rounded-full pointer-events-none"></div>
          
          <div className="relative z-10 flex items-center gap-4">
            <div className="flex items-center justify-center w-11 h-11 bg-gradient-to-r from-[#FF003E] to-orange-500 rounded-xl shadow-md shadow-orange-500/20 text-white shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-[#FF003E] to-orange-500 bg-clip-text text-transparent">
                Admin Dashboard
              </h1>
              <p className="mt-0.5 text-xs sm:text-sm text-gray-600">
                Welcome back, {user?.first_name || 'Admin'}! Here&apos;s a quick overview of your store.
              </p>
            </div>
          </div>
        </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
        <SummaryCard
          title="Total Products"
          count={productCount}
          href="/admin/products"
          color="blue"
          icon="products"
        />
        <SummaryCard
          title="Total Orders"
          count={orderCount}
          href="/admin/orders"
          color="green"
          icon="orders"
        />
        <SummaryCard
          title="Customer Reviews"
          count={reviewsCount}
          href="/admin/reviews"
          color="yellow"
          icon="reviews"
        />
        <SummaryCard
          title="Forum Threads"
          count={forumCount}
          href="/forum"
          color="purple"
          icon="forum"
        />
      </div>

      {/* Quick Actions Panel */}
      <div className="bg-white/80 backdrop-blur-xl rounded-3xl p-8 shadow-sm border border-gray-100/50">
        <h2 className="text-xl font-bold text-gray-900 mb-8 flex items-center gap-2">
          <svg className="w-5 h-5 text-[#C2002F]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          Management Hub
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Add Product */}
          <Link
            href="/admin/products/add-product"
            className="group relative overflow-hidden rounded-2xl bg-white p-6 hover:bg-gray-50 transition-all duration-300 border border-gray-100 hover:border-[#FF003E]/30 hover:shadow-lg hover:shadow-[#FF003E]/5"
          >
            <div className="absolute top-0 right-0 p-4 opacity-10 transform translate-x-4 -translate-y-4 group-hover:scale-150 transition-transform duration-500 text-[#C2002F]">
               <svg className="w-16 h-16" fill="currentColor" viewBox="0 0 20 20"><path d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" /></svg>
            </div>
            <div className="relative z-10 flex flex-col gap-4">
              <div className="w-12 h-12 rounded-xl bg-orange-50 text-[#C2002F] flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Add New Product</h3>
                <p className="text-xs text-gray-500 mt-1">Create a new listing</p>
              </div>
            </div>
          </Link>

          {/* Manage Menu */}
          <Link
            href="/admin/main-menu"
            className="group relative overflow-hidden rounded-2xl bg-white p-6 hover:bg-gray-50 transition-all duration-300 border border-gray-100 hover:border-blue-500/30 hover:shadow-lg hover:shadow-blue-500/5"
          >
            <div className="absolute top-0 right-0 p-4 opacity-10 transform translate-x-4 -translate-y-4 group-hover:scale-150 transition-transform duration-500 text-blue-500">
               <svg className="w-16 h-16" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M3 5a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM3 10a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM9 15a1 1 0 011-1h6a1 1 0 110 2h-6a1 1 0 01-1-1z" clipRule="evenodd" /></svg>
            </div>
            <div className="relative z-10 flex flex-col gap-4">
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h7" />
                </svg>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Menu Builder</h3>
                <p className="text-xs text-gray-500 mt-1">Configure navigation</p>
              </div>
            </div>
          </Link>

          {/* Manage Reviews */}
          <Link
            href="/admin/reviews"
            className="group relative overflow-hidden rounded-2xl bg-white p-6 hover:bg-gray-50 transition-all duration-300 border border-gray-100 hover:border-yellow-500/30 hover:shadow-lg hover:shadow-yellow-500/5"
          >
            <div className="absolute top-0 right-0 p-4 opacity-10 transform translate-x-4 -translate-y-4 group-hover:scale-150 transition-transform duration-500 text-yellow-500">
               <svg className="w-16 h-16" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>
            </div>
            <div className="relative z-10 flex flex-col gap-4">
              <div className="w-12 h-12 rounded-xl bg-yellow-50 text-yellow-600 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Moderate Reviews</h3>
                <p className="text-xs text-gray-500 mt-1">Approve feedback</p>
              </div>
            </div>
          </Link>

          {/* Manage Categories */}
          <Link
            href="/admin/categories"
            className="group relative overflow-hidden rounded-2xl bg-white p-6 hover:bg-gray-50 transition-all duration-300 border border-gray-100 hover:border-emerald-500/30 hover:shadow-lg hover:shadow-emerald-500/5"
          >
            <div className="absolute top-0 right-0 p-4 opacity-10 transform translate-x-4 -translate-y-4 group-hover:scale-150 transition-transform duration-500 text-emerald-500">
               <svg className="w-16 h-16" fill="currentColor" viewBox="0 0 20 20"><path d="M5 3a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2V5a2 2 0 00-2-2H5zM5 11a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2v-2a2 2 0 00-2-2H5zM11 5a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V5zM11 13a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>
            </div>
            <div className="relative z-10 flex flex-col gap-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                </svg>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Categories</h3>
                <p className="text-xs text-gray-500 mt-1">Organize products</p>
              </div>
            </div>
          </Link>

          {/* Social Media Marketing Studio */}
          <Link
            href="/admin/social-marketing"
            className="group relative overflow-hidden rounded-2xl bg-white p-6 hover:bg-gray-50 transition-all duration-300 border border-gray-100 hover:border-[#FF003E]/30 hover:shadow-lg hover:shadow-[#FF003E]/5"
          >
            <div className="absolute top-0 right-0 p-4 opacity-10 transform translate-x-4 -translate-y-4 group-hover:scale-150 transition-transform duration-500 text-[#C2002F]">
              <svg className="w-16 h-16" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 3a1 1 0 00-1.447-.894L8.763 6H5a3 3 0 000 6h.28l1.771 5.316A1 1 0 008 18h1a1 1 0 001-1v-4.382l6.553 3.276A1 1 0 0018 15V3z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="relative z-10 flex flex-col gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#FFF0F3] text-[#C2002F] flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
                </svg>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Social Marketing</h3>
                <p className="text-xs text-gray-500 mt-1">AI posts, promo cards &amp; UTM</p>
              </div>
            </div>
          </Link>

          {/* Accounting */}
          <Link
            href="/admin/accounting"
            className="group relative overflow-hidden rounded-2xl bg-white p-6 hover:bg-gray-50 transition-all duration-300 border border-gray-100 hover:border-indigo-500/30 hover:shadow-lg hover:shadow-indigo-500/5"
          >
            <div className="absolute top-0 right-0 p-4 opacity-10 transform translate-x-4 -translate-y-4 group-hover:scale-150 transition-transform duration-500 text-indigo-600">
              <svg className="w-16 h-16" fill="currentColor" viewBox="0 0 20 20">
                <path d="M4 4a2 2 0 00-2 2v1h16V6a2 2 0 00-2-2H4z" />
                <path fillRule="evenodd" d="M18 9H2v5a2 2 0 002 2h12a2 2 0 002-2V9zM4 13a1 1 0 011-1h1a1 1 0 110 2H5a1 1 0 01-1-1zm5-1a1 1 0 100 2h1a1 1 0 100-2H9z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="relative z-10 flex flex-col gap-4">
              <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M5 10v8m4-8v8m6-8v8m4-8v8M3 18h18M12 3l9 5H3l9-5z" />
                </svg>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Accounting</h3>
                <p className="text-xs text-gray-500 mt-1">LKAS ledger, bills, POs &amp; COD</p>
              </div>
            </div>
          </Link>

          {/* Workflows & HITL Automation */}
          <Link
            href="/admin/workflows"
            className="group relative overflow-hidden rounded-2xl bg-white p-6 hover:bg-gray-50 transition-all duration-300 border border-gray-100 hover:border-purple-500/30 hover:shadow-lg hover:shadow-purple-500/5"
          >
            <div className="absolute top-0 right-0 p-4 opacity-10 transform translate-x-4 -translate-y-4 group-hover:scale-150 transition-transform duration-500 text-purple-600">
              <svg className="w-16 h-16" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="relative z-10 flex flex-col gap-4">
              <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Workflows</h3>
                <p className="text-xs text-gray-500 mt-1">Fulfillment, daily ops &amp; job queue</p>
              </div>
            </div>
          </Link>

          {/* Logivis Mail */}
          <Link
            href="/admin/mail"
            className="group relative overflow-hidden rounded-2xl bg-white p-6 hover:bg-gray-50 transition-all duration-300 border border-gray-100 hover:border-rose-500/30 hover:shadow-lg hover:shadow-rose-500/5"
          >
            <div className="absolute top-0 right-0 p-4 opacity-10 transform translate-x-4 -translate-y-4 group-hover:scale-150 transition-transform duration-500 text-[#FF003E]">
              <svg className="w-16 h-16" fill="currentColor" viewBox="0 0 20 20">
                <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
                <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
              </svg>
            </div>
            <div className="relative z-10 flex flex-col gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#FFF0F3] text-[#FF003E] flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Mail</h3>
                <p className="text-xs text-gray-500 mt-1">Inbox, Sent &amp; Compose via Zoho</p>
              </div>
            </div>
          </Link>

          {/* Integrations & API Key Vault */}
          <Link
            href="/admin/integrations"
            className="group relative overflow-hidden rounded-2xl bg-white p-6 hover:bg-gray-50 transition-all duration-300 border border-gray-100 hover:border-teal-500/30 hover:shadow-lg hover:shadow-teal-500/5"
          >
            <div className="absolute top-0 right-0 p-4 opacity-10 transform translate-x-4 -translate-y-4 group-hover:scale-150 transition-transform duration-500 text-teal-600">
              <svg className="w-16 h-16" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 8a6 6 0 01-7.743 5.743L10 14l-1 1-1 1H6v2H2v-4l4.257-4.257A6 6 0 1118 8zm-6-4a1 1 0 100 2 2 2 0 012 2 1 1 0 102 0 4 4 0 00-4-4z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="relative z-10 flex flex-col gap-4">
              <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                </svg>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Integrations &amp; Keys</h3>
                <p className="text-xs text-gray-500 mt-1">Gemini AI, Zoho, Courier &amp; Cron</p>
              </div>
            </div>
          </Link>
        </div>
      </div>
    </div>
    </div>
  );
}
