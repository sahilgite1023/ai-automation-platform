import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { NODE_CATEGORIES, NODE_DEFINITIONS } from '../../data/nodeDefinitions';
import { useAuthStore } from '../../store/useAuthStore';
import SpotlightCard from './SpotlightCard';

/**
 * Signature Lenis pinned horizontal-scroll track showcasing all 13 real node types
 * from nodeDefinitions.js. On desktop, vertical scroll glides the track horizontally
 * using dynamically measured overflow so card 13 lands pixel-perfect on every viewport.
 */
export default function HorizontalNodeTrack() {
  const trackWrapperRef = useRef(null);
  const viewportRef = useRef(null);
  const trackRef = useRef(null);
  const [maxShift, setMaxShift] = useState(0);
  const reduceMotion = useReducedMotion();
  const token = useAuthStore((s) => s.token);

  useEffect(() => {
    const measure = () => {
      if (!viewportRef.current || !trackRef.current) return;
      if (window.innerWidth < 1024) {
        setMaxShift(0);
        return;
      }
      const overflow = trackRef.current.scrollWidth - viewportRef.current.clientWidth;
      setMaxShift(Math.max(0, overflow));
    };

    measure();
    const ro = new ResizeObserver(measure);
    if (viewportRef.current) ro.observe(viewportRef.current);
    if (trackRef.current) ro.observe(trackRef.current);
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const { scrollYProgress } = useScroll({
    target: trackWrapperRef,
    offset: ['start start', 'end end']
  });

  const x = useTransform(scrollYProgress, [0, 1], [0, -maxShift]);
  const progressScale = useTransform(scrollYProgress, [0, 1], [0.05, 1]);

  return (
    <section id="nodes" className="relative border-t border-borderc bg-surface-0">
      <div
        ref={trackWrapperRef}
        className={`relative ${reduceMotion ? 'py-20' : 'lg:h-[260vh]'}`}
      >
        <div
          className={`${
            reduceMotion ? '' : 'lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:justify-center'
          } overflow-hidden py-20 lg:py-0`}
        >
          {/* Header Row */}
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-indigo-500 dark:text-indigo-400">
                  <span className="h-px w-6 bg-indigo-500/70" />
                  <span>13 Node Types · Modular Primitives</span>
                </div>
                <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-zinc-900 dark:text-zinc-50 sm:text-4xl">
                  Compose deterministic logic with autonomous agents
                </h2>
              </div>

              <div className="flex items-center gap-4">
                <Link
                  to={token ? '/templates' : '/register'}
                  className="group inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 transition hover:text-indigo-500 dark:text-indigo-400"
                >
                  Open workflow templates
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            </div>

            {/* Subtle horizontal progress bar synced to Lenis scroll */}
            {!reduceMotion && (
              <div className="mt-8 hidden h-px w-full bg-borderc lg:block">
                <motion.div
                  style={{ scaleX: progressScale }}
                  className="h-[2px] w-full origin-left -translate-y-[0.5px] bg-indigo-500"
                />
              </div>
            )}
          </div>

          {/* Track: Framer horizontal scrub on lg+, native swipe on mobile */}
          <div
            ref={viewportRef}
            className="mt-10 overflow-x-auto px-4 pb-4 no-scrollbar sm:px-6 lg:overflow-hidden lg:px-0 lg:pb-0"
          >
            <motion.div
              ref={trackRef}
              style={reduceMotion ? undefined : { x }}
              className="flex w-max gap-4 will-change-transform lg:px-[max(2rem,calc((100vw-80rem)/2+2rem))]"
            >
              {NODE_DEFINITIONS.map((node, idx) => {
                const cat = NODE_CATEGORIES[node.category] || NODE_CATEGORIES.logic;
                return (
                  <SpotlightCard
                    key={node.type}
                    showTicks
                    className="flex h-[240px] w-[280px] shrink-0 flex-col justify-between p-5 sm:w-[300px]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                          {String(idx + 1).padStart(2, '0')} / 13
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 font-mono text-[10px] ${cat.badgeBg}`}
                        >
                          {cat.label}
                        </span>
                      </div>

                      <h3 className="mt-5 text-base font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
                        {node.label}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                        {node.description}
                      </p>
                    </div>

                    <div className="border-t border-borderc pt-3">
                      <code className="font-mono text-[10.5px] text-zinc-500 dark:text-zinc-400">
                        type: &quot;{node.type}&quot;
                      </code>
                    </div>
                  </SpotlightCard>
                );
              })}
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
