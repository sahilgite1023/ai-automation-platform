import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Copy,
  History,
  Loader2,
  Pencil,
  Play,
  Plus,
  Power,
  Search,
  Trash2
} from 'lucide-react';
import { extractErrorMessage, workflowsApi } from '../lib/api';
import { toast } from '../store/useToastStore';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import { CardListSkeleton } from '../components/Skeleton';
import Tooltip from '../components/Tooltip';

export default function WorkflowsPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['workflows', search, statusFilter],
    queryFn: () => workflowsApi.list({ search, status: statusFilter })
  });

  const createMutation = useMutation({
    mutationFn: workflowsApi.create,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
      setShowCreate(false);
      setNewName('');
      setNewDesc('');
      toast.success('Workflow created.');
      navigate(`/workflows/${res.workflow._id}/builder`);
    },
    onError: (err) => toast.error(extractErrorMessage(err))
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }) => workflowsApi.toggle(id, isActive),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
      toast.info(res.message || 'Workflow status updated.');
    },
    onError: (err) => toast.error(extractErrorMessage(err))
  });

  const duplicateMutation = useMutation({
    mutationFn: workflowsApi.duplicate,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
      toast.success('Workflow duplicated.');
    },
    onError: (err) => toast.error(extractErrorMessage(err))
  });

  const deleteMutation = useMutation({
    mutationFn: workflowsApi.remove,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
      setDeleteTarget(null);
      toast.success('Workflow deleted.');
    },
    onError: (err) => toast.error(extractErrorMessage(err))
  });

  const executeMutation = useMutation({
    mutationFn: (id) => workflowsApi.execute(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      toast.success(`Execution finished (${res.status}).`);
      navigate(`/executions/${res.executionId}`);
    },
    onError: (err) => toast.error(extractErrorMessage(err))
  });

  const workflows = data?.workflows || [];

  const handleCreate = (e) => {
    e.preventDefault();
    if (!newName.trim()) {
      toast.error('Workflow name is required.');
      return;
    }
    createMutation.mutate({
      name: newName.trim(),
      description: newDesc.trim(),
      nodes: [{ id: 'node-1', type: 'manualTrigger', position: { x: 100, y: 180 }, data: { label: 'Manual Trigger' } }],
      edges: []
    });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Workflows</h1>
          <p className="text-xs text-zinc-400">
            Design, activate, schedule, and execute DAG automation pipelines.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500"
        >
          <Plus className="h-3.5 w-3.5" />
          Create Workflow
        </button>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search workflows by name or description..."
            className="w-full rounded-lg border border-borderc bg-surface-1 py-2 pl-9 pr-3 text-xs focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div className="flex rounded-lg border border-borderc bg-surface-1 p-0.5 text-xs">
          {['all', 'active', 'inactive'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-md px-3 py-1.5 capitalize transition ${
                statusFilter === st ? 'bg-surface-2 font-medium text-zinc-100' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {isError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400">
          Failed to fetch workflows from the server.
        </div>
      )}

      {isLoading ? (
        <CardListSkeleton count={4} height="h-36" />
      ) : workflows.length === 0 ? (
        <EmptyState
          variant="workflow"
          title={search || statusFilter !== 'all' ? 'No matching workflows' : 'Build your first automation workflow'}
          description="Combine triggers, HTTP requests, autonomous Gemini agents, MCP tools, and human approval gates on an infinite canvas."
          primaryAction={
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Blank Workflow
            </button>
          }
          secondaryAction={
            <Link
              to="/templates"
              className="rounded-lg border border-borderc bg-surface-1 px-3.5 py-2 text-xs font-medium hover:bg-surface-2"
            >
              Browse Templates
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {workflows.map((wf) => (
            <div
              key={wf._id}
              className="flex flex-col justify-between rounded-xl border border-borderc bg-surface-1 p-4 transition hover:border-zinc-500/60"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={`/workflows/${wf._id}/builder`}
                    className="text-sm font-semibold hover:text-indigo-400 transition"
                  >
                    {wf.name}
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleMutation.mutate({ id: wf._id, isActive: !wf.isActive })}
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition ${
                      wf.isActive
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                        : 'border-borderc bg-surface-0 text-zinc-400'
                    }`}
                  >
                    <Power className="h-2.5 w-2.5" />
                    {wf.isActive ? 'Active' : 'Inactive'}
                  </button>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-zinc-400">
                  {wf.description || 'No description provided'}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-3 font-mono text-[11px] text-zinc-500">
                  <span>{wf.nodes?.length || 0} nodes</span>
                  <span>{wf.edges?.length || 0} edges</span>
                  {wf.schedule?.enabled && (
                    <span className="text-indigo-400">Cron: {wf.schedule.cronExpression}</span>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-borderc pt-3">
                <div className="flex items-center gap-1.5">
                  <Link
                    to={`/workflows/${wf._id}/builder`}
                    className="inline-flex items-center gap-1 rounded-md border border-borderc px-2.5 py-1 text-[11px] font-medium hover:bg-surface-2"
                  >
                    <Pencil className="h-3 w-3" />
                    Open Builder
                  </Link>
                  <button
                    type="button"
                    disabled={executeMutation.isPending}
                    onClick={() => executeMutation.mutate(wf._id)}
                    className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                  >
                    <Play className="h-3 w-3" />
                    Execute
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <Tooltip content="Execution history">
                    <Link
                      to={`/executions?workflowId=${wf._id}`}
                      aria-label="Execution history"
                      className="rounded-md p-1.5 text-zinc-400 hover:bg-surface-2 hover:text-zinc-100"
                    >
                      <History className="h-3.5 w-3.5" />
                    </Link>
                  </Tooltip>
                  <Tooltip content="Duplicate workflow">
                    <button
                      type="button"
                      onClick={() => duplicateMutation.mutate(wf._id)}
                      aria-label="Duplicate workflow"
                      className="rounded-md p-1.5 text-zinc-400 hover:bg-surface-2 hover:text-zinc-100"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </Tooltip>
                  <Tooltip content="Delete workflow">
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(wf)}
                      aria-label="Delete workflow"
                      className="rounded-md p-1.5 text-zinc-400 hover:bg-rose-500/10 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </Tooltip>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Modal */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setShowCreate(false)}
        >
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-borderc bg-surface-1 p-5 shadow-2xl"
          >
            <h2 className="text-sm font-semibold">Create New Workflow</h2>
            <p className="mt-0.5 text-xs text-zinc-400">Starts with a root Manual Trigger node.</p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">Workflow Name</label>
                <input
                  autoFocus
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="AI Research Digest"
                  className="w-full rounded-lg border border-borderc bg-surface-0 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">Description</label>
                <textarea
                  rows={3}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Describe what this workflow automates..."
                  className="w-full rounded-lg border border-borderc bg-surface-0 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg border border-borderc px-3 py-1.5 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
              >
                {createMutation.isPending && <Loader2 className="h-3 w-3 animate-spin" />}
                Create & Open Builder
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Workflow?"
        description={`Are you sure you want to permanently delete "${deleteTarget?.name}"? All node configurations will be removed.`}
        confirmLabel="Delete Workflow"
        loading={deleteMutation.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteMutation.mutate(deleteTarget._id)}
      />
    </div>
  );
}
