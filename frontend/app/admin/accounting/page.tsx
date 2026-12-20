'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Landmark,
  BookOpenCheck,
  Workflow,
  FileSpreadsheet,
  Truck,
  Mail,
  RefreshCw,
  FileText,
  ShoppingBag,
} from 'lucide-react';
import {
  AccountRecord,
  BackgroundJobRecord,
  CourierShipmentRecord,
  extractApiError,
  fetchAccounts,
  fetchBackgroundJobs,
  fetchCourierShipments,
  fetchFinancialReports,
  fetchJournalEntries,
  fetchPurchaseOrders,
  fetchRefundRequests,
  fetchReplenishmentSchedules,
  fetchTaxInvoices,
  fetchVendorBills,
  fetchWorkflowRuns,
  fetchZohoStatus,
  FinancialReportsResponse,
  JournalEntryRecord,
  PurchaseOrderRecord,
  RefundRequestRecord,
  ReplenishmentScheduleRecord,
  TaxInvoiceRecord,
  VendorBillRecord,
  WorkflowRunRecord,
  ZohoStatusResponse,
} from '@/services/apiAccounting';
import FinancialReportsTab from '@/components/Admin/Accounting/FinancialReportsTab';
import LedgerAndAccountsTab from '@/components/Admin/Accounting/LedgerAndAccountsTab';
import WorkflowRunsTab from '@/components/Admin/Accounting/WorkflowRunsTab';
import VendorBillsTab from '@/components/Admin/Accounting/VendorBillsTab';
import CourierCodTab from '@/components/Admin/Accounting/CourierCodTab';
import ZohoWebhooksTab from '@/components/Admin/Accounting/ZohoWebhooksTab';
import InvoicesAndRefundsTab from '@/components/Admin/Accounting/InvoicesAndRefundsTab';
import PurchaseOrdersTab from '@/components/Admin/Accounting/PurchaseOrdersTab';

type TabKey =
  | 'reports'
  | 'ledger'
  | 'workflows'
  | 'invoices'
  | 'pos'
  | 'bills'
  | 'courier'
  | 'zoho';

