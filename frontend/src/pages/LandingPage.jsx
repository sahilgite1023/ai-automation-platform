import React from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronDown,
  Cpu,
  GitBranch,
  Github,
  Globe,
  Lock,
  ShieldCheck,
  Sparkles,
  Terminal
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { AetherFlowMark, GeminiMark, HttpMark, McpMark, TelegramMark } from '../components/ProviderIcons';
import ParticleBackground from '../components/ParticleBackground';

const DEMO_NODES = [
  { id: '01', label: 'Schedule Trigger', sub: '0 9 * * * · UTC', status: 'triggered', icon: Cpu, accent: 'text-emerald-400 border-emerald-500/30' },
  { id: '02', label: 'HTTP Request', sub: 'SSRF-guarded GET', status: '200 OK', icon: Globe, accent: 'text-sky-400 border-sky-500/30' },
  { id: '03', label: 'Autonomous Agent', sub: 'Gemini + Tool Allowlist', status: '3 tools', icon: Bot, accent: 'text-indigo-400 border-indigo-500/40' },
  { id: '04', label: 'Human Approval', sub: 'Atomic Owner Gate', status: 'verified', icon: ShieldCheck, accent: 'text-amber-400 border-amber-500/30' },
  { id: '05', label: 'Telegram Notify', sub: 'AES-256-GCM Vault', status: 'delivered', icon: Sparkles, accent: 'text-emerald-400 border-emerald-500/30' }
];

