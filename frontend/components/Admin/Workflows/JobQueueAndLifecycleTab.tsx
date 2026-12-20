'use client';

import React, { useState } from 'react';
import {
  Layers,
  Mail,
  RefreshCw,
  RotateCcw,
  CheckCircle2,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import {
  BackgroundJobRecord,
  drainBackgroundJobs,
  extractApiError,
  ReplenishmentScheduleRecord,
  requeueBackgroundJob,
  runDueReplenishments,
} from '@/services/apiWorkflows';

interface Props {
  backgroundJobs: BackgroundJobRecord[];
  replenishments: ReplenishmentScheduleRecord[];
  onDataChanged: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

const JOB_STATUS_BADGE: Record<BackgroundJobRecord['status'], string> = {
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  RUNNING: 'bg-blue-50 text-blue-700 border-blue-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  FAILED: 'bg-red-50 text-red-700 border-red-200',
  DEAD: 'bg-rose-100 text-rose-900 border-rose-300',
};

const REPLENISH_STATUS_BADGE: Record<ReplenishmentScheduleRecord['status'], string> = {
  SCHEDULED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  SENT: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  SKIPPED: 'bg-gray-100 text-gray-600 border-gray-200',
  FAILED: 'bg-red-50 text-red-700 border-red-200',
};

export default function JobQueueAndLifecycleTab({
  backgroundJobs,
  replenishments,
  onDataChanged,
  onNotify,
}: Props) {
  const [jobFilter, setJobFilter] = useState<string>('ALL');
  const [replenishFilter, setReplenishFilter] = useState<string>('ALL');
  const [draining, setDraining] = useState(false);
  const [runningReplenish, setRunningReplenish] = useState(false);
  const [busyJobId, setBusyJobId] = useState<string | null>(null);

  const visibleJobs =
    jobFilter === 'ALL'
      ? backgroundJobs
      : backgroundJobs.filter((j) => j.status === jobFilter);

  const visibleReplenishments =
    replenishFilter === 'ALL'
      ? replenishments
      : replenishments.filter((r) => r.status === replenishFilter);

  const handleDrainQueue = async () => {
    try {
      setDraining(true);
      const res = await drainBackgroundJobs();
      onNotify(
        `Durable queue drained: ${res.processed_count} job(s) processed, ${res.reclaimed_background_jobs} stale job(s) reclaimed, ${res.recovered_stale_videos} stale video(s) recovered.`,
      );
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to drain background job queue.'), 'error');
    } finally {
      setDraining(false);
    }
  };

  const handleRequeue = async (job: BackgroundJobRecord) => {
    try {
      setBusyJobId(job.id);
      await requeueBackgroundJob(job.id);
      onNotify(`Re-queued durable job ${job.idempotency_key}.`);
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to requeue background job.'), 'error');
    } finally {
      setBusyJobId(null);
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
      onNotify(extractApiError(err, 'Failed to run due replenishment reminders.'), 'error');
    } finally {
      setRunningReplenish(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Durable Postgres Background Jobs */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-600" />
              Durable Postgres Job Queue ({visibleJobs.length})
            </h3>
            <p className="text-xs text-gray-500">
              Idempotent background tasks with automatic stale-lock recovery and exponential backoff.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1">
              {['ALL', 'PENDING', 'RUNNING', 'FAILED', 'DEAD', 'COMPLETED'].map((st) => (
                <button
                  key={st}
                  onClick={() => setJobFilter(st)}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold transition ${
                    jobFilter === st
                      ? 'bg-gray-900 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <button
              onClick={handleDrainQueue}
              disabled={draining}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${draining ? 'animate-spin' : ''}`} />
              {draining ? 'Draining...' : 'Drain Queue Now'}
            </button>
          </div>
        </div>

        {visibleJobs.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500 border border-dashed border-gray-200 rounded-xl">
            No background jobs match this filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 uppercase text-gray-500">
                <tr>
                  <th className="px-3 py-2.5 text-left">Job / Idempotency Key</th>
                  <th className="px-3 py-2.5 text-left">Status</th>
                  <th className="px-3 py-2.5 text-left">Attempts</th>
                  <th className="px-3 py-2.5 text-left">Run After / Updated</th>
                  <th className="px-3 py-2.5 text-left">Last Error</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {visibleJobs.map((job) => (
                  <tr key={job.id} className="hover:bg-gray-50/70">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-gray-900">{job.job_type}</div>
                      <div className="font-mono text-[11px] text-gray-500">
                        {job.idempotency_key}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                          JOB_STATUS_BADGE[job.status]
                        }`}
                      >
                        {job.status === 'COMPLETED' && <CheckCircle2 className="w-3 h-3" />}
                        {(job.status === 'PENDING' || job.status === 'RUNNING') && (
                          <Clock className="w-3 h-3" />
                        )}
                        {(job.status === 'FAILED' || job.status === 'DEAD') && (
                          <AlertTriangle className="w-3 h-3" />
                        )}
                        {job.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-gray-700">
                      {job.attempts}/{job.max_attempts}
                    </td>
                    <td className="px-3 py-2.5 text-gray-500">
                      <div>{new Date(job.run_after).toLocaleString()}</div>
                      <div className="text-[11px] text-gray-400">
                        Upd: {new Date(job.updated_at).toLocaleString()}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 max-w-xs">
                      {job.last_error ? (
                        <span className="font-mono text-red-700 line-clamp-2">{job.last_error}</span>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {(job.status === 'FAILED' || job.status === 'DEAD') && (
                        <button
                          onClick={() => handleRequeue(job)}
                          disabled={busyJobId === job.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-900 text-white font-semibold hover:bg-gray-800 disabled:opacity-50"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Requeue
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 6-Month Customer Replenishment Schedules */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#FF003E]" />
              6-Month Customer Replenishment Schedules ({visibleReplenishments.length})
            </h3>
            <p className="text-xs text-gray-500">
              Automatically scheduled post-delivery reminders sent via Zoho Mail when due.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1">
              {['ALL', 'SCHEDULED', 'SENT', 'SKIPPED', 'FAILED'].map((st) => (
                <button
                  key={st}
                  onClick={() => setReplenishFilter(st)}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold transition ${
                    replenishFilter === st
                      ? 'bg-gray-900 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <button
              onClick={handleRunReplenishments}
              disabled={runningReplenish}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-800 text-xs font-semibold hover:bg-indigo-100 disabled:opacity-50"
            >
              <Mail className="w-3.5 h-3.5" />
              {runningReplenish ? 'Sending...' : 'Send Due Replenishments'}
            </button>
          </div>
        </div>

        {visibleReplenishments.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500 border border-dashed border-gray-200 rounded-xl">
            No replenishment schedules match this filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 uppercase text-gray-500">
                <tr>
                  <th className="px-3 py-2.5 text-left">Order / Customer</th>
                  <th className="px-3 py-2.5 text-left">Products</th>
                  <th className="px-3 py-2.5 text-left">Scheduled Send Date</th>
                  <th className="px-3 py-2.5 text-left">Status</th>
                  <th className="px-3 py-2.5 text-left">Sent / Message ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {visibleReplenishments.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50/70">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-gray-900">
                        Order #{item.order} · {item.customer_name}
                      </div>
                      <div className="text-gray-500">{item.customer_email || 'No email'}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap gap-1 max-w-md">
                        {(item.product_summary || []).length === 0 ? (
                          <span className="text-gray-400">—</span>
                        ) : (
                          item.product_summary.map((prod, idx) => (
                            <span
                              key={`${item.id}-${idx}`}
                              className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px]"
                            >
                              {prod}
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-gray-700">{item.send_after}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                          REPLENISH_STATUS_BADGE[item.status]
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-gray-500">
                      {item.sent_at ? (
                        <div>{new Date(item.sent_at).toLocaleString()}</div>
                      ) : (
                        <span className="text-gray-400">Pending</span>
                      )}
                      {item.zoho_message_id && (
                        <div className="font-mono text-[11px] text-gray-400 truncate max-w-[180px]">
                          {item.zoho_message_id}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
