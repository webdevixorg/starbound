'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Workflow,
  Layers,
  Mail,
  RefreshCw,
  Landmark,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import {
  BackgroundJobRecord,
  extractApiError,
  fetchBackgroundJobs,
  fetchReplenishmentSchedules,
  fetchWorkflowRuns,
  fetchZohoStatus,
  ReplenishmentScheduleRecord,
  WorkflowRunRecord,
  ZohoStatusResponse,
} from '@/services/apiWorkflows';
import WorkflowRunsTab from '@/components/Admin/Workflows/WorkflowRunsTab';
import JobQueueAndLifecycleTab from '@/components/Admin/Workflows/JobQueueAndLifecycleTab';
import ZohoWebhooksTab from '@/components/Admin/Workflows/ZohoWebhooksTab';

type WorkflowTabKey = 'runs' | 'queue' | 'zoho';

const VALID_TABS: WorkflowTabKey[] = ['runs', 'queue', 'zoho'];

function AdminWorkflowsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<WorkflowTabKey>('runs');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const [runs, setRuns] = useState<WorkflowRunRecord[]>([]);
  const [backgroundJobs, setBackgroundJobs] = useState<BackgroundJobRecord[]>([]);
  const [replenishments, setReplenishments] = useState<ReplenishmentScheduleRecord[]>([]);
  const [zohoStatus, setZohoStatus] = useState<ZohoStatusResponse | null>(null);

  const notify = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Keep active tab synced with ?tab=... query parameter (e.g. Integration Keys sidebar shortcut)
  useEffect(() => {
    const tabParam = searchParams.get('tab') as WorkflowTabKey | null;
    if (tabParam && VALID_TABS.includes(tabParam)) {
      setActiveTab(tabParam);
    } else if (!tabParam) {
      setActiveTab('runs');
    }
  }, [searchParams]);

  const handleSelectTab = (tab: WorkflowTabKey) => {
    setActiveTab(tab);
    const nextUrl = tab === 'runs' ? '/admin/workflows' : `/admin/workflows?tab=${tab}`;
    router.replace(nextUrl, { scroll: false });
  };

  const loadWorkflowData = useCallback(async () => {
    try {
      setLoading(true);
      const [runsRes, jobsRes, repSchedRes, zohoRes] = await Promise.allSettled([
        fetchWorkflowRuns(),
        fetchBackgroundJobs(),
        fetchReplenishmentSchedules(),
        fetchZohoStatus(),
      ]);

      if (runsRes.status === 'fulfilled') setRuns(runsRes.value);
      if (jobsRes.status === 'fulfilled') setBackgroundJobs(jobsRes.value);
      if (repSchedRes.status === 'fulfilled') setReplenishments(repSchedRes.value);
      if (zohoRes.status === 'fulfilled') setZohoStatus(zohoRes.value);

      if (runsRes.status === 'rejected') {
        notify(extractApiError(runsRes.reason, 'Failed to load workflow automation data.'), 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadWorkflowData();
  }, [loadWorkflowData]);

  const waitingApprovals = runs.filter((r) => r.status === 'WAITING_APPROVAL').length;
  const failedRuns = runs.filter((r) => r.status === 'FAILED').length;
  const attentionJobs = backgroundJobs.filter(
    (j) => j.status === 'FAILED' || j.status === 'DEAD',
  ).length;
  const pendingJobs = backgroundJobs.filter(
    (j) => j.status === 'PENDING' || j.status === 'RUNNING',
  ).length;

  const tabs: Array<{ key: WorkflowTabKey; label: string; icon: React.ReactNode; badge?: number }> =
    [
      {
        key: 'runs',
        label: 'Workflow Runs & HITL',
        icon: <Workflow className="w-4 h-4" />,
        badge: waitingApprovals + failedRuns,
      },
      {
        key: 'queue',
        label: 'Job Queue & Lifecycle',
        icon: <Layers className="w-4 h-4" />,
        badge: attentionJobs > 0 ? attentionJobs : pendingJobs,
      },
      {
        key: 'zoho',
        label: 'Zoho & Webhooks',
        icon: <Mail className="w-4 h-4" />,
      },
    ];

  return (
    <div className="min-h-screen bg-slate-50/50 pb-12">
      <div className="mx-auto space-y-6">
        {/* Header */}
        <div className="p-5 sm:p-6 rounded-2xl bg-white/80 backdrop-blur-2xl border border-white/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)] relative overflow-hidden">
          <div className="absolute -top-24 -right-24 w-80 h-80 bg-indigo-500/10 blur-3xl rounded-full pointer-events-none" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex items-center justify-center w-11 h-11 bg-gradient-to-r from-indigo-600 to-[#FF003E] rounded-xl shadow-md shadow-indigo-500/20 text-white shrink-0">
                <Workflow className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-indigo-600 to-[#FF003E] bg-clip-text text-transparent">
                  Workflows &amp; HITL Automation
                </h1>
                <p className="mt-0.5 text-xs sm:text-sm text-gray-600">
                  Order fulfillment pipelines, 08:00 LKT daily ops cron, durable Postgres job queue,
                  6-month replenishments, and Zoho/courier webhooks.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {waitingApprovals > 0 && (
                <button
                  onClick={() => handleSelectTab('runs')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold hover:bg-amber-100"
                >
                  <Clock className="w-3.5 h-3.5" />
                  {waitingApprovals} Awaiting HITL Approval
                </button>
              )}
              {failedRuns + attentionJobs > 0 && (
                <button
                  onClick={() => handleSelectTab(attentionJobs > 0 ? 'queue' : 'runs')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-100"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {failedRuns + attentionJobs} Failed
                </button>
              )}
              <Link
                href="/admin/accounting"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-gray-700 text-xs font-semibold hover:bg-gray-50"
              >
                <Landmark className="w-3.5 h-3.5 text-gray-500" />
                Accounting
              </Link>
              <button
                onClick={() => loadWorkflowData()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-gray-700 text-xs font-semibold hover:bg-gray-50 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh All
              </button>
            </div>
          </div>
        </div>

        {/* Toast Banner */}
        {toast && (
          <div
            className={`px-4 py-3 rounded-xl text-sm font-medium border flex items-center justify-between ${
              toast.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <span>{toast.msg}</span>
            <button onClick={() => setToast(null)} className="text-xs underline ml-4">
              Dismiss
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 bg-white p-2 rounded-2xl border border-gray-100 shadow-sm">
          {tabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => handleSelectTab(tab.key)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                  active
                    ? 'bg-gray-900 text-white shadow-sm'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 text-[10px] rounded-full font-bold ${
                      active ? 'bg-[#FF003E] text-white' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {activeTab === 'runs' && (
          <WorkflowRunsTab
            runs={runs}
            backgroundJobs={backgroundJobs}
            replenishments={replenishments}
            onDataChanged={() => loadWorkflowData()}
            onNotify={notify}
            onOpenQueueTab={() => handleSelectTab('queue')}
          />
        )}

        {activeTab === 'queue' && (
          <JobQueueAndLifecycleTab
            backgroundJobs={backgroundJobs}
            replenishments={replenishments}
            onDataChanged={() => loadWorkflowData()}
            onNotify={notify}
          />
        )}

        {activeTab === 'zoho' && (
          <ZohoWebhooksTab
            zohoStatus={zohoStatus}
            onRefresh={() => loadWorkflowData()}
            onNotify={notify}
          />
        )}
      </div>
    </div>
  );
}

export default function AdminWorkflowsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50/50 p-6">
          <div className="h-24 bg-gray-200/60 rounded-2xl animate-pulse" />
        </div>
      }
    >
      <AdminWorkflowsContent />
    </Suspense>
  );
}
