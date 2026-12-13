import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Clock, RefreshCw, XCircle } from 'lucide-react';
import { executionsApi, extractErrorMessage } from '../lib/api';
import { toast } from '../store/useToastStore';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import Tooltip from '../components/Tooltip';

const STATUS_STYLE = {
  success: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  failed: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
  running: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
  queued: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
  waiting_approval: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  cancelled: 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20'
};

export default function ExecutionsPage() {
  const [searchParams] = useSearchParams();
  const workflowId = searchParams.get('workflowId') || '';
  const [statusFilter, setStatusFilter] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['executions', statusFilter, workflowId],
    queryFn: () =>
      executionsApi.list({
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(workflowId ? { workflowId } : {}),
        limit: 40
      }),
    refetchInterval: 10000
  });

  const retryMutation = useMutation({
    mutationFn: executionsApi.retry,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['executions'] });
      toast.success('Workflow rerun completed.');
    },
    onError: (err) => toast.error(extractErrorMessage(err))
  });

  const cancelMutation = useMutation({
    mutationFn: executionsApi.cancel,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['executions'] });
      setCancelTarget(null);
      toast.info('Execution cancellation requested.');
    },
    onError: (err) => toast.error(extractErrorMessage(err))
  });

  const executions = data?.executions || [];

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Execution History</h1>
          <p className="text-xs text-zinc-400">
            Inspect workflow runs, node timings, AI tool calls, and token usage.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter executions by status"
          className="rounded-lg border border-borderc bg-surface-1 px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All statuses</option>
          <option value="success">Success</option>
          <option value="failed">Failed</option>
          <option value="waiting_approval">Waiting Approval</option>
          <option value="running">Running</option>
          <option value="queued">Queued</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {isError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400">
          Failed to load execution history.
        </div>
      )}

      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl border border-borderc bg-surface-1" />
          ))}
        </div>
      ) : executions.length === 0 ? (
        <EmptyState
          variant="execution"
          title="No executions recorded yet"
          description="Execute any workflow from the Visual Builder or Workflows list to inspect step-by-step traces and timings."
          primaryAction={
            <Link
              to="/workflows"
              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500"
            >
              Go to Workflows
            </Link>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-borderc bg-surface-1">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-borderc bg-surface-2/50 text-[11px] text-zinc-400">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Workflow</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Trigger</th>
                  <th className="px-4 py-2.5 font-medium">Duration</th>
                  <th className="px-4 py-2.5 font-medium">Started</th>
                  <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderc">
                {executions.map((ex) => (
                  <tr key={ex._id} className="hover:bg-surface-2/30 transition">
                    <td className="px-4 py-3 font-medium">
                      <Link to={`/executions/${ex._id}`} className="hover:text-indigo-400">
                        {ex.workflow?.name || 'Workflow'}
                      </Link>
                      {ex.error && (
                        <p className="mt-0.5 max-w-xs truncate text-[11px] text-rose-400">{ex.error}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                          STATUS_STYLE[ex.status] || STATUS_STYLE.cancelled
                        }`}
                      >
                        {ex.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-zinc-400">{ex.triggerType || 'manual'}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-zinc-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {ex.duration ?? 0}ms
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-zinc-400">
                      {new Date(ex.startedAt || ex.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {['failed', 'cancelled'].includes(ex.status) && (
                          <Tooltip content="Retry execution">
                            <button
                              type="button"
                              onClick={() => retryMutation.mutate(ex._id)}
                              aria-label="Retry execution"
                              className="rounded border border-borderc p-1 text-zinc-400 hover:bg-surface-2 hover:text-zinc-100"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </button>
                          </Tooltip>
                        )}
                        {['running', 'queued', 'waiting_approval'].includes(ex.status) && (
                          <Tooltip content="Cancel execution">
                            <button
                              type="button"
                              onClick={() => setCancelTarget(ex)}
                              aria-label="Cancel execution"
                              className="rounded border border-borderc p-1 text-zinc-400 hover:bg-rose-500/10 hover:text-rose-400"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                            </button>
                          </Tooltip>
                        )}
                        <Link
                          to={`/executions/${ex._id}`}
                          className="inline-flex items-center gap-1 rounded border border-borderc px-2.5 py-1 text-[11px] font-medium hover:bg-surface-2"
                        >
                          Inspect <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Execution?"
        description="Stop this active or paused workflow execution? Downstream nodes will not run."
        confirmLabel="Cancel Execution"
        loading={cancelMutation.isPending}
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => cancelMutation.mutate(cancelTarget._id)}
      />
    </div>
  );
}
