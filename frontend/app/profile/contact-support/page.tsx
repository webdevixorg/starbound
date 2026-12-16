'use client';
import ProfileBreadcrumbs from '@/components/UI/ProfileBreadcrumbs';


import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import LoadingSpinner from '@/components/Common/Loading';
import ModalAlert from '@/components/Modals/ModalAlert';
import { contactSupportAPI, SupportTicket } from '@/services/apiSupport';

const STATUS_COLORS = {
  open: 'bg-sky-100/80 text-sky-800 border border-[#FF003E]/30/80',
  in_progress: 'bg-amber-100/80 text-amber-800 border border-amber-200/80',
  resolved: 'bg-emerald-100/80 text-emerald-800 border border-emerald-200/80',
  closed: 'bg-slate-100/80 text-slate-800 border border-slate-200/80',
  reopened: 'bg-purple-100/80 text-purple-800 border border-purple-200/80',
} as const;

interface HelpCenterState {
  loading: boolean;
  tickets: SupportTicket[];
  filteredTickets: SupportTicket[];
  error: string | null;
  showErrorModal: boolean;
  isClient: boolean;
}

const HELP_CATEGORIES = [
  { id: 'all', label: 'All Tickets', icon: '📋' },
  { id: 'open', label: 'Open Tickets', icon: '🔓' },
  { id: 'in-progress', label: 'In Progress', icon: '⏳' },
  { id: 'resolved', label: 'Resolved', icon: '✅' },
  { id: 'closed', label: 'Closed', icon: '🔒' },
] as const;

const TICKET_CATEGORIES = [
  { value: 'general', label: 'General Support' },
  { value: 'technical', label: 'Technical Issue' },
  { value: 'billing', label: 'Billing & Payment' },
  { value: 'account', label: 'Account Management' },
  { value: 'booking', label: 'Booking Assistance' },
  { value: 'refund', label: 'Refund Request' },
] as const;

const PRIORITY_LEVELS = [
  { value: 'low', label: 'Low', color: 'bg-emerald-100/80 text-emerald-800 border border-emerald-200/80' },
  { value: 'medium', label: 'Medium', color: 'bg-amber-100/80 text-amber-800 border border-amber-200/80' },
  { value: 'high', label: 'High', color: 'bg-orange-100/80 text-orange-800 border border-orange-200/80' },
  { value: 'urgent', label: 'Urgent', color: 'bg-rose-100/80 text-rose-800 border border-rose-200/80' },
] as const;

