import React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  Clock,
  PauseCircle,
  RefreshCw,
  ShieldCheck,
  XCircle
} from 'lucide-react';
import { executionsApi } from '../lib/api';
import JsonViewer from '../components/JsonViewer';

export default function ExecutionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['execution', id],
    queryFn: () => executionsApi.get(id),
    refetchInterval: (query) => {
      const st = query.state.data?.execution?.status;
      return st === 'running' || st === 'queued' ? 2500 : false;
    }
  });

  const retryMutation = useMutation({
    mutationFn: () => executionsApi.retry(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['executions'] });
      navigate(`/executions/${res.executionId}`);
    }
  });

  const cancelMutation = useMutation({
    mutationFn: () => executionsApi.cancel(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['execution', id] })
  });

  if (isLoading) {
    return <div className="p-6 text-xs text-zinc-400">Loading execution trace...</div>;
  }

  const exec = data?.execution;
  if (!exec) {
    return <div className="p-6 text-xs text-rose-400">Execution not found.</div>;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/executions" className="rounded-lg border border-borderc p-1.5 text-zinc-400 hover:bg-surface-2">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-base font-semibold">{exec.workflow?.name || 'Workflow Execution'}</h1>
            <p className="font-mono text-[11px] text-zinc-500">{exec._id}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {exec.status === 'waiting_approval' && (
            <Link
              to="/approvals"
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-500"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Review Pending Approval
            </Link>
          )}
          {['failed', 'cancelled'].includes(exec.status) && (
            <button
              type="button"
              onClick={() => retryMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface-1 px-3 py-1.5 text-xs hover:bg-surface-2"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Rerun Workflow
            </button>
          )}
          {['running', 'queued'].includes(exec.status) && (
            <button
              type="button"
              onClick={() => cancelMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-400"
            >
              <XCircle className="h-3.5 w-3.5" />
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* Summary Bar */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-borderc bg-surface-1 p-3">
          <p className="text-[11px] text-zinc-500">Status</p>
          <p className="mt-1 text-sm font-semibold capitalize">{exec.status}</p>
        </div>
        <div className="rounded-xl border border-borderc bg-surface-1 p-3">
          <p className="text-[11px] text-zinc-500">Duration</p>
          <p className="mt-1 font-mono text-sm font-semibold">{exec.duration ?? 0} ms</p>
        </div>
        <div className="rounded-xl border border-borderc bg-surface-1 p-3">
          <p className="text-[11px] text-zinc-500">Started</p>
          <p className="mt-1 text-xs">{new Date(exec.startedAt || exec.createdAt).toLocaleString()}</p>
        </div>
        <div className="rounded-xl border border-borderc bg-surface-1 p-3">
          <p className="text-[11px] text-zinc-500">Finished</p>
          <p className="mt-1 text-xs">{exec.finishedAt ? new Date(exec.finishedAt).toLocaleString() : '—'}</p>
        </div>
        <div className="rounded-xl border border-borderc bg-surface-1 p-3">
          <p className="text-[11px] text-zinc-500">Tokens Used</p>
          <p className="mt-1 font-mono text-sm font-semibold">{exec.tokenUsage?.totalTokens ?? 0}</p>
        </div>
      </div>

      {exec.error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400">
          <strong>Error:</strong> {exec.error}
        </div>
      )}

      {/* Node-level Timeline */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold">Node Execution Timeline</h2>
        {(exec.results || []).map((step, index) => {
          const stepStatus = step.status || (step.error ? 'failed' : 'success');
          return (
          <div key={`${step.nodeId}-${index}`} className="rounded-xl border border-borderc bg-surface-1 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                {stepStatus === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : stepStatus === 'waiting_approval' ? (
                  <PauseCircle className="h-4 w-4 text-amber-400" />
                ) : stepStatus === 'skipped' ? (
                  <Clock className="h-4 w-4 text-zinc-500" />
                ) : (
                  <XCircle className="h-4 w-4 text-rose-400" />
                )}
                <div>
                  <p className="text-xs font-semibold">
                    {step.nodeName || step.type}{' '}
                    <span className="font-mono text-[11px] text-zinc-500">[{step.type}]</span>
                  </p>
                  <p className="font-mono text-[10px] text-zinc-500">ID: {step.nodeId}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 font-mono text-[11px]">
                <span className="text-zinc-400">{step.duration ?? 0}ms</span>
                <span className="rounded-full border border-borderc bg-surface-0 px-2 py-0.5 text-[10px]">
                  {stepStatus}
                </span>
              </div>
            </div>

            {step.output?.toolExecutions?.length > 0 && (
              <div className="rounded-lg border border-indigo-500/20 bg-indigo-500/5 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-400">
                  <Bot className="h-3.5 w-3.5" />
                  Autonomous Agent Tool Calls ({step.output.totalToolCalls})
                </div>
                {step.output.toolExecutions.map((tc, i) => (
                  <div key={i} className="rounded border border-borderc bg-surface-0 p-2.5 text-xs space-y-1">
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className="font-semibold text-indigo-300">{tc.name}</span>
                      <span className="text-zinc-500">{tc.durationMs ?? 0}ms</span>
                    </div>
                    <p className="font-mono text-[11px] text-zinc-400">
                      Args: {JSON.stringify(tc.arguments)}
                    </p>
                    <JsonViewer data={tc.result} maxHeight="max-h-28" />
                  </div>
                ))}
              </div>
            )}

            <JsonViewer data={step.error ? { error: step.error } : step.output} maxHeight="max-h-52" />
          </div>
          );
        })}
      </div>
    </div>
  );
}
