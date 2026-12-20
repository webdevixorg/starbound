'use client';

import React, { useState } from 'react';
import {
  Play,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Layers,
  Mail,
} from 'lucide-react';
import {
  approveWorkflowRun,
  BackgroundJobRecord,
  drainBackgroundJobs,
  extractApiError,
  rejectWorkflowRun,
  ReplenishmentScheduleRecord,
  requeueBackgroundJob,
  retryWorkflowRun,
  runDailyOpsAudit,
  runDueReplenishments,
  triggerOrderFulfillment,
  WorkflowRunRecord,
  WorkflowStatus,
} from '@/services/apiWorkflows';

interface Props {
  runs: WorkflowRunRecord[];
  backgroundJobs?: BackgroundJobRecord[];
  replenishments?: ReplenishmentScheduleRecord[];
  onDataChanged: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
  onOpenQueueTab?: () => void;
}

const STATUS_BADGE: Record<WorkflowStatus, string> = {
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  WAITING_APPROVAL: 'bg-amber-50 text-amber-800 border-amber-200',
  RUNNING: 'bg-blue-50 text-blue-700 border-blue-200',
  FAILED: 'bg-red-50 text-red-700 border-red-200',
  REJECTED: 'bg-gray-100 text-gray-600 border-gray-200',
};

