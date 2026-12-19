import React, { useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import {
  Activity,
  Bot,
  CheckCircle2,
  GitBranch,
  Lock,
  ShieldCheck,
  Terminal
} from 'lucide-react';
import SpotlightCard from './SpotlightCard';

const CORE_PILLARS = [
  {
    index: '01',
    tag: 'ORCHESTRATION',
    icon: GitBranch,
    accent: 'text-emerald-500 dark:text-emerald-400',
    title: 'DAG Execution & Branching',
    desc: 'Kahn topological sorting, cycle detection, 7 condition operators, skipped-node tracking, and node-level latency telemetry.',
    specs: ['Kahn Topological Sort', 'Cycle Detection', '7 Condition Operators', 'Latency Telemetry'],
    snippet: `// Pre-flight graph validation
order = topologicalSort(nodes, edges)
assertNoCycles(order)
branch = evaluateCondition(ctx, 'data.score', 'gte', 0.8)`
  },
  {
    index: '02',
    tag: 'GOVERNANCE',
    icon: ShieldCheck,
    accent: 'text-amber-500 dark:text-amber-400',
    title: 'Human-in-the-Loop Governance',
    desc: 'Suspend execution at approval gates, inspect exact JSON payloads, enforce expirations, and block AI self-approvals.',
    specs: ['Atomic State Locks', 'Exact Payload Review', 'TTL Expirations', 'No Self-Approval'],
    snippet: `// Atomic pending → approved transition
ApprovalRequest.findOneAndUpdate(
  { _id, status: 'pending', expiresAt: { $gt: now } },
  { $set: { status: 'approved', decidedBy: ownerId } }
)`
  },
  {
    index: '03',
    tag: 'SECURITY',
    icon: Lock,
    accent: 'text-sky-500 dark:text-sky-400',
    title: 'Zero-Trust Security',
    desc: 'AES-256-GCM encrypted user credentials, SSRF-protected HTTP requests, JWT + RBAC, Helmet, and pre-flight tool allowlists.',
    specs: ['AES-256-GCM Vault', 'SSRF IP Filtering', 'JWT + RBAC', 'Tool Allowlists'],
    snippet: `// Outbound HTTP guardrail
assertPublicDnsIp(resolvedIp) // blocks 127/8, 10/8, 169.254/16
validateAllowedTools(node.allowedTools, registry)
decryptVaultSecret(cred, masterKey)`
  }
];

const AGENT_CHECKS = [
  'Restricted or unknown tools rejected before Gemini is invoked',
  'Untrusted <workflow_data> context delimiters prevent prompt injection',
  'Per-hop execution trace and token usage saved in MongoDB',
  'Optional owner-scoped persistent conversation memory'
];

const AGENT_TRACE_STEPS = [
  { step: '01', phase: 'pre-flight', detail: 'validateToolAllowlist(["fetch_job_openings", "get_current_datetime"])', status: 'ok', tone: 'text-emerald-400' },
  { step: '02', phase: 'delimiter', detail: 'wrapUntrustedContext(<workflow_data>...</workflow_data>)', status: 'safe', tone: 'text-sky-400' },
  { step: '03', phase: 'gemini.call', detail: 'interactions.create(maxIterations: 5, maxToolCalls: 10)', status: 'hop 1', tone: 'text-indigo-400' },
  { step: '04', phase: 'mcp.tool', detail: 'invoke("get_current_datetime") → 14ms', status: '200', tone: 'text-amber-400' },
  { step: '05', phase: 'persist', detail: 'execution.trace.push(hop) + tokenUsage saved in MongoDB', status: 'done', tone: 'text-emerald-400' }
];

export default function LifecycleStickySection() {
  const sectionRef = useRef(null);
  const [activePillar, setActivePillar] = useState(0);
  const reduceMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end']
  });

  const lineScaleY = useTransform(scrollYProgress, [0, 1], [0.15, 1]);

  return (
    <>
      {/* Sticky Split Section: Platform Core */}
      <section
        id="features"
        ref={sectionRef}
        className="relative border-t border-borderc bg-surface-0 py-24 lg:py-32"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
            {/* Left Pinned Editorial Rail */}
            <div className="lg:col-span-5">
              <div className="lg:sticky lg:top-28">
                <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-indigo-500 dark:text-indigo-400">
                  <span className="h-px w-6 bg-indigo-500/70" />
                  <span>Platform Core</span>
                </div>

                <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-zinc-900 dark:text-zinc-50 sm:text-4xl lg:leading-[1.08]">
                  Engineered for verifiable orchestration
                </h2>

                <p className="mt-4 max-w-md text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                  Every workflow runs through strict graph validation, atomic approval locks,
                  and encrypted credential boundaries before touching an external API or model.
                </p>

                {/* Scroll-linked vertical index rail */}
                <div className="relative mt-10 hidden pl-5 lg:block">
                  <div className="absolute bottom-1 left-0 top-1 w-px bg-borderc">
                    <motion.div
                      style={reduceMotion ? undefined : { scaleY: lineScaleY }}
                      className="h-full w-full origin-top bg-indigo-500"
                    />
                  </div>
                  <div className="space-y-4">
                    {CORE_PILLARS.map((pillar, idx) => (
                      <a
                        key={pillar.index}
                        href={`#pillar-${pillar.index}`}
                        onClick={() => setActivePillar(idx)}
                        className={`group flex items-baseline gap-3 text-left transition-colors ${
                          activePillar === idx
                            ? 'text-zinc-900 dark:text-white'
                            : 'text-zinc-400 hover:text-zinc-700 dark:text-zinc-500 dark:hover:text-zinc-300'
                        }`}
                      >
                        <span className="font-mono text-[11px]">{pillar.index}</span>
                        <span className="text-sm font-medium">{pillar.title}</span>
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Scrolling Editorial Cards */}
            <div className="space-y-6 lg:col-span-7">
              {CORE_PILLARS.map((pillar, idx) => {
                const Icon = pillar.icon;
                return (
                  <motion.div
                    id={`pillar-${pillar.index}`}
                    key={pillar.index}
                    initial={reduceMotion ? false : { opacity: 0, y: 28 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    onViewportEnter={() => setActivePillar(idx)}
                    transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <SpotlightCard showTicks className="p-6 sm:p-8">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-10 w-10 items-center justify-center rounded-lg border border-borderc bg-surface-0 ${pillar.accent}`}
                          >
                            <Icon className="h-[18px] w-[18px]" />
                          </span>
                          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
                            {pillar.index} / {pillar.tag}
                          </span>
                        </div>
                      </div>

                      <h3 className="mt-5 text-xl font-semibold tracking-[-0.02em] text-zinc-900 dark:text-zinc-50">
                        {pillar.title}
                      </h3>

                      <p className="mt-2.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                        {pillar.desc}
                      </p>

                      {/* Spec chips */}
                      <div className="mt-5 flex flex-wrap gap-2">
                        {pillar.specs.map((spec) => (
                          <span
                            key={spec}
                            className="rounded-md border border-borderc bg-surface-0 px-2.5 py-1 font-mono text-[10.5px] text-zinc-600 dark:text-zinc-400"
                          >
                            {spec}
                          </span>
                        ))}
                      </div>

                      {/* Real architectural pseudo-snippet */}
                      <div className="mt-6 overflow-x-auto rounded-lg border border-borderc bg-surface-0/90 p-4">
                        <pre className="font-mono text-[11.5px] leading-relaxed text-zinc-700 dark:text-zinc-300">
                          {pillar.snippet}
                        </pre>
                      </div>
                    </SpotlightCard>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Autonomous Agent Runtime Band (Inverted/Elevated Editorial Contrast) */}
      <section
        id="agents"
        className="relative overflow-hidden border-t border-borderc bg-surface-1/60 py-24 lg:py-32"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-grid-hairline opacity-60"
        />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center lg:gap-16">
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-6"
            >
              <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-indigo-500 dark:text-indigo-400">
                <Bot className="h-3.5 w-3.5" />
                <span>Autonomous Agent Runtime</span>
              </div>

              <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-zinc-900 dark:text-zinc-50 sm:text-4xl lg:leading-[1.08]">
                Bounded reasoning with full tool-call traceability
              </h2>

              <p className="mt-4 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400 sm:text-[15px]">
                Powered by the Google Gemini Interactions API, each Autonomous Agent executes inside
                server-enforced iteration caps, tool-call budgets, timeouts, and transient retry guards.
              </p>

              <ul className="mt-7 divide-y divide-borderc border-y border-borderc">
                {AGENT_CHECKS.map((point, idx) => (
                  <li key={point} className="flex items-start gap-3.5 py-3.5">
                    <span className="mt-0.5 font-mono text-[10.5px] text-zinc-400 dark:text-zinc-500">
                      0{idx + 1}
                    </span>
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500 dark:text-emerald-400" />
                    <span className="text-[13px] leading-snug text-zinc-700 dark:text-zinc-200">
                      {point}
                    </span>
                  </li>
                ))}
              </ul>
            </motion.div>

            {/* Right Runtime Trace Console */}
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-6"
            >
              <SpotlightCard showTicks className="bg-surface-0 p-0 shadow-2xl shadow-black/10 dark:shadow-black/40">
                <div className="flex items-center justify-between border-b border-borderc bg-surface-1 px-4 py-3">
                  <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                    <Terminal className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400" />
                    <span>agent-runtime.trace</span>
                  </div>
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                    <Activity className="h-2.5 w-2.5" />
                    bounded loop
                  </div>
                </div>

                {/* Limits strip */}
                <div className="grid grid-cols-3 divide-x divide-borderc border-b border-borderc bg-surface-1/50 font-mono text-[11px]">
                  <div className="px-4 py-3">
                    <p className="text-[10px] text-zinc-400 dark:text-zinc-500">MAX ITERATIONS</p>
                    <p className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">5 steps</p>
                  </div>
                  <div className="px-4 py-3">
                    <p className="text-[10px] text-zinc-400 dark:text-zinc-500">TOOL BUDGET</p>
                    <p className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">10 calls</p>
                  </div>
                  <div className="px-4 py-3">
                    <p className="text-[10px] text-zinc-400 dark:text-zinc-500">TIMEOUT</p>
                    <p className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">30,000 ms</p>
                  </div>
                </div>

                {/* Per-hop trace rows */}
                <div className="divide-y divide-borderc">
                  {AGENT_TRACE_STEPS.map((row) => (
                    <div
                      key={row.step}
                      className="flex flex-col gap-1 px-4 py-3 transition-colors hover:bg-surface-1/80 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                    >
                      <div className="flex min-w-0 items-center gap-3 font-mono text-[11.5px]">
                        <span className="text-zinc-400 dark:text-zinc-500">{row.step}</span>
                        <span className={`shrink-0 font-medium ${row.tone}`}>{row.phase}</span>
                        <span className="truncate text-zinc-600 dark:text-zinc-300">{row.detail}</span>
                      </div>
                      <span className="w-fit shrink-0 rounded border border-borderc bg-surface-1 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                        {row.status}
                      </span>
                    </div>
                  ))}
                </div>
              </SpotlightCard>
            </motion.div>
          </div>
        </div>
      </section>
    </>
  );
}
