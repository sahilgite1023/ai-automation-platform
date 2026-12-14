import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Check, Layers, Loader2, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import {
  buildJobDigestWorkflow,
  DEFAULT_JOB_DIGEST_PREFS,
  EXPERIENCE_PRESETS,
  JOB_PORTAL_OPTIONS,
  WORKFLOW_TEMPLATES
} from '../data/workflowTemplates';
import { extractErrorMessage, workflowsApi } from '../lib/api';
import TemplateMiniGraph from '../components/TemplateMiniGraph';
import { toast } from '../store/useToastStore';

const inputCls =
  'w-full rounded-lg border border-borderc bg-surface-0 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:border-indigo-500 focus:outline-none';

export default function TemplatesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [creatingId, setCreatingId] = useState(null);
  const [customizingTemplate, setCustomizingTemplate] = useState(null);
  const [jobPrefs, setJobPrefs] = useState(DEFAULT_JOB_DIGEST_PREFS);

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
      setCustomizingTemplate(null);
      setCreatingId(null);
      toast.success('Template cloned into your workspace.');
      navigate(`/workflows/${res.workflow._id}/builder`);
    },
    onError: (err) => {
      setCreatingId(null);
      toast.error(extractErrorMessage(err, 'Failed to instantiate template'));
    }
  });

  const handleUseTemplate = (tpl) => {
    if (tpl.supportsJobPromptCustomizer) {
      setJobPrefs(DEFAULT_JOB_DIGEST_PREFS);
      setCustomizingTemplate(tpl);
      return;
    }
    createMutation.mutate(tpl);
  };

  const togglePortal = (portalId) => {
    setJobPrefs((prev) => {
      const exists = prev.portals.includes(portalId);
      const next = exists
        ? prev.portals.filter((p) => p !== portalId)
        : [...prev.portals, portalId];
      return { ...prev, portals: next.length > 0 ? next : [portalId] };
    });
  };

  const handleCreateCustomJobWorkflow = (e) => {
    e.preventDefault();
    if (!jobPrefs.userPrompt.trim()) {
      toast.error('Please describe the job role and experience you want in the prompt.');
      return;
    }
    const built = buildJobDigestWorkflow(jobPrefs);
    createMutation.mutate({
      id: customizingTemplate.id,
      ...built
    });
  };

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
              onClick={() => handleUseTemplate(tpl)}
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {creatingId === tpl.id ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : tpl.supportsJobPromptCustomizer ? (
                <SlidersHorizontal className="h-3.5 w-3.5" />
              ) : (
                <ArrowRight className="h-3.5 w-3.5" />
              )}
              {tpl.supportsJobPromptCustomizer ? 'Customize Prompt & Use' : 'Use Template'}
            </button>
          </div>
        ))}
      </div>

      {customizingTemplate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-borderc bg-surface-1 p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-borderc pb-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-indigo-500/30 bg-indigo-500/10 text-indigo-400">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-zinc-100">
                    Describe Your Target Job &amp; Experience
                  </h2>
                  <p className="text-[11px] text-zinc-400">
                    Uses Serper.dev (LinkedIn, Naukri, Wellfound, Internshala, Glassdoor) + public job feeds.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCustomizingTemplate(null)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-surface-2 hover:text-zinc-100"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomJobWorkflow} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Job &amp; Experience Prompt
                </label>
                <textarea
                  rows={3}
                  value={jobPrefs.userPrompt}
                  onChange={(e) => setJobPrefs((p) => ({ ...p, userPrompt: e.target.value }))}
                  placeholder="Example: Find Python / FastAPI backend engineer jobs for 1-3 years experience in Bengaluru or Remote startups."
                  className={inputCls}
                />
                <p className="mt-1 text-[10px] text-zinc-500">
                  Describe roles, tech stack, company stage, or any special criteria in natural language. You can also edit or override this prompt anytime inside the Workflow Builder.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Experience Level
                </label>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {EXPERIENCE_PRESETS.map((preset) => {
                    const active = jobPrefs.experience.toLowerCase() === preset.toLowerCase();
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setJobPrefs((p) => ({ ...p, experience: preset }))}
                        className={`rounded-full border px-2.5 py-1 text-[11px] transition ${
                          active
                            ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-300'
                            : 'border-borderc bg-surface-0 text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={jobPrefs.experience}
                  onChange={(e) => setJobPrefs((p) => ({ ...p, experience: e.target.value }))}
                  placeholder="Or type custom experience (e.g. 1.5 years, fresher, senior)"
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">Location / Mode</label>
                  <input
                    type="text"
                    value={jobPrefs.location}
                    onChange={(e) => setJobPrefs((p) => ({ ...p, location: e.target.value }))}
                    placeholder="e.g. India, Remote, Bengaluru"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">Posted Window</label>
                  <select
                    value={jobPrefs.datePosted}
                    onChange={(e) => setJobPrefs((p) => ({ ...p, datePosted: e.target.value }))}
                    className={inputCls}
                  >
                    <option value="today">Today (Last 24 hours)</option>
                    <option value="week">This Week</option>
                    <option value="month">This Month</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Target Job Portals (Serper.dev)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {JOB_PORTAL_OPTIONS.map((portal) => {
                    const active = jobPrefs.portals.includes(portal.id);
                    return (
                      <button
                        key={portal.id}
                        type="button"
                        onClick={() => togglePortal(portal.id)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition ${
                          active
                            ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
                            : 'border-borderc bg-surface-0 text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
                        {portal.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">Daily Cron</label>
                  <input
                    type="text"
                    value={jobPrefs.cronExpression}
                    onChange={(e) => setJobPrefs((p) => ({ ...p, cronExpression: e.target.value }))}
                    placeholder="0 9 * * *"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">Timezone (IANA)</label>
                  <input
                    type="text"
                    value={jobPrefs.timezone}
                    onChange={(e) => setJobPrefs((p) => ({ ...p, timezone: e.target.value }))}
                    placeholder="Asia/Kolkata"
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-borderc pt-3">
                <button
                  type="button"
                  onClick={() => setCustomizingTemplate(null)}
                  className="rounded-lg border border-borderc bg-surface-0 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-surface-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {createMutation.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ArrowRight className="h-3.5 w-3.5" />
                  )}
                  Create Job Search Workflow
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