export default function HelpCenterPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<string>(
    searchParams?.get('tab') || 'all'
  );

  const [state, setState] = useState<HelpCenterState>({
    loading: true,
    tickets: [],
    filteredTickets: [],
    error: null,
    showErrorModal: false,
    isClient: false,
  });

  // Ensure client-side rendering
  useEffect(() => {
    setState((prev) => ({ ...prev, isClient: true }));
  }, []);

  // Redirect if not authenticated
  useEffect(() => {
    if (state.isClient && !user) {
      router.push('/signin/');
    }
  }, [user, router, state.isClient]);

  // Load tickets
  const loadTickets = useCallback(async () => {
    if (!state.isClient || !user) return;

    setState((prev) => ({ ...prev, loading: true, error: null }));

    try {
      const response = await contactSupportAPI.getTickets();
      const tickets = response.results;

      setState((prev) => ({
        ...prev,
        tickets,
        loading: false,
      }));
    } catch (error) {
      console.error('Error fetching tickets:', error);
      setState((prev) => ({
        ...prev,
        error: 'Failed to load support tickets. Please try again.',
        showErrorModal: true,
        loading: false,
      }));
    }
  }, [state.isClient, user]);

  // Initial load
  useEffect(() => {
    if (state.isClient && user) {
      loadTickets();
    }
  }, [loadTickets, state.isClient, user]);

  // Filter tickets based on active tab
  useEffect(() => {
    const filtered =
      activeTab === 'all'
        ? state.tickets
        : state.tickets.filter((ticket) => ticket.status === activeTab);

    setState((prev) => ({ ...prev, filteredTickets: filtered }));
  }, [state.tickets, activeTab]);

  // Handle tab change with URL update
  const handleTabChange = useCallback(
    (tab: string) => {
      setActiveTab(tab);
      const params = new URLSearchParams(searchParams?.toString() || '');
      params.set('tab', tab);
      router.replace(`/profile/contact-support?${params.toString()}`);
    },
    [router, searchParams]
  );

  // Format date
  const formatDate = useCallback((dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }, []);

  // Get priority badge
  const getPriorityBadge = useCallback((priority: string) => {
    const priorityConfig = PRIORITY_LEVELS.find((p) => p.value === priority);
    return priorityConfig || PRIORITY_LEVELS[1]; // Default to medium
  }, []);

  // Get ticket count for category
  const getTicketCount = useCallback(
    (categoryId: string) => {
      if (categoryId === 'all') {
        return state.tickets.length;
      }
      return state.tickets.filter((ticket) => ticket.status === categoryId)
        .length;
    },
    [state.tickets]
  );

  // Sidebar component
  const Sidebar = useMemo(
    () => (
      <div className="w-full lg:w-72 bg-white/60 backdrop-blur-2xl rounded-3xl border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-6 shrink-0 h-fit">
        <div className="pb-4 mb-4 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-900">Help Center</h2>
          <p className="text-xs font-medium text-gray-500 mt-0.5">
            Manage your support tickets
          </p>
        </div>

        <nav>
          <ul className="space-y-1.5">
            {HELP_CATEGORIES.map((category) => (
              <li key={category.id}>
                <button
                  onClick={() => handleTabChange(category.id)}
                  className={`w-full flex items-center justify-between px-4 py-3 text-sm font-semibold rounded-2xl transition-all duration-200 ${
                    activeTab === category.id
                      ? 'bg-gradient-to-r from-[#FF003E] to-orange-500 text-white shadow-md shadow-orange-500/20'
                      : 'text-gray-600 hover:bg-white/80 hover:text-gray-900'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span>{category.icon}</span>
                    <span>{category.label}</span>
                  </div>
                  <span
                    className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${
                      activeTab === category.id
                        ? 'bg-white/20 text-white'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {getTicketCount(category.id)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="pt-6 mt-6 border-t border-gray-100">
          <button
            onClick={() => router.push('/profile/contact-support/new')}
            className="w-full flex items-center justify-center px-4 py-3 bg-gradient-to-r from-[#FF003E] to-orange-500 hover:from-[#c85008] hover:to-orange-600 text-white text-sm font-semibold rounded-2xl shadow-lg shadow-orange-500/20 transition-all"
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
                d="M12 4v16m8-8H4"
              />
            </svg>
            New Ticket
          </button>
        </div>
      </div>
    ),
    [activeTab, getTicketCount, handleTabChange, router]
  );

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

  return (
    <div className="mx-auto relative z-10">
        <ProfileBreadcrumbs />

        {/* Header Card */}
        <div className="mb-6 p-5 sm:p-6 rounded-2xl bg-white/60 backdrop-blur-2xl border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)] relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
                  d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-[#FF003E] to-orange-500 bg-clip-text text-transparent">
                Contact Support
              </h1>
              <p className="mt-0.5 text-xs sm:text-sm text-gray-600">
                Manage your support tickets and get assistance.
              </p>
            </div>
          </div>

          <button
            onClick={() => router.push('/profile/contact-support/new')}
            className="inline-flex items-center justify-center px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl text-white bg-gradient-to-r from-[#FF003E] to-orange-500 hover:from-[#c85008] hover:to-orange-600 shadow-md shadow-orange-500/20 transition-all"
          >
            <svg
              className="w-5 h-5 mr-2"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 4v16m8-8H4"
              />
            </svg>
            New Ticket
          </button>
        </div>

        {/* Content Layout */}
        <div className="flex flex-col lg:flex-row gap-8">
          {Sidebar}

          {/* Main Content */}
          <div className="flex-1 bg-white/60 backdrop-blur-2xl rounded-3xl border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-6 sm:p-8">
            <div className="flex items-center justify-between pb-6 mb-6 border-b border-gray-100">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  {HELP_CATEGORIES.find((c) => c.id === activeTab)?.label ||
                    'Help Center'}
                </h2>
                <p className="text-xs font-medium text-gray-500 mt-1">
                  {state.filteredTickets.length} ticket
                  {state.filteredTickets.length !== 1 ? 's' : ''} found
                </p>
              </div>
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
                    <p className="text-sm font-medium text-red-700">{state.error}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Tickets List */}
            {state.filteredTickets.length > 0 ? (
              <div className="space-y-4">
                {state.filteredTickets.map((ticket) => {
                  const priorityBadge = getPriorityBadge(ticket.priority);
                  return (
                    <div
                      key={ticket.id}
                      className="bg-white/80 hover:bg-white rounded-2xl border border-gray-200/80 p-6 shadow-sm hover:shadow-md transition-all cursor-pointer group"
                      onClick={() =>
                        router.push(`/profile/contact-support/${ticket.id}`)
                      }
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2.5 mb-2.5">
                            <h3 className="text-base font-bold text-gray-900 group-hover:text-[#C2002F] transition-colors">
                              {ticket.subject}
                            </h3>
                            <span
                              className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${
                                STATUS_COLORS[ticket.status]
                              }`}
                            >
                              {ticket.status.replace('_', ' ')}
                            </span>
                            <span
                              className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${priorityBadge.color}`}
                            >
                              {priorityBadge.label} Priority
                            </span>
                          </div>

                          <p className="text-xs font-medium text-gray-500 mb-3">
                            Category:{' '}
                            <span className="font-semibold text-gray-700">
                              {TICKET_CATEGORIES.find(
                                (c) => c.value === ticket.category
                              )?.label || ticket.category}
                            </span>
                          </p>

                          <div className="flex flex-wrap items-center text-xs font-medium text-gray-400 gap-x-4 gap-y-1">
                            <span>Created: {formatDate(ticket.created_at)}</span>
                            <span>•</span>
                            <span>ID: #{ticket.ticket_id}</span>
                            <span>•</span>
                            <span>Updated: {formatDate(ticket.updated_at)}</span>
                          </div>
                        </div>

                        <div className="w-8 h-8 rounded-full bg-orange-50 text-[#C2002F] flex items-center justify-center group-hover:bg-[#ff003eeb] group-hover:text-white transition-all shrink-0">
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
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-16">
                <div className="w-16 h-16 bg-orange-50 text-[#C2002F] rounded-2xl mx-auto mb-4 flex items-center justify-center border border-orange-100">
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
                      d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                    />
                  </svg>
                </div>
                <h3 className="text-lg font-bold text-gray-900 mb-1">
                  No tickets found
                </h3>
                <p className="text-sm text-gray-500 mb-6 max-w-sm mx-auto">
                  {activeTab === 'all'
                    ? "You haven't created any support tickets yet."
                    : `No ${activeTab.replace('_', ' ')} tickets found.`}
                </p>
                <button
                  onClick={() => router.push('/profile/contact-support/new')}
                  className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-[#FF003E] to-orange-500 hover:from-[#c85008] hover:to-orange-600 text-white text-sm font-semibold rounded-xl shadow-lg shadow-orange-500/25 transition-all"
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
                      d="M12 4v16m8-8H4"
                    />
                  </svg>
                  Create Your First Ticket
                </button>
              </div>
            )}
          </div>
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
