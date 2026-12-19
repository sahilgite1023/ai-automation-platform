import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import {
  Bot,
  Check,
  Clock,
  Globe,
  Play,
  RotateCcw,
  Send,
  ShieldCheck,
  Wrench
} from 'lucide-react';

const NODES = [
  {
    id: 'trigger',
    type: 'scheduleTrigger',
    category: 'TRIGGER',
    title: 'Schedule Trigger',
    sub: '0 9 * * * · UTC',
    latency: '2ms',
    icon: Clock,
    dot: 'bg-emerald-500',
    x: 4,
    y: 42,
    guardrail: 'Timezone-aware cron via croner with duplicate run prevention.',
    output: [
      { k: 'trigger', v: '"schedule"', t: 'str' },
      { k: 'cron', v: '"0 9 * * *"', t: 'str' },
      { k: 'timezone', v: '"UTC"', t: 'str' },
      { k: 'deduped', v: 'true', t: 'bool' }
    ]
  },
  {
    id: 'http',
    type: 'httpRequest',
    category: 'HTTP',
    title: 'HTTP Request',
    sub: 'GET · SSRF-guarded',
    latency: '142ms',
    icon: Globe,
    dot: 'bg-sky-500',
    x: 31,
    y: 18,
    guardrail: 'DNS IP filtering blocks loopback, private, link-local, and metadata IPs.',
    output: [
      { k: 'method', v: '"GET"', t: 'str' },
      { k: 'status', v: '200', t: 'num' },
      { k: 'bytes', v: '14280', t: 'num' },
      { k: 'ssrfCheck', v: '"passed"', t: 'str' }
    ]
  },
  {
    id: 'agent',
    type: 'autonomousAgent',
    category: 'AGENT',
    title: 'Autonomous Agent',
    sub: 'Gemini · 3 tools',
    latency: '1.14s',
    icon: Bot,
    dot: 'bg-indigo-500',
    x: 31,
    y: 62,
    guardrail: 'Pre-flight allowlist check, <workflow_data> delimiters, and step caps.',
    output: [
      { k: 'model', v: '"gemini-interactions"', t: 'str' },
      { k: 'iterations', v: '3', t: 'num' },
      { k: 'toolCalls', v: '3', t: 'num' },
      { k: 'allowlist', v: '"verified"', t: 'str' }
    ]
  },
  {
    id: 'approval',
    type: 'humanApproval',
    category: 'GATE',
    title: 'Human Approval',
    sub: 'Atomic owner lock',
    latency: 'paused',
    icon: ShieldCheck,
    dot: 'bg-amber-500',
    x: 61,
    y: 34,
    guardrail: 'Atomic pending → approved lock; blocks AI self-approval and enforces TTL.',
    output: [
      { k: 'gate', v: '"humanApproval"', t: 'str' },
      { k: 'status', v: '"approved"', t: 'str' },
      { k: 'selfApproval', v: 'false', t: 'bool' },
      { k: 'ttlMinutes', v: '60', t: 'num' }
    ]
  },
  {
    id: 'notify',
    type: 'telegram',
    category: 'NOTIFY',
    title: 'Telegram Notify',
    sub: 'AES-256-GCM vault',
    latency: '96ms',
    icon: Send,
    dot: 'bg-emerald-500',
    x: 61,
    y: 72,
    guardrail: 'Per-user bot token decrypted only inside the worker at dispatch time.',
    output: [
      { k: 'channel', v: '"telegram"', t: 'str' },
      { k: 'encryption', v: '"AES-256-GCM"', t: 'str' },
      { k: 'delivered', v: 'true', t: 'bool' },
      { k: 'attempts', v: '1', t: 'num' }
    ]
  }
];

// Graph edges defined in percentage viewBox coordinates (1000 x 360) for crisp curved Beziers
const EDGES = [
  { id: 'e1', from: 'trigger', to: 'http', d: 'M 280 174 C 330 174, 330 81, 380 81', p1: [280, 174], p2: [380, 81] },
  { id: 'e2', from: 'http', to: 'agent', d: 'M 500 115 L 500 216', p1: [500, 115], p2: [500, 216] },
  { id: 'e3', from: 'agent', to: 'approval', d: 'M 620 250 C 670 250, 670 128, 720 128', p1: [620, 250], p2: [720, 128] },
  { id: 'e4', from: 'approval', to: 'notify', d: 'M 840 162 L 840 245', p1: [840, 162], p2: [840, 245] }
];

// Node absolute positions (matching the 1000x360 coordinate system, evenly balanced)
const NODE_LAYOUT = {
  trigger: { left: '4%', top: '39%', width: '24%' },
  http: { left: '38%', top: '13%', width: '24%' },
  agent: { left: '38%', top: '60%', width: '24%' },
  approval: { left: '72%', top: '26%', width: '24%' },
  notify: { left: '72%', top: '68%', width: '24%' }
};

