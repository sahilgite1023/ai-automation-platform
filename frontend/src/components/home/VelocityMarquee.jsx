import React, { useRef } from 'react';
import {
  motion,
  useAnimationFrame,
  useMotionValue,
  useReducedMotion,
  useTransform
} from 'framer-motion';

const STACK_ITEMS = [
  'DAG Orchestration',
  'Kahn Topological Sort',
  'Gemini Interactions API',
  'Model Context Protocol',
  'BullMQ + Redis',
  'AES-256-GCM Vault',
  'SSRF-Safe HTTP',
  'HITL Approval Gates',
  '13 Node Types',
  'Croner Scheduling',
  'Pre-flight Allowlists'
];

/**
 * Signature Lenis-style scroll-velocity-reactive horizontal ticker.
 * Continuously glides and smoothly accelerates in the direction of page scroll velocity.
 */
export default function VelocityMarquee({ velocity }) {
  const reduceMotion = useReducedMotion();
  const baseX = useMotionValue(0);
  const pausedRef = useRef(false);

  // Subtle horizontal shift from -50% to 0% for seamless infinite loop
  const x = useTransform(baseX, (v) => {
    const wrapped = ((v % 50) + 50) % 50;
    return `${-wrapped}%`;
  });

  useAnimationFrame((_, delta) => {
    if (reduceMotion || pausedRef.current) return;
    const clampedDelta = Math.min(delta, 64) / 1000;
    const vel = velocity ? velocity.get() : 0;
    // Clamp velocity contribution so aggressive scrolling feels controlled & editorial
    const boost = Math.max(-18, Math.min(18, vel * 0.25));
    const speed = 1.65 + Math.abs(boost) * 0.55;
    const direction = vel < -1.5 ? -1 : 1;
    baseX.set(baseX.get() + direction * speed * clampedDelta);
  });

  const repeated = [...STACK_ITEMS, ...STACK_ITEMS];

  return (
    <div
      className="relative overflow-hidden border-y border-borderc bg-surface-1/60 py-3.5"
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
      }}
      aria-label="Platform capabilities ticker"
    >
      {/* Edge fade masks */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-20 bg-gradient-to-r from-surface-0 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-20 bg-gradient-to-l from-surface-0 to-transparent"
      />

      <motion.div
        style={reduceMotion ? undefined : { x }}
        className="flex w-max items-center gap-8 whitespace-nowrap will-change-transform"
      >
        {repeated.map((label, i) => (
          <div key={`${label}-${i}`} className="flex items-center gap-8">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-500 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100">
              {label}
            </span>
            <span
              aria-hidden="true"
              className="font-mono text-[10px] text-indigo-500/60 dark:text-indigo-400/60"
            >
              +
            </span>
          </div>
        ))}
      </motion.div>
    </div>
  );
}
