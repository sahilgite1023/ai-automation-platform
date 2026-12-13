import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Layers, Loader2 } from 'lucide-react';
import { WORKFLOW_TEMPLATES } from '../data/workflowTemplates';
import { extractErrorMessage, workflowsApi } from '../lib/api';
import TemplateMiniGraph from '../components/TemplateMiniGraph';
import { toast } from '../store/useToastStore';

export default function TemplatesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [creatingId, setCreatingId] = useState(null);

  const createMutation = useMutation({
    mutationFn: async (tpl) => {
      setCreatingId(tpl.id);
      return workflowsApi.create({
        name: tpl.name,
        description: tpl.description,
        nodes: tpl.nodes,
        edges: tpl.edges,
        ...(tpl.schedule ? { schedule: tpl.schedule } : {})
      });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
      toast.success('Template cloned into your workspace.');
      navigate(`/workflows/${res.workflow._id}/builder`);
    },
    onError: (err) => {
      setCreatingId(null);
      toast.error(extractErrorMessage(err, 'Failed to instantiate template'));
    }
  });

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">Workflow Templates</h1>
        <p className="text-xs text-zinc-400">
          Verified DAG blueprints with live visual previews, built using real backend nodes and tools.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {WORKFLOW_TEMPLATES.map((tpl) => (
          <div
            key={tpl.id}
            className="flex flex-col justify-between rounded-xl border border-borderc bg-surface-1 p-4 transition hover:border-zinc-500/60"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-0.5 text-[10px] font-medium text-indigo-400">
                  {tpl.category}
                </span>
                <span className="font-mono text-[10px] text-zinc-500">
                  {tpl.nodes.length} nodes · {tpl.edges.length} edges
                </span>
              </div>

              <TemplateMiniGraph nodes={tpl.nodes} edges={tpl.edges} />

              <div>
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <Layers className="h-3.5 w-3.5 text-zinc-400" />
                  {tpl.name}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">{tpl.description}</p>
              </div>
            </div>

            <button
              type="button"
              disabled={createMutation.isPending}
              onClick={() => createMutation.mutate(tpl)}
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {creatingId === tpl.id ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ArrowRight className="h-3.5 w-3.5" />
              )}
              Use Template
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
