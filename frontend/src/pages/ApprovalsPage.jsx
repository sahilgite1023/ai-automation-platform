import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Clock, X } from 'lucide-react';
import { approvalsApi, extractErrorMessage } from '../lib/api';
import JsonViewer from '../components/JsonViewer';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import { toast } from '../store/useToastStore';

export default function ApprovalsPage() {
  const [tab, setTab] = useState('pending');
  const [comments, setComments] = useState({});
  const [rejectTarget, setRejectTarget] = useState(null);
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['approvals', tab],
    queryFn: () => approvalsApi.list({ status: tab === 'all' ? '' : tab }),
    refetchInterval: 10000
  });

  const approveMutation = useMutation({
    mutationFn: ({ id, comment }) => approvalsApi.approve(id, comment),
    onSuccess: (res) => {
      if (res.execution?.status === 'failed') {
        toast.warning(res.message || 'Approved, but resumed execution failed.');
      } else {
        toast.success(res.message || 'Approved and workflow resumed.');
      }
      queryClient.invalidateQueries({ queryKey: ['approvals'] });
      queryClient.invalidateQueries({ queryKey: ['approvals-pending-count'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err))
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, comment }) => approvalsApi.reject(id, comment),
    onSuccess: (res) => {
      setRejectTarget(null);
      toast.info(res.message || 'Approval request rejected.');
      queryClient.invalidateQueries({ queryKey: ['approvals'] });
      queryClient.invalidateQueries({ queryKey: ['approvals-pending-count'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err))
  });

  const approvals = data?.approvals || [];

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Approval Center</h1>
          <p className="text-xs text-zinc-400">
            Review exact payloads from suspended workflows and autonomous agents before sensitive actions run.
          </p>
        </div>

        <div className="flex flex-wrap rounded-lg border border-borderc bg-surface-1 p-0.5 text-xs">
          {['pending', 'executed', 'rejected', 'expired', 'all'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-md px-3 py-1.5 capitalize transition ${
                tab === t ? 'bg-surface-2 font-medium text-zinc-100' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {isError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400">
          Failed to fetch approval requests.
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-xl border border-borderc bg-surface-1" />
          ))}
        </div>
      ) : approvals.length === 0 ? (
        <EmptyState
          variant="approval"
          title={`No ${tab === 'all' ? '' : `${tab} `}approval requests`}
          description="Add a Human Approval node or enable approval mode on an Autonomous Agent to review sensitive external actions."
          primaryAction={
            <Link
              to="/templates"
              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500"
            >
              Try Approval Template
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {approvals.map((item) => (
            <div key={item._id} className="rounded-xl border border-borderc bg-surface-1 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold">{item.title}</h2>
                    <span className="rounded-full border border-borderc bg-surface-0 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
                      {item.actionType}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-zinc-400">{item.description}</p>
                  <p className="mt-1 font-mono text-[11px] text-zinc-500">
                    Workflow: {item.workflow?.name || item.workflow} · Execution:{' '}
                    <Link to={`/executions/${item.execution}`} className="text-indigo-400 hover:underline">
                      {item.execution}
                    </Link>
                  </p>
                </div>

                <div className="text-right font-mono text-[11px]">
                  <span
                    className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-medium capitalize ${
                      item.status === 'pending'
                        ? 'border-amber-500/30 bg-amber-500/10 text-amber-400'
                        : item.status === 'executed' || item.status === 'approved'
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                        : 'border-rose-500/30 bg-rose-500/10 text-rose-400'
                    }`}
                  >
                    {item.status}
                  </span>
                  <p className="mt-1 flex items-center justify-end gap-1 text-zinc-500">
                    <Clock className="h-3 w-3" />
                    Expires {new Date(item.expiresAt).toLocaleString()}
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-1 text-[11px] font-medium text-zinc-400">Requested Payload</p>
                <JsonViewer data={item.payload} maxHeight="max-h-44" />
              </div>

              {item.status === 'pending' && (
                <div className="flex flex-wrap items-center gap-2 border-t border-borderc pt-3">
                  <input
                    type="text"
                    value={comments[item._id] || ''}
                    onChange={(e) => setComments((c) => ({ ...c, [item._id]: e.target.value }))}
                    placeholder="Optional decision comment..."
                    className="flex-1 min-w-[200px] rounded-lg border border-borderc bg-surface-0 px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={rejectMutation.isPending}
                    onClick={() => setRejectTarget(item)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-400 hover:bg-rose-500/20"
                  >
                    <X className="h-3.5 w-3.5" /> Reject
                  </button>
                  <button
                    type="button"
                    disabled={approveMutation.isPending}
                    onClick={() => approveMutation.mutate({ id: item._id, comment: comments[item._id] || '' })}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                  >
                    <Check className="h-3.5 w-3.5" /> Approve & Resume
                  </button>
                </div>
              )}

              {item.auditLog?.length > 0 && (
                <div className="border-t border-borderc pt-2">
                  <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    Audit Trail
                  </p>
                  <div className="space-y-1 font-mono text-[10px] text-zinc-400">
                    {item.auditLog.map((entry, idx) => (
                      <div key={idx}>
                        [{new Date(entry.timestamp).toLocaleString()}] {entry.action} ({entry.actorType}) —{' '}
                        {entry.comment}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(rejectTarget)}
        title="Reject Approval Request?"
        description={`Rejecting "${rejectTarget?.title}" will permanently cancel the suspended workflow execution.`}
        confirmLabel="Reject & Cancel Run"
        loading={rejectMutation.isPending}
        onCancel={() => setRejectTarget(null)}
        onConfirm={() =>
          rejectMutation.mutate({
            id: rejectTarget._id,
            comment: comments[rejectTarget._id] || ''
          })
        }
      />
    </div>
  );
}