export default function WorkflowRunsTab({
  runs,
  backgroundJobs = [],
  replenishments = [],
  onDataChanged,
  onNotify,
  onOpenQueueTab,
}: Props) {
  const [orderIdInput, setOrderIdInput] = useState('');
  const [triggeringOrder, setTriggeringOrder] = useState(false);
  const [runningDailyOps, setRunningDailyOps] = useState(false);
  const [drainingQueue, setDrainingQueue] = useState(false);
  const [runningReplenish, setRunningReplenish] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const filteredRuns =
    statusFilter === 'ALL' ? runs : runs.filter((r) => r.status === statusFilter);

  const handleDrainQueue = async () => {
    try {
      setDrainingQueue(true);
      const res = await drainBackgroundJobs();
      onNotify(
        `Durable queue drained: ${res.processed_count} job(s) processed, ${res.reclaimed_background_jobs} stale job(s) reclaimed, ${res.recovered_stale_videos} stale video(s) recovered.`,
      );
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to drain background job queue.'), 'error');
    } finally {
      setDrainingQueue(false);
    }
  };

  const handleRunReplenishments = async () => {
    try {
      setRunningReplenish(true);
      const res = await runDueReplenishments();
      onNotify(
        `6-Month Replenishment Campaign: ${res.sent_count} sent, ${res.skipped_count} skipped, ${res.failed_count} failed.`,
      );
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to run replenishment reminders.'), 'error');
    } finally {
      setRunningReplenish(false);
    }
  };

  const handleRequeueJob = async (job: BackgroundJobRecord) => {
    try {
      setBusyId(job.id);
      await requeueBackgroundJob(job.id);
      onNotify(`Re-queued durable job ${job.idempotency_key}.`);
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to requeue background job.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleTriggerOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(orderIdInput.trim());
    if (!Number.isInteger(num) || num <= 0) {
      onNotify('Enter a valid numeric Order ID.', 'error');
      return;
    }
    try {
      setTriggeringOrder(true);
      const run = await triggerOrderFulfillment(num);
      onNotify(
        `Order #${num} workflow ${run.status}: ${run.completed_steps.length} checkpoint(s) completed.`,
        run.status === 'FAILED' ? 'error' : 'success',
      );
      setOrderIdInput('');
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to run order fulfillment workflow.'), 'error');
    } finally {
      setTriggeringOrder(false);
    }
  };

  const handleDailyOps = async () => {
    try {
      setRunningDailyOps(true);
      const run = await runDailyOpsAudit();
      onNotify(
        `Daily Ops Audit ${run.status}: recovered stale jobs, drafted low-stock POs, flagged COD & unpaid bills, and captured finance snapshot.`,
      );
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Daily Ops Audit failed.'), 'error');
    } finally {
      setRunningDailyOps(false);
    }
  };

  const handleAction = async (
    run: WorkflowRunRecord,
    action: 'approve' | 'reject' | 'retry',
  ) => {
    try {
      setBusyId(run.id);
      if (action === 'approve') {
        await approveWorkflowRun(run.id);
        onNotify(`Approved workflow ${run.event_key}.`);
      } else if (action === 'reject') {
        const reason = window.prompt('Optional rejection reason:', '') ?? '';
        await rejectWorkflowRun(run.id, reason);
        onNotify(`Rejected workflow ${run.event_key}.`);
      } else {
        const updated = await retryWorkflowRun(run.id);
        onNotify(
          `Retried ${run.event_key} from last checkpoint → ${updated.status}.`,
          updated.status === 'FAILED' ? 'error' : 'success',
        );
      }
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, `Failed to ${action} workflow run.`), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Operational Runners */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <form
          onSubmit={handleTriggerOrder}
          className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3"
        >
          <h3 className="font-semibold text-gray-900">Run Order Fulfillment Pipeline</h3>
          <p className="text-xs text-gray-500">
            Executes checkpoints:{' '}
            <span className="font-mono">
              reserve_inventory → post_ledger → generate_invoice → book_courier → send_receipt
            </span>
            .
          </p>
          <div className="flex gap-2">
            <input
              type="number"
              min="1"
              placeholder="Order ID (e.g. 224)"
              value={orderIdInput}
              onChange={(e) => setOrderIdInput(e.target.value)}
              className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FF003E]/30"
            />
            <button
              type="submit"
              disabled={triggeringOrder}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF003E] to-orange-500 text-white text-sm font-semibold hover:opacity-95 disabled:opacity-50"
            >
              <Play className="w-4 h-4" />
              {triggeringOrder ? 'Running...' : 'Execute'}
            </button>
          </div>
        </form>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex flex-col justify-between space-y-3">
          <div>
            <h3 className="font-semibold text-gray-900">08:00 LKT Daily Ops Cron</h3>
            <p className="text-xs text-gray-500 mt-1">
              Recovers stale jobs, scans low stock, auto-drafts supplier POs (HITL), flags overdue
              COD, sends due replenishments &amp; snapshots financials.
            </p>
          </div>
          <div>
            <button
              onClick={handleDailyOps}
              disabled={runningDailyOps}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800 disabled:opacity-50"
            >
              <CalendarClock className="w-4 h-4" />
              {runningDailyOps ? 'Running Daily Audit...' : 'Run Daily Ops Now'}
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex flex-col justify-between space-y-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold text-gray-900 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-indigo-600" />
                Postgres Job Queue &amp; Lifecycle
              </h3>
              {onOpenQueueTab && (
                <button
                  type="button"
                  onClick={onOpenQueueTab}
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  Inspect Queue →
                </button>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-1">
              {backgroundJobs.length} queued/recent durable jobs · {replenishments.length} scheduled
              6-month replenishment reminders.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleDrainQueue}
              disabled={drainingQueue}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white text-gray-800 text-xs font-semibold hover:bg-gray-50 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${drainingQueue ? 'animate-spin' : ''}`} />
              Drain Queue
            </button>
            <button
              onClick={handleRunReplenishments}
              disabled={runningReplenish}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-800 text-xs font-semibold hover:bg-indigo-100 disabled:opacity-50"
            >
              <Mail className="w-3.5 h-3.5" />
              Send Due Replenishments
            </button>
          </div>
        </div>
      </div>

      {/* Failed / Dead Durable Jobs Alert Box */}
      {backgroundJobs.some((j) => j.status === 'FAILED' || j.status === 'DEAD') && (
        <div className="bg-white rounded-2xl border border-red-200 p-4 space-y-2">
          <h4 className="text-xs font-bold uppercase text-red-700">
            Durable Background Jobs Needing Attention
          </h4>
          {backgroundJobs
            .filter((j) => j.status === 'FAILED' || j.status === 'DEAD')
            .slice(0, 10)
            .map((job) => (
              <div
                key={job.id}
                className="flex flex-wrap items-center justify-between gap-2 text-xs p-2.5 rounded-lg bg-red-50/70"
              >
                <div>
                  <span className="font-mono font-bold text-red-900">{job.idempotency_key}</span>
                  <span className="ml-2 text-red-700">
                    ({job.status} · {job.attempts}/{job.max_attempts})
                  </span>
                  {job.last_error && (
                    <div className="text-red-700 font-mono truncate max-w-xl">{job.last_error}</div>
                  )}
                </div>
                <button
                  onClick={() => handleRequeueJob(job)}
                  disabled={busyId === job.id}
                  className="px-2.5 py-1 rounded-lg bg-gray-900 text-white font-semibold hover:bg-gray-800 disabled:opacity-50"
                >
                  Requeue
                </button>
              </div>
            ))}
        </div>
      )}

      {/* Runs List */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-semibold text-gray-900">
            Durable Workflow Execution Log ({filteredRuns.length})
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {['ALL', 'WAITING_APPROVAL', 'FAILED', 'COMPLETED', 'RUNNING', 'REJECTED'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                  statusFilter === st
                    ? 'bg-gray-900 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {st.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        {filteredRuns.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500 border border-dashed border-gray-200 rounded-xl">
            No workflow runs match this filter yet.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredRuns.map((run) => {
              const isExpanded = expandedId === run.id;
              return (
                <div
                  key={run.id}
                  className="rounded-xl border border-gray-200 p-4 space-y-3 bg-white"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            STATUS_BADGE[run.status]
                          }`}
                        >
                          {run.status === 'COMPLETED' && <CheckCircle2 className="w-3 h-3" />}
                          {run.status === 'WAITING_APPROVAL' && <Clock className="w-3 h-3" />}
                          {run.status === 'FAILED' && <AlertTriangle className="w-3 h-3" />}
                          {run.status === 'REJECTED' && <XCircle className="w-3 h-3" />}
                          {run.status}
                        </span>
                        <span className="font-mono text-xs font-bold text-gray-900">
                          {run.event_key}
                        </span>
                        <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                          {run.department}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500">
                        Workflow: <span className="font-medium text-gray-700">{run.workflow_name}</span>{' '}
                        · Updated {new Date(run.updated_at).toLocaleString()}
                        {run.retry_count > 0 && ` · Retries: ${run.retry_count}`}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {run.status === 'WAITING_APPROVAL' && (
                        <>
                          <button
                            onClick={() => handleAction(run, 'approve')}
                            disabled={busyId === run.id}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
                          >
                            Approve &amp; Resume
                          </button>
                          <button
                            onClick={() => handleAction(run, 'reject')}
                            disabled={busyId === run.id}
                            className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {run.status === 'FAILED' && (
                        <button
                          onClick={() => handleAction(run, 'retry')}
                          disabled={busyId === run.id}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800 disabled:opacity-50"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Retry From Checkpoint
                        </button>
                      )}
                      <button
                        onClick={() => setExpandedId(isExpanded ? null : run.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:bg-gray-50"
                      >
                        Context{' '}
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Step Checkpoint Pills */}
                  <div className="flex flex-wrap gap-1.5">
                    {(run.completed_steps || []).length === 0 ? (
                      <span className="text-xs text-gray-400 italic">
                        No checkpoints completed yet
                      </span>
                    ) : (
                      run.completed_steps.map((step) => (
                        <span
                          key={step}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-800 font-mono text-[11px] font-medium"
                        >
                          <CheckCircle2 className="w-3 h-3" /> {step}
                        </span>
                      ))
                    )}
                  </div>

                  {run.last_error && (
                    <div className="p-2.5 rounded-lg bg-red-50 border border-red-100 text-xs text-red-800 font-mono">
                      Error: {run.last_error}
                    </div>
                  )}

                  {isExpanded && (
                    <pre className="p-3 rounded-xl bg-slate-900 text-slate-100 text-xs overflow-x-auto max-h-72">
                      {JSON.stringify(run.context, null, 2)}
                    </pre>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
