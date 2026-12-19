import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowDown,
  Check,
  Copy,
  Database,
  Layers,
  Lock,
  Server,
  Terminal
} from 'lucide-react';
import SpotlightCard from './SpotlightCard';

const ASCII_ARCHITECTURE = `React + @xyflow/react Canvas
   │  JWT + Rate Limiting + Helmet
   ▼
Express API ──▶ Pre-flight DAG & Tool Validator
   │
   ├──▶ BullMQ + Redis Worker (or Sync Fallback)
   │       ├──▶ Topological Execution Engine
   │       ├──▶ Gemini Autonomous Agent Loop
   │       ├──▶ Official MCP Client SDK
   │       └──▶ Atomic HITL Approval Lock
   │
   └──▶ AES-256-GCM Credentials Vault (MongoDB)`;

const ARCH_LAYERS = [
  {
    id: 'canvas',
    index: '01',
    icon: Layers,
    title: 'React + @xyflow/react Canvas',
    meta: 'JWT + Rate Limiting + Helmet',
    detail:
      'Visual infinite DAG canvas with condition true/false branching, live validation, undo/redo, and collapsible execution trace inspection.'
  },
  {
    id: 'api',
    index: '02',
    icon: Server,
    title: 'Express API & Pre-flight Validator',
    meta: 'DAG & Tool Allowlist Check',
    detail:
      'Verifies topological acyclicity and validates every authorized tool on Autonomous Agent nodes before any Gemini API request is made.'
  },
  {
    id: 'worker',
    index: '03',
    icon: Terminal,
    title: 'BullMQ + Redis Worker (or Sync Fallback)',
    meta: 'Topological · Gemini · MCP · HITL',
    detail:
      'Dispatches executions asynchronously with bounded retries and duplicate prevention, falling back cleanly to sync mode when Redis is unavailable.'
  },
  {
    id: 'vault',
    index: '04',
    icon: Database,
    title: 'AES-256-GCM Credentials Vault (MongoDB)',
    meta: 'Encrypted at Rest · Masked Previews',
    detail:
      'Stores per-user Telegram, Gemini, and HTTP secrets encrypted with Node crypto AES-256-GCM alongside execution logs, approvals, and agent memory.'
  }
];

export default function ArchitectureSection() {
  const [viewMode, setViewMode] = useState('interactive');
  const [selectedId, setSelectedId] = useState('worker');
  const [copied, setCopied] = useState(false);
  const reduceMotion = useReducedMotion();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(ASCII_ARCHITECTURE);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  return (
    <section
      id="architecture"
      className="relative border-t border-borderc bg-surface-1/45 py-24 lg:py-32"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-indigo-500 dark:text-indigo-400">
              <span className="h-px w-6 bg-indigo-500/70" />
              <span>Execution Architecture</span>
            </div>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-zinc-900 dark:text-zinc-50 sm:text-4xl">
              Built end-to-end for production traceability
            </h2>
          </div>

          {/* Toggle between Interactive Stack and exact ASCII Diagram */}
          <div className="inline-flex w-fit rounded-lg border border-borderc bg-surface-0 p-1">
            {[
              { id: 'interactive', label: 'Layer Stack' },
              { id: 'ascii', label: 'ASCII Diagram' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={`rounded-md px-3 py-1.5 font-mono text-[11px] font-medium transition ${
                  viewMode === tab.id
                    ? 'bg-surface-2 text-zinc-900 shadow-sm dark:text-white'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="mt-10"
        >
          {viewMode === 'ascii' ? (
            <SpotlightCard showTicks className="bg-surface-0 p-6 sm:p-8">
              <div className="mb-4 flex items-center justify-between border-b border-borderc pb-3">
                <div className="flex items-center gap-2 font-mono text-xs text-zinc-500 dark:text-zinc-400">
                  <Terminal className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
                  <span>Execution Architecture</span>
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-md border border-borderc bg-surface-1 px-2.5 py-1 font-mono text-[10.5px] text-zinc-600 transition hover:bg-surface-2 dark:text-zinc-300"
                >
                  {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="overflow-x-auto font-mono text-xs leading-7 text-zinc-700 dark:text-zinc-300 sm:text-[13px]">
                {ASCII_ARCHITECTURE}
              </pre>
            </SpotlightCard>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left Interactive Stack */}
              <div className="space-y-2 lg:col-span-7">
                {ARCH_LAYERS.map((layer, idx) => {
                  const Icon = layer.icon;
                  const active = selectedId === layer.id;
                  return (
                    <React.Fragment key={layer.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(layer.id)}
                        className={`group flex w-full items-center justify-between gap-4 rounded-xl border p-4 text-left transition-all duration-200 sm:p-5 ${
                          active
                            ? 'border-indigo-500/50 bg-surface-1 shadow-lg shadow-indigo-500/5'
                            : 'border-borderc bg-surface-0 hover:border-zinc-400 dark:hover:border-zinc-600'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-4">
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                              active
                                ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-500 dark:text-indigo-400'
                                : 'border-borderc bg-surface-1 text-zinc-500 dark:text-zinc-400'
                            }`}
                          >
                            <Icon className="h-[18px] w-[18px]" />
                          </span>
                          <div className="min-w-0">
                            <p className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                              LAYER {layer.index}
                            </p>
                            <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                              {layer.title}
                            </p>
                          </div>
                        </div>

                        <span className="hidden shrink-0 rounded-md border border-borderc bg-surface-1 px-2.5 py-1 font-mono text-[10.5px] text-zinc-500 dark:text-zinc-400 sm:inline-flex">
                          {layer.meta}
                        </span>
                      </button>

                      {idx < ARCH_LAYERS.length - 1 && (
                        <div className="flex justify-center py-0.5 text-zinc-400/70 dark:text-zinc-600">
                          <ArrowDown className="h-3.5 w-3.5" />
                        </div>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>

              {/* Right Selected Layer Detail + Compact Flow Preview */}
              <div className="lg:col-span-5">
                <SpotlightCard showTicks className="flex h-full flex-col justify-between p-6 sm:p-7">
                  <div>
                    {ARCH_LAYERS.filter((l) => l.id === selectedId).map((active) => (
                      <div key={active.id}>
                        <div className="inline-flex items-center gap-2 rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 font-mono text-[10.5px] text-indigo-600 dark:text-indigo-400">
                          <Lock className="h-3 w-3" />
                          <span>LAYER {active.index} · {active.meta}</span>
                        </div>
                        <h3 className="mt-4 text-lg font-semibold tracking-[-0.02em] text-zinc-900 dark:text-zinc-50">
                          {active.title}
                        </h3>
                        <p className="mt-2.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                          {active.detail}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-8 border-t border-borderc pt-5">
                    <div className="mb-2.5 flex items-center justify-between font-mono text-[10.5px] text-zinc-400 dark:text-zinc-500">
                      <span>TOPOLOGY SNAPSHOT</span>
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-200"
                      >
                        {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                        {copied ? 'Copied' : 'Copy ASCII'}
                      </button>
                    </div>
                    <pre className="overflow-x-auto rounded-lg border border-borderc bg-surface-0 p-3.5 font-mono text-[10.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {ASCII_ARCHITECTURE}
                    </pre>
                  </div>
                </SpotlightCard>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </section>
  );
}