export default function AdminAccountingPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('reports');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const [reports, setReports] = useState<FinancialReportsResponse | null>(null);
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [journals, setJournals] = useState<JournalEntryRecord[]>([]);
  const [runs, setRuns] = useState<WorkflowRunRecord[]>([]);
  const [backgroundJobs, setBackgroundJobs] = useState<BackgroundJobRecord[]>([]);
  const [replenishments, setReplenishments] = useState<ReplenishmentScheduleRecord[]>([]);
  const [invoices, setInvoices] = useState<TaxInvoiceRecord[]>([]);
  const [refunds, setRefunds] = useState<RefundRequestRecord[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrderRecord[]>([]);
  const [bills, setBills] = useState<VendorBillRecord[]>([]);
  const [shipments, setShipments] = useState<CourierShipmentRecord[]>([]);
  const [zohoStatus, setZohoStatus] = useState<ZohoStatusResponse | null>(null);

  const notify = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadAllData = useCallback(
    async (reportParams?: { date_from?: string; date_to?: string }) => {
      try {
        setLoading(true);
        const [
          repRes,
          accRes,
          jourRes,
          runsRes,
          jobsRes,
          repSchedRes,
          invRes,
          refRes,
          poRes,
          billsRes,
          shipRes,
          zohoRes,
        ] = await Promise.allSettled([
          fetchFinancialReports(reportParams),
          fetchAccounts(),
          fetchJournalEntries(),
          fetchWorkflowRuns(),
          fetchBackgroundJobs(),
          fetchReplenishmentSchedules(),
          fetchTaxInvoices(),
          fetchRefundRequests(),
          fetchPurchaseOrders(),
          fetchVendorBills(),
          fetchCourierShipments(),
          fetchZohoStatus(),
        ]);

        if (repRes.status === 'fulfilled') setReports(repRes.value);
        if (accRes.status === 'fulfilled') setAccounts(accRes.value);
        if (jourRes.status === 'fulfilled') setJournals(jourRes.value);
        if (runsRes.status === 'fulfilled') setRuns(runsRes.value);
        if (jobsRes.status === 'fulfilled') setBackgroundJobs(jobsRes.value);
        if (repSchedRes.status === 'fulfilled') setReplenishments(repSchedRes.value);
        if (invRes.status === 'fulfilled') setInvoices(invRes.value);
        if (refRes.status === 'fulfilled') setRefunds(refRes.value);
        if (poRes.status === 'fulfilled') setPurchaseOrders(poRes.value);
        if (billsRes.status === 'fulfilled') setBills(billsRes.value);
        if (shipRes.status === 'fulfilled') setShipments(shipRes.value);
        if (zohoRes.status === 'fulfilled') setZohoStatus(zohoRes.value);

        if (repRes.status === 'rejected') {
          notify(extractApiError(repRes.reason, 'Failed to load accounting data.'), 'error');
        }
      } finally {
        setLoading(false);
      }
    },
    [notify],
  );

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab') as TabKey | null;
      const validTabs: TabKey[] = [
        'reports',
        'ledger',
        'workflows',
        'invoices',
        'pos',
        'bills',
        'courier',
        'zoho',
      ];
      if (tabParam && validTabs.includes(tabParam)) {
        setActiveTab(tabParam);
      }
    }
    loadAllData();
  }, [loadAllData]);

  const waitingApprovals = reports?.summary.waiting_approvals_count ?? 0;
  const unsettledCod = reports?.summary.unsettled_cod_count ?? 0;

  const tabs: Array<{ key: TabKey; label: string; icon: React.ReactNode; badge?: number }> = [
    { key: 'reports', label: 'Financials', icon: <FileSpreadsheet className="w-4 h-4" /> },
    { key: 'ledger', label: 'COA & Ledger', icon: <BookOpenCheck className="w-4 h-4" /> },
    {
      key: 'workflows',
      label: 'Workflows & Queue',
      icon: <Workflow className="w-4 h-4" />,
      badge: runs.filter((r) => r.status === 'WAITING_APPROVAL' || r.status === 'FAILED').length,
    },
    {
      key: 'invoices',
      label: 'Invoices & Refunds',
      icon: <FileText className="w-4 h-4" />,
      badge: refunds.filter((r) => r.status === 'WAITING_APPROVAL').length,
    },
    {
      key: 'pos',
      label: 'Purchase Orders',
      icon: <ShoppingBag className="w-4 h-4" />,
      badge: purchaseOrders.filter((p) => p.status === 'WAITING_APPROVAL').length,
    },
    {
      key: 'bills',
      label: 'Vendor Bills (AP)',
      icon: <Landmark className="w-4 h-4" />,
      badge: bills.filter((b) => b.status === 'WAITING_APPROVAL').length,
    },
    {
      key: 'courier',
      label: 'Courier & COD',
      icon: <Truck className="w-4 h-4" />,
      badge: unsettledCod,
    },
    { key: 'zoho', label: 'Zoho & Webhooks', icon: <Mail className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-50/50 pb-12">
      <div className="mx-auto space-y-6">
        {/* Header */}
        <div className="p-5 sm:p-6 rounded-2xl bg-white/80 backdrop-blur-2xl border border-white/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)] relative overflow-hidden">
          <div className="absolute -top-24 -right-24 w-80 h-80 bg-[#FF003E]/10 blur-3xl rounded-full pointer-events-none" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex items-center justify-center w-11 h-11 bg-gradient-to-r from-[#FF003E] to-orange-500 rounded-xl shadow-md shadow-orange-500/20 text-white shrink-0">
                <Landmark className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-[#FF003E] to-orange-500 bg-clip-text text-transparent">
                  Accounting &amp; HITL Automation Hub
                </h1>
                <p className="mt-0.5 text-xs sm:text-sm text-gray-600">
                  LKAS double-entry bookkeeping, durable Postgres job queue, PDF invoices, AI bill extraction, low-stock POs, and COD reconciliation.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {waitingApprovals > 0 && (
                <button
                  onClick={() => setActiveTab('workflows')}
                  className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold"
                >
                  {waitingApprovals} Awaiting HITL Approval
                </button>
              )}
              <button
                onClick={() => loadAllData()}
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
                onClick={() => setActiveTab(tab.key)}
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

        {activeTab === 'reports' && (
          <FinancialReportsTab
            reports={reports}
            loading={loading}
            onRefresh={(params) => loadAllData(params)}
          />
        )}

        {activeTab === 'ledger' && (
          <LedgerAndAccountsTab
            accounts={accounts}
            journals={journals}
            onDataChanged={() => loadAllData()}
            onNotify={notify}
          />
        )}

        {activeTab === 'workflows' && (
          <WorkflowRunsTab
            runs={runs}
            backgroundJobs={backgroundJobs}
            replenishments={replenishments}
            onDataChanged={() => loadAllData()}
            onNotify={notify}
          />
        )}

        {activeTab === 'invoices' && (
          <InvoicesAndRefundsTab
            invoices={invoices}
            refunds={refunds}
            onDataChanged={() => loadAllData()}
            onNotify={notify}
          />
        )}

        {activeTab === 'pos' && (
          <PurchaseOrdersTab
            purchaseOrders={purchaseOrders}
            onDataChanged={() => loadAllData()}
            onNotify={notify}
          />
        )}

        {activeTab === 'bills' && (
          <VendorBillsTab
            bills={bills}
            accounts={accounts}
            onDataChanged={() => loadAllData()}
            onNotify={notify}
          />
        )}

        {activeTab === 'courier' && (
          <CourierCodTab
            shipments={shipments}
            onDataChanged={() => loadAllData()}
            onNotify={notify}
          />
        )}

        {activeTab === 'zoho' && (
          <ZohoWebhooksTab
            zohoStatus={zohoStatus}
            onRefresh={() => loadAllData()}
            onNotify={notify}
          />
        )}
      </div>
    </div>
  );
}