export default function PipelineShowcase() {
  const containerRef = useRef(null);
  const timerRef = useRef(null);
  const reduceMotion = useReducedMotion();

  const [selectedId, setSelectedId] = useState('agent');
  const [running, setRunning] = useState(false);
  const [completedIds, setCompletedIds] = useState(['trigger', 'http']);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'end start']
  });

  const scale = useTransform(scrollYProgress, [0, 0.35, 0.85, 1], [0.97, 1, 1, 0.99]);
  const y = useTransform(scrollYProgress, [0, 0.35, 1], [20, 0, -12]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const handleRun = () => {
    if (running) return;
    if (timerRef.current) clearInterval(timerRef.current);

    setRunning(true);
    setCompletedIds([]);
    let step = 0;

    setSelectedId(NODES[0].id);

    timerRef.current = setInterval(() => {
      const doneNode = NODES[step];
      setCompletedIds((prev) => [...prev, doneNode.id]);
      step += 1;

      if (step >= NODES.length) {
        clearInterval(timerRef.current);
        timerRef.current = null;
        setRunning(false);
      } else {
        setSelectedId(NODES[step].id);
      }
    }, 620);
  };

  const handleReset = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRunning(false);
    setCompletedIds(['trigger', 'http']);
    setSelectedId('agent');
  };

  const activeNode = NODES.find((n) => n.id === selectedId) || NODES[2];
  const isNodeDone = (id) => completedIds.includes(id);

  return (
    <motion.div
      ref={containerRef}
      style={reduceMotion ? undefined : { scale, y }}
      className="relative mx-auto mt-14 max-w-6xl will-change-transform"
    >
      <div className="overflow-hidden rounded-xl border border-borderc bg-surface-1 shadow-2xl shadow-black/15 dark:shadow-black/50">
        {/* Authentic flat studio toolbar — no fake traffic lights */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-borderc bg-surface-1 px-4 py-2.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              research-with-approval
            </span>
            <span className="hidden h-3.5 w-px bg-borderc sm:block" />
            <span className="hidden font-mono text-[11px] text-zinc-500 dark:text-zinc-400 sm:inline">
              DAG · 5 nodes · Topological sort
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden font-mono text-[11px] text-zinc-500 dark:text-zinc-400 md:inline">
              {running
                ? `Executing ${selectedId}...`
                : completedIds.length === NODES.length
                ? 'Last run: 1.38s'
                : 'Ready'}
            </span>
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset simulation"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-borderc bg-surface-0 text-zinc-500 transition hover:bg-surface-2 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={handleRun}
              disabled={running}
              className="inline-flex h-7 items-center gap-1.5 rounded-md bg-zinc-900 px-3 text-[11px] font-medium text-white transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
            >
              <Play className="h-3 w-3 fill-current" />
              {running ? 'Running' : 'Simulate run'}
            </button>
          </div>
        </div>

        {/* Split Studio Workspace: Canvas (left) + Inspector (right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Canvas Area */}
          <div className="relative bg-surface-0 lg:col-span-8">
            {/* Subtle real dot-grid canvas background (like @xyflow/react) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-60 dark:opacity-45"
              style={{
                backgroundImage:
                  'radial-gradient(rgba(113, 113, 122, 0.35) 1px, transparent 1px)',
                backgroundSize: '20px 20px'
              }}
            />

            {/* Desktop Graph View (exact curved DAG layout) */}
            <div className="relative hidden h-[360px] w-full md:block">
              <svg
                viewBox="0 0 1000 360"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full"
                aria-hidden="true"
              >
                {EDGES.map((edge) => {
                  const active = isNodeDone(edge.from) || selectedId === edge.to;
                  return (
                    <g key={edge.id}>
                      <path
                        d={edge.d}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        className="text-zinc-300 dark:text-zinc-700"
                      />
                      {active && (
                        <path
                          d={edge.d}
                          fill="none"
                          stroke="#6366f1"
                          strokeWidth="1.75"
                          strokeDasharray={running && selectedId === edge.to ? '6 5' : undefined}
                          className={
                            running && selectedId === edge.to ? 'opacity-100' : 'opacity-65'
                          }
                        />
                      )}
                      <circle cx={edge.p1[0]} cy={edge.p1[1]} r="3" fill={active ? '#6366f1' : '#71717a'} />
                      <circle cx={edge.p2[0]} cy={edge.p2[1]} r="3" fill={active ? '#6366f1' : '#71717a'} />
                    </g>
                  );
                })}
              </svg>

              {NODES.map((node) => {
                const Icon = node.icon;
                const selected = selectedId === node.id;
                const done = isNodeDone(node.id);
                const pos = NODE_LAYOUT[node.id];

                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedId(node.id)}
                    style={{ left: pos.left, top: pos.top, width: pos.width }}
                    className={`absolute flex flex-col rounded-lg border bg-surface-1 text-left transition-all duration-150 ${
                      selected
                        ? 'z-10 border-indigo-500 ring-1 ring-indigo-500/30 shadow-md shadow-black/10 dark:shadow-black/40'
                        : 'border-borderc hover:border-zinc-400 dark:hover:border-zinc-600'
                    }`}
                  >
                    {/* Tiny crisp node header bar */}
                    <div className="flex items-center justify-between border-b border-borderc bg-surface-2/50 px-2.5 py-1">
                      <span className="flex items-center gap-1.5 font-mono text-[9.5px] font-medium tracking-wider text-zinc-500 dark:text-zinc-400">
                        <span className={`h-1.5 w-1.5 rounded-full ${node.dot}`} />
                        {node.category}
                      </span>
                      <span className="flex items-center gap-1 font-mono text-[9.5px] text-zinc-400 dark:text-zinc-500">
                        {done && <Check className="h-2.5 w-2.5 text-emerald-500" />}
                        {node.latency}
                      </span>
                    </div>

                    {/* Node body */}
                    <div className="flex items-center gap-2.5 px-2.5 py-2.5">
                      <Icon className="h-3.5 w-3.5 shrink-0 text-zinc-500 dark:text-zinc-400" />
                      <div className="min-w-0">
                        <p className="truncate text-[11.5px] font-medium leading-tight text-zinc-900 dark:text-zinc-100">
                          {node.title}
                        </p>
                        <p className="mt-0.5 truncate font-mono text-[9.5px] text-zinc-500 dark:text-zinc-400">
                          {node.sub}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}

              {/* Small authentic MCP tool attachment hint beneath the Agent node */}
              <div
                style={{ left: '38%', top: '84%' }}
                className="pointer-events-none absolute flex items-center gap-1.5 rounded border border-dashed border-borderc bg-surface-1/90 px-2.5 py-1 font-mono text-[9.5px] text-zinc-500 dark:text-zinc-400"
              >
                <Wrench className="h-2.5 w-2.5 text-zinc-400" />
                <span>allowlist: 3 MCP tools</span>
              </div>

              {/* Quiet bottom-left legend */}
              <div className="pointer-events-none absolute bottom-3 left-3.5 font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                Click any node to inspect execution trace
              </div>
            </div>

            {/* Mobile compact stacked list */}
            <div className="relative space-y-2 p-4 md:hidden">
              {NODES.map((node) => {
                const Icon = node.icon;
                const selected = selectedId === node.id;
                const done = isNodeDone(node.id);
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedId(node.id)}
                    className={`flex w-full items-center justify-between rounded-lg border bg-surface-1 px-3 py-2.5 text-left transition ${
                      selected
                        ? 'border-indigo-500 ring-1 ring-indigo-500/30'
                        : 'border-borderc'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${node.dot}`} />
                      <Icon className="h-3.5 w-3.5 shrink-0 text-zinc-500 dark:text-zinc-400" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                          {node.title}
                        </p>
                        <p className="truncate font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                          {node.sub}
                        </p>
                      </div>
                    </div>
                    <span className="flex items-center gap-1 font-mono text-[10px] text-zinc-400">
                      {done && <Check className="h-3 w-3 text-emerald-500" />}
                      {node.latency}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Inspector Panel (flat, crisp, real dev-tool look) */}
          <div className="flex flex-col justify-between border-t border-borderc bg-surface-1 p-4 sm:p-5 lg:col-span-4 lg:border-l lg:border-t-0">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">
                  Node Inspector
                </span>
                <span className="font-mono text-[10.5px] text-zinc-500 dark:text-zinc-400">
                  {activeNode.type}
                </span>
              </div>

              <h3 className="mt-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {activeNode.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                {activeNode.guardrail}
              </p>

              {/* Formatted multi-line JSON output */}
              <div className="mt-4">
                <p className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500">
                  Output Payload
                </p>
                <div className="rounded-lg border border-borderc bg-surface-0 px-3.5 py-3 font-mono text-[11px] leading-[1.65]">
                  <div className="text-zinc-400">{'{'}</div>
                  {activeNode.output.map((entry, idx) => {
                    const comma = idx < activeNode.output.length - 1 ? ',' : '';
                    const valClass =
                      entry.t === 'str'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : entry.t === 'num'
                        ? 'text-sky-600 dark:text-sky-400'
                        : 'text-indigo-600 dark:text-indigo-400';
                    return (
                      <div key={entry.k} className="pl-3">
                        <span className="text-zinc-600 dark:text-zinc-300">&quot;{entry.k}&quot;</span>
                        <span className="text-zinc-400">: </span>
                        <span className={valClass}>{entry.v}</span>
                        <span className="text-zinc-400">{comma}</span>
                      </div>
                    );
                  })}
                  <div className="text-zinc-400">{'}'}</div>
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-borderc pt-3.5 font-mono text-[11px]">
              <div>
                <span className="block text-[10px] text-zinc-400 dark:text-zinc-500">LATENCY</span>
                <span className="text-zinc-800 dark:text-zinc-200">{activeNode.latency}</span>
              </div>
              <div>
                <span className="block text-[10px] text-zinc-400 dark:text-zinc-500">PRE-FLIGHT</span>
                <span className="text-emerald-600 dark:text-emerald-400">verified</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
