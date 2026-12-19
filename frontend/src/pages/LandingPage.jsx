import React, { useCallback, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import Lenis from 'lenis';
import { motion, useMotionValue, useReducedMotion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Github } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import {
  AetherFlowMark,
  GeminiMark,
  HttpMark,
  McpMark,
  TelegramMark
} from '../components/ProviderIcons';
import HomeHeader from '../components/home/HomeHeader';
import HeroFieldCanvas from '../components/home/HeroFieldCanvas';
import PipelineShowcase from '../components/home/PipelineShowcase';
import VelocityMarquee from '../components/home/VelocityMarquee';
import LifecycleStickySection from '../components/home/LifecycleStickySection';
import HorizontalNodeTrack from '../components/home/HorizontalNodeTrack';
import ArchitectureSection from '../components/home/ArchitectureSection';
import SpotlightCard from '../components/home/SpotlightCard';

const INTEGRATIONS = [
  {
    index: '01',
    mark: GeminiMark,
    title: 'Google Gemini',
    tag: 'AI & AGENTS',
    desc: 'Text, structured JSON schema, and native function calling.'
  },
  {
    index: '02',
    mark: McpMark,
    title: 'Model Context Protocol',
    tag: 'TOOL DISCOVERY',
    desc: 'Schema discovery and whitelisted MCP tool execution.'
  },
  {
    index: '03',
    mark: TelegramMark,
    title: 'Telegram Bot API',
    tag: 'NOTIFICATIONS',
    desc: 'Encrypted per-user bot credentials and approval-gated alerts.'
  },
  {
    index: '04',
    mark: HttpMark,
    title: 'SSRF-Safe HTTP',
    tag: 'EXTERNAL APIS',
    desc: 'Public API requests with DNS IP filtering and response caps.'
  }
];

export default function LandingPage() {
  const token = useAuthStore((s) => s.token);
  const reduceMotion = useReducedMotion();
  const lenisRef = useRef(null);
  const scrollVelocity = useMotionValue(0);

  // Scoped Lenis smooth scroll engine (cleaned up on unmount so React Flow pages stay untouched)
  useEffect(() => {
    if (reduceMotion) return undefined;

    const lenis = new Lenis({
      lerp: 0.09,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.5
    });
    lenisRef.current = lenis;

    const onScroll = (instance) => {
      scrollVelocity.set(instance.velocity || 0);
    };
    lenis.on('scroll', onScroll);

    let rafId = 0;
    const raf = (time) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.off('scroll', onScroll);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [reduceMotion, scrollVelocity]);

  const handleNavigateHash = useCallback((hash) => {
    if (hash === '#top') {
      if (lenisRef.current) {
        lenisRef.current.scrollTo(0, { duration: 1.0 });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    const target = document.querySelector(hash);
    if (!target) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { offset: -64, duration: 1.05 });
    } else {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  return (
    <div id="top" className="min-h-screen bg-surface-0 text-zinc-900 dark:text-zinc-100">
      {/* Header floats over animated hero background and turns frosted on scroll */}
      <HomeHeader onNavigateHash={handleNavigateHash} />

      <main>
        {/* Hero Section with full-bleed animated interactive canvas flowing behind header */}
        <section className="relative -mt-16 overflow-x-clip pb-20 pt-28 sm:pb-24 sm:pt-36 lg:pb-28 lg:pt-40">
          <HeroFieldCanvas />

          {/* Gentle edge & bottom fade so text and next section transition seamlessly */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-surface-0 via-surface-0/75 to-transparent"
          />

          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-4xl text-center">
              <motion.div
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="mb-7 inline-flex items-center gap-2.5 rounded-full border border-borderc bg-surface-1/80 px-3.5 py-1.5 text-[11px] font-medium text-zinc-600 backdrop-blur-md dark:text-zinc-300"
              >
                <span className="relative flex h-2 w-2">
                  {!reduceMotion && (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-400 opacity-60" />
                  )}
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-indigo-500 dark:bg-indigo-400" />
                </span>
                <span className="font-mono tracking-tight">
                  DAG Orchestration · Gemini Interactions API · MCP · BullMQ
                </span>
              </motion.div>

              <motion.h1
                initial={reduceMotion ? false : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
                className="text-4xl font-semibold tracking-[-0.038em] text-zinc-900 dark:text-zinc-50 sm:text-6xl lg:text-[64px] lg:leading-[1.04]"
              >
                Deterministic workflows meet{' '}
                <span className="text-indigo-600 dark:text-indigo-400">
                  governed autonomous AI agents
                </span>
              </motion.h1>

              <motion.p
                initial={reduceMotion ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
                className="mx-auto mt-6 max-w-2xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400 sm:text-base lg:text-[17px]"
              >
                Design visual DAG automations with pre-flight tool allowlists, Model Context Protocol
                discovery, SSRF-guarded HTTP nodes, and persistent human-in-the-loop approval gates.
              </motion.p>

              <motion.div
                initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="mt-9 flex flex-wrap items-center justify-center gap-3"
              >
                <Link
                  to={token ? '/workflows' : '/register'}
                  className="group inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-[13px] font-medium text-white shadow-lg shadow-indigo-500/20 transition hover:bg-indigo-500"
                >
                  Start Building
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <Link
                  to={token ? '/templates' : '/login'}
                  className="inline-flex items-center gap-2 rounded-lg border border-borderc bg-surface-1/85 px-5 py-2.5 text-[13px] font-medium text-zinc-800 backdrop-blur-md transition hover:border-zinc-400 hover:bg-surface-2 dark:text-zinc-200 dark:hover:border-zinc-600"
                >
                  Explore Templates
                </Link>
              </motion.div>
            </div>

            {/* Interactive, scroll-scrubbed DAG showcase */}
            <PipelineShowcase />
          </div>
        </section>

        {/* Lenis Velocity-Reactive Capabilities Marquee */}
        <VelocityMarquee velocity={scrollVelocity} />

        {/* Sticky Split Storytelling: Platform Core + Agent Runtime */}
        <LifecycleStickySection />

        {/* Pinned Horizontal Scroll Track: All 13 Real Node Types */}
        <HorizontalNodeTrack />

        {/* Interactive Execution Architecture + ASCII View */}
        <ArchitectureSection />

        {/* Native Integrations */}
        <section
          id="integrations"
          className="relative border-t border-borderc bg-surface-0 py-24 lg:py-28"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-indigo-500 dark:text-indigo-400">
                  <span className="h-px w-6 bg-indigo-500/70" />
                  <span>Ecosystem</span>
                </div>
                <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-zinc-900 dark:text-zinc-50 sm:text-4xl">
                  Native Integrations
                </h2>
              </div>
              <Link
                to={token ? '/integrations' : '/login'}
                className="group inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
              >
                Manage credentials vault
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {INTEGRATIONS.map((item, idx) => {
                const Mark = item.mark;
                return (
                  <motion.div
                    key={item.title}
                    initial={reduceMotion ? false : { opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{
                      duration: 0.45,
                      delay: reduceMotion ? 0 : idx * 0.06,
                      ease: [0.22, 1, 0.36, 1]
                    }}
                  >
                    <SpotlightCard
                      showTicks
                      className="flex h-full flex-col justify-between p-5 sm:p-6"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-borderc bg-surface-0">
                            <Mark className="h-6 w-6" />
                          </span>
                          <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                            {item.index}
                          </span>
                        </div>
                        <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">
                          {item.tag}
                        </p>
                        <h3 className="mt-1 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                          {item.title}
                        </h3>
                        <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                          {item.desc}
                        </p>
                      </div>
                    </SpotlightCard>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Closing Editorial CTA Band echoing the animated hero canvas */}
        <section className="relative overflow-hidden border-t border-borderc bg-surface-1/60 py-24 lg:py-32">
          <HeroFieldCanvas variant="cta" className="opacity-70" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-surface-0/40 via-transparent to-surface-0/70"
          />

          <div className="relative z-10 mx-auto max-w-4xl px-4 text-center sm:px-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-indigo-500 dark:text-indigo-400">
              Visual DAGs · Bounded Agents · Human Gates
            </p>
            <h2 className="mt-4 text-3xl font-semibold tracking-[-0.035em] text-zinc-900 dark:text-zinc-50 sm:text-5xl">
              Ship AI workflows you can inspect and approve
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400 sm:text-[15px]">
              Start from a pre-built workflow template or compose your own graph with 13 node types,
              encrypted credentials, and per-hop execution tracing.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                to={token ? '/workflows' : '/register'}
                className="group inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-[13px] font-medium text-white shadow-lg shadow-indigo-500/20 transition hover:bg-indigo-500"
              >
                Start Building
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <a
                href="https://github.com/sahilgite1023/ai-automation-platform"
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-2 rounded-lg border border-borderc bg-surface-1/85 px-5 py-2.5 text-[13px] font-medium text-zinc-800 backdrop-blur-md transition hover:border-zinc-400 hover:bg-surface-2 dark:text-zinc-200 dark:hover:border-zinc-600"
              >
                <Github className="h-4 w-4" />
                View on GitHub
                <ArrowUpRight className="h-3.5 w-3.5 opacity-60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* Structured Developer Footer */}
      <footer className="border-t border-borderc bg-surface-0">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
            <div className="max-w-xs">
              <Link to="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white">
                  <AetherFlowMark className="h-4 w-4" />
                </span>
                <span className="text-sm">AetherFlow</span>
              </Link>
              <p className="mt-3 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                Agentic AI automation platform combining deterministic DAG orchestration with
                governed autonomous reasoning.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 sm:gap-12">
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">
                  Sections
                </p>
                <ul className="mt-3 space-y-2 text-xs text-zinc-600 dark:text-zinc-400">
                  <li>
                    <a href="#features" onClick={(e) => { e.preventDefault(); handleNavigateHash('#features'); }} className="hover:text-zinc-900 dark:hover:text-white">
                      Capabilities
                    </a>
                  </li>
                  <li>
                    <a href="#agents" onClick={(e) => { e.preventDefault(); handleNavigateHash('#agents'); }} className="hover:text-zinc-900 dark:hover:text-white">
                      Agent Loop
                    </a>
                  </li>
                  <li>
                    <a href="#nodes" onClick={(e) => { e.preventDefault(); handleNavigateHash('#nodes'); }} className="hover:text-zinc-900 dark:hover:text-white">
                      13 Node Types
                    </a>
                  </li>
                  <li>
                    <a href="#architecture" onClick={(e) => { e.preventDefault(); handleNavigateHash('#architecture'); }} className="hover:text-zinc-900 dark:hover:text-white">
                      Architecture
                    </a>
                  </li>
                </ul>
              </div>

              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">
                  Workspace
                </p>
                <ul className="mt-3 space-y-2 text-xs text-zinc-600 dark:text-zinc-400">
                  <li><Link to="/dashboard" className="hover:text-zinc-900 dark:hover:text-white">Dashboard</Link></li>
                  <li><Link to="/workflows" className="hover:text-zinc-900 dark:hover:text-white">Workflows</Link></li>
                  <li><Link to="/templates" className="hover:text-zinc-900 dark:hover:text-white">Templates</Link></li>
                  <li><Link to="/approvals" className="hover:text-zinc-900 dark:hover:text-white">Approvals</Link></li>
                </ul>
              </div>

              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">
                  Project
                </p>
                <ul className="mt-3 space-y-2 text-xs text-zinc-600 dark:text-zinc-400">
                  <li><Link to="/integrations" className="hover:text-zinc-900 dark:hover:text-white">Integrations</Link></li>
                  <li><Link to="/login" className="hover:text-zinc-900 dark:hover:text-white">Sign in</Link></li>
                  <li><Link to="/register" className="hover:text-zinc-900 dark:hover:text-white">Get Started</Link></li>
                  <li>
                    <a
                      href="https://github.com/sahilgite1023/ai-automation-platform"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-white"
                    >
                      GitHub
                      <ArrowUpRight className="h-3 w-3" />
                    </a>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-borderc pt-6 text-[11px] text-zinc-500 sm:flex-row sm:items-center">
            <span>AetherFlow · Agentic AI Automation Platform</span>
            <span className="font-mono">React · Express · MongoDB · Gemini · MCP · BullMQ</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