export default function LandingPage() {
  const token = useAuthStore((s) => s.token);
  const reduceMotion = useReducedMotion();

  return (
    <div className="min-h-screen bg-surface-0 text-zinc-900 dark:text-zinc-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-borderc bg-surface-0/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <AetherFlowMark className="h-4 w-4" />
            </span>
            <span className="text-sm">AetherFlow</span>
          </Link>

          <nav className="hidden items-center gap-6 text-xs text-zinc-400 md:flex">
            <a href="#features" className="hover:text-zinc-100 transition">Capabilities</a>
            <a href="#agents" className="hover:text-zinc-100 transition">Agent Loop</a>
            <a href="#architecture" className="hover:text-zinc-100 transition">Architecture</a>
            <a href="#integrations" className="hover:text-zinc-100 transition">Integrations</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <a
              href="https://github.com"
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-borderc px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-surface-2"
            >
              <Github className="h-3.5 w-3.5" />
              GitHub
            </a>
            {token ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
              >
                Open Console
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-white">
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                >
                  Get Started
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative flex min-h-[calc(100vh-3.5rem)] min-h-[calc(100dvh-3.5rem)] items-center overflow-hidden bg-surface-0">
        <ParticleBackground />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_68%_48%_at_50%_50%,rgb(var(--surface-0)/0.54)_0%,transparent_72%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-surface-0 to-transparent"
        />
        <div className="relative z-10 mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="mx-auto max-w-4xl text-center">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-borderc bg-surface-1 px-3 py-1 text-[11px] font-medium text-zinc-400">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
              <span>DAG Orchestration · Gemini Interactions API · MCP · BullMQ</span>
            </div>

            <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl md:text-6xl lg:leading-[1.08]">
              Deterministic workflows meet{' '}
              <span className="text-indigo-400">governed autonomous AI agents</span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-base">
              Design visual DAG automations with pre-flight tool allowlists, Model Context Protocol
              discovery, SSRF-guarded HTTP nodes, and persistent human-in-the-loop approval gates.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                to={token ? '/workflows' : '/register'}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-xs font-medium text-white shadow-sm shadow-indigo-500/20 hover:bg-indigo-500"
              >
                Start Building
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to={token ? '/templates' : '/login'}
                className="inline-flex items-center gap-2 rounded-lg border border-borderc bg-surface-1 px-5 py-2.5 text-xs font-medium text-zinc-200 hover:bg-surface-2"
              >
                Explore Templates
              </Link>
            </div>
          </div>
        </div>

        <div className="pointer-events-none absolute bottom-6 inset-x-0 z-10 flex justify-center">
          <a
            href="#pipeline-demo"
            aria-label="Scroll to workflow demonstration"
            className="pointer-events-auto inline-flex rounded-full border border-borderc bg-surface-1/75 p-2 text-zinc-400 backdrop-blur transition hover:border-indigo-500/50 hover:text-zinc-100"
          >
            <motion.span
              animate={reduceMotion ? undefined : { y: [0, 4, 0] }}
              transition={reduceMotion ? undefined : { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
              className="inline-flex"
            >
              <ChevronDown className="h-4 w-4" />
            </motion.span>
          </a>
        </div>
      </section>

      {/* Animated Workflow Demonstration */}
      <section id="pipeline-demo" className="scroll-mt-20 bg-surface-0 pb-16 pt-4 sm:pb-20 sm:pt-6">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="rounded-2xl border border-borderc bg-surface-1/95 p-5 sm:p-7 shadow-2xl backdrop-blur">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-borderc pb-3 text-xs">
              <div className="flex items-center gap-2 font-mono text-zinc-400">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span>pipeline / research-with-approval.dag</span>
              </div>
              <span className="font-mono text-[11px] text-zinc-500">
                13 Node Types · Topological Sort · Pre-flight Security
              </span>
            </div>

            <div className="relative grid grid-cols-1 gap-3 md:grid-cols-5">
              {DEMO_NODES.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <motion.div
                    key={item.id}
                    initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: reduceMotion ? 0 : idx * 0.08 }}
                    className="relative flex flex-col justify-between rounded-xl border border-borderc bg-surface-0 p-3.5"
                  >
                    {!reduceMotion && (
                      <motion.div
                        aria-hidden="true"
                        animate={{ opacity: [0.25, 0.9, 0.25] }}
                        transition={{ duration: 2.5, repeat: Infinity, delay: idx * 0.45 }}
                        className="pointer-events-none absolute inset-x-3 top-0 h-px bg-indigo-400/70"
                      />
                    )}
                    <div className="flex items-center justify-between">
                      <span className={`flex h-8 w-8 items-center justify-center rounded-lg border bg-surface-1 ${item.accent}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="rounded border border-borderc bg-surface-1 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                        {item.status}
                      </span>
                    </div>
                    <div className="mt-3">
                      <p className="text-xs font-semibold">{item.label}</p>
                      <p className="mt-0.5 font-mono text-[10px] text-zinc-500">{item.sub}</p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Bento Capabilities */}
      <section id="features" className="border-t border-borderc bg-surface-1/40 py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-indigo-400">Platform Core</p>
            <h2 className="mt-1.5 text-xl font-semibold tracking-tight sm:text-2xl">
              Engineered for verifiable orchestration
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                icon: GitBranch,
                title: 'DAG Execution & Branching',
                desc: 'Kahn topological sorting, cycle detection, 7 condition operators, skipped-node tracking, and node-level latency telemetry.'
              },
              {
                icon: ShieldCheck,
                title: 'Human-in-the-Loop Governance',
                desc: 'Suspend execution at approval gates, inspect exact JSON payloads, enforce expirations, and block AI self-approvals.'
              },
              {
                icon: Lock,
                title: 'Zero-Trust Security',
                desc: 'AES-256-GCM encrypted user credentials, SSRF-protected HTTP requests, JWT + RBAC, Helmet, and pre-flight tool allowlists.'
              }
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.title} className="rounded-xl border border-borderc bg-surface-1 p-5 transition hover:border-zinc-500/60">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-borderc bg-surface-0 text-indigo-400">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="mt-3.5 text-sm font-semibold">{card.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{card.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Agent Loop & Architecture */}
      <section id="agents" className="border-t border-borderc py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-indigo-400">
                Autonomous Agent Runtime
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight">
                Bounded reasoning with full tool-call traceability
              </h2>
              <p className="mt-3 text-xs leading-relaxed text-zinc-400 sm:text-sm">
                Powered by the Google Gemini Interactions API, each Autonomous Agent executes inside
                server-enforced iteration caps, tool-call budgets, timeouts, and transient retry guards.
              </p>
              <ul className="mt-5 space-y-2.5 text-xs text-zinc-300">
                {[
                  'Restricted or unknown tools rejected before Gemini is invoked',
                  'Untrusted <workflow_data> context delimiters prevent prompt injection',
                  'Per-hop execution trace and token usage saved in MongoDB',
                  'Optional owner-scoped persistent conversation memory'
                ].map((pt) => (
                  <li key={pt} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div id="architecture" className="rounded-xl border border-borderc bg-surface-1 p-5 font-mono text-xs">
              <div className="mb-3 flex items-center gap-2 border-b border-borderc pb-2 text-zinc-400">
                <Terminal className="h-4 w-4 text-indigo-400" />
                <span>Execution Architecture</span>
              </div>
              <pre className="overflow-x-auto text-[11px] leading-relaxed text-zinc-300">{`React + @xyflow/react Canvas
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
   └──▶ AES-256-GCM Credentials Vault (MongoDB)`}</pre>
            </div>
          </div>
        </div>
      </section>

      {/* Integrations */}
      <section id="integrations" className="border-t border-borderc bg-surface-1/40 py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-xl font-semibold tracking-tight">Native Integrations</h2>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { mark: GeminiMark, title: 'Google Gemini', desc: 'Text, structured JSON schema, and native function calling.' },
              { mark: McpMark, title: 'Model Context Protocol', desc: 'Schema discovery and whitelisted MCP tool execution.' },
              { mark: TelegramMark, title: 'Telegram Bot API', desc: 'Encrypted per-user bot credentials and approval-gated alerts.' },
              { mark: HttpMark, title: 'SSRF-Safe HTTP', desc: 'Public API requests with DNS IP filtering and response caps.' }
            ].map((item) => {
              const Mark = item.mark;
              return (
                <div key={item.title} className="rounded-xl border border-borderc bg-surface-1 p-4">
                  <Mark className="h-6 w-6" />
                  <h3 className="mt-3 text-xs font-semibold">{item.title}</h3>
                  <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="border-t border-borderc py-8 text-center text-xs text-zinc-500">
        AetherFlow · Agentic AI Automation Platform
      </footer>
    </div>
  );
}
