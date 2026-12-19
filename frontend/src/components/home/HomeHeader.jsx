import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useScroll, useSpring } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  ChevronDown,
  GitBranch,
  Github,
  Layers,
  Lock,
  Menu,
  Moon,
  Plug,
  ShieldCheck,
  Sun,
  Terminal,
  X
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useThemeStore } from '../../store/useThemeStore';
import { AetherFlowMark } from '../ProviderIcons';

const PLATFORM_MENU = [
  {
    href: '#features',
    icon: GitBranch,
    title: 'DAG Execution & Branching',
    desc: 'Topological sort, cycle detection, and 7 condition operators.'
  },
  {
    href: '#agents',
    icon: Bot,
    title: 'Autonomous Agent Runtime',
    desc: 'Gemini Interactions API with iteration caps and tool tracing.'
  },
  {
    href: '#features',
    icon: ShieldCheck,
    title: 'Human-in-the-Loop Gates',
    desc: 'Suspend execution, inspect JSON payloads, block self-approval.'
  },
  {
    href: '#features',
    icon: Lock,
    title: 'Zero-Trust Security',
    desc: 'AES-256-GCM vault, SSRF-guarded HTTP, pre-flight allowlists.'
  }
];

const SYSTEM_MENU = [
  {
    href: '#nodes',
    icon: Layers,
    title: '13 Workflow Node Types',
    desc: 'Triggers, AI agents, logic routers, MCP tools, and alerts.'
  },
  {
    href: '#architecture',
    icon: Terminal,
    title: 'Execution Architecture',
    desc: 'Express, BullMQ/Redis workers, MongoDB, and sync fallback.'
  },
  {
    href: '#integrations',
    icon: Plug,
    title: 'Native Integrations',
    desc: 'Google Gemini, MCP Client SDK, Telegram, and SSRF-safe HTTP.'
  }
];

export default function HomeHeader({ onNavigateHash }) {
  const token = useAuthStore((s) => s.token);
  const { theme, toggleTheme } = useThemeStore();
  const [scrolled, setScrolled] = useState(false);
  const [openMenu, setOpenMenu] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001
  });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleAnchorClick = (e, href) => {
    if (href.startsWith('#') && onNavigateHash) {
      e.preventDefault();
      onNavigateHash(href);
    }
    setOpenMenu(null);
    setMobileOpen(false);
  };

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'border-b border-borderc bg-surface-0/85 backdrop-blur-xl shadow-[0_1px_0_rgba(255,255,255,0.03)]'
          : 'border-b border-transparent bg-surface-0/40 backdrop-blur-md'
      }`}
    >
      {/* Crisp scroll progress hairline */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX }}
        className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] origin-left bg-indigo-500"
      />

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          to="/"
          onClick={(e) => {
            if (window.scrollY > 10 && onNavigateHash) {
              e.preventDefault();
              onNavigateHash('#top');
            }
          }}
          className="group flex items-center gap-2.5 font-semibold tracking-tight"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm shadow-indigo-500/25 transition-transform duration-200 group-hover:scale-105">
            <AetherFlowMark className="h-4 w-4" />
          </span>
          <span className="text-[15px] tracking-[-0.02em]">AetherFlow</span>
        </Link>

        {/* Center Nav with LangChain-inspired hover dropdown panels */}
        <nav
          className="relative hidden items-center gap-1 md:flex"
          onMouseLeave={() => setOpenMenu(null)}
        >
          {/* Platform Dropdown */}
          <div
            className="relative"
            onMouseEnter={() => setOpenMenu('platform')}
          >
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'platform' ? null : 'platform'))}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors ${
                openMenu === 'platform'
                  ? 'bg-surface-2 text-zinc-900 dark:text-white'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              Capabilities
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  openMenu === 'platform' ? 'rotate-180' : ''
                }`}
              />
            </button>

            <AnimatePresence>
              {openMenu === 'platform' && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute left-0 top-full w-[460px] pt-2.5"
                >
                  <div className="rounded-xl border border-borderc bg-surface-1/95 p-2 shadow-2xl shadow-black/25 backdrop-blur-xl">
                    <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                      {PLATFORM_MENU.map((item) => {
                        const Icon = item.icon;
                        return (
                          <a
                            key={item.title}
                            href={item.href}
                            onClick={(e) => handleAnchorClick(e, item.href)}
                            className="group/item flex items-start gap-3 rounded-lg p-2.5 transition-colors hover:bg-surface-2"
                          >
                            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-borderc bg-surface-0 text-indigo-500 transition-colors group-hover/item:border-indigo-500/40 dark:text-indigo-400">
                              <Icon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="flex items-center gap-1 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                                <span className="truncate">{item.title}</span>
                              </p>
                              <p className="mt-0.5 text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">
                                {item.desc}
                              </p>
                            </div>
                          </a>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* System Dropdown */}
          <div
            className="relative"
            onMouseEnter={() => setOpenMenu('system')}
          >
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'system' ? null : 'system'))}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors ${
                openMenu === 'system'
                  ? 'bg-surface-2 text-zinc-900 dark:text-white'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              Architecture
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  openMenu === 'system' ? 'rotate-180' : ''
                }`}
              />
            </button>

            <AnimatePresence>
              {openMenu === 'system' && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute left-0 top-full w-[320px] pt-2.5"
                >
                  <div className="rounded-xl border border-borderc bg-surface-1/95 p-2 shadow-2xl shadow-black/25 backdrop-blur-xl">
                    {SYSTEM_MENU.map((item) => {
                      const Icon = item.icon;
                      return (
                        <a
                          key={item.title}
                          href={item.href}
                          onClick={(e) => handleAnchorClick(e, item.href)}
                          className="group/item flex items-start gap-3 rounded-lg p-2.5 transition-colors hover:bg-surface-2"
                        >
                          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-borderc bg-surface-0 text-sky-500 transition-colors group-hover/item:border-sky-500/40 dark:text-sky-400">
                            <Icon className="h-4 w-4" />
                          </span>
                          <div>
                            <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                              {item.title}
                            </p>
                            <p className="mt-0.5 text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">
                              {item.desc}
                            </p>
                          </div>
                        </a>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <a
            href="#agents"
            onClick={(e) => handleAnchorClick(e, '#agents')}
            className="rounded-lg px-3 py-1.5 text-[13px] font-medium text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
          >
            Agent Loop
          </a>
          <a
            href="#integrations"
            onClick={(e) => handleAnchorClick(e, '#integrations')}
            className="rounded-lg px-3 py-1.5 text-[13px] font-medium text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
          >
            Integrations
          </a>
          <Link
            to={token ? '/templates' : '/login'}
            className="rounded-lg px-3 py-1.5 text-[13px] font-medium text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
          >
            Templates
          </Link>
        </nav>

        {/* Right actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-borderc bg-surface-1/70 text-zinc-600 transition hover:border-zinc-400 hover:text-zinc-900 dark:text-zinc-400 dark:hover:border-zinc-600 dark:hover:text-white"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          <a
            href="https://github.com/sahilgite1023/ai-automation-platform"
            target="_blank"
            rel="noopener noreferrer"
            className="group hidden items-center gap-1.5 rounded-lg border border-borderc bg-surface-1/70 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-400 hover:bg-surface-2 dark:text-zinc-300 dark:hover:border-zinc-600 sm:inline-flex"
          >
            <Github className="h-3.5 w-3.5" />
            <span>GitHub</span>
            <ArrowUpRight className="h-3 w-3 opacity-60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </a>

          {token ? (
            <Link
              to="/dashboard"
              className="group hidden items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-sm shadow-indigo-500/20 transition hover:bg-indigo-500 sm:inline-flex"
            >
              Open Console
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-600 transition hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white sm:inline-flex"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="group inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-sm shadow-indigo-500/20 transition hover:bg-indigo-500"
              >
                Get Started
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </>
          )}

          {/* Mobile menu button */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-borderc bg-surface-1/70 text-zinc-700 dark:text-zinc-300 md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-borderc bg-surface-0/95 backdrop-blur-xl md:hidden"
          >
            <div className="space-y-1 px-4 py-4">
              {[
                { label: 'Capabilities', href: '#features' },
                { label: 'Agent Loop', href: '#agents' },
                { label: '13 Node Types', href: '#nodes' },
                { label: 'Architecture', href: '#architecture' },
                { label: 'Integrations', href: '#integrations' }
              ].map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={(e) => handleAnchorClick(e, link.href)}
                  className="block rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-surface-2 dark:text-zinc-200"
                >
                  {link.label}
                </a>
              ))}
              <div className="mt-3 flex items-center gap-2 border-t border-borderc pt-3">
                <a
                  href="https://github.com/sahilgite1023/ai-automation-platform"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-borderc bg-surface-1 px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200"
                >
                  <Github className="h-3.5 w-3.5" />
                  GitHub
                </a>
                {!token && (
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex flex-1 items-center justify-center rounded-lg border border-borderc bg-surface-1 px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200"
                  >
                    Sign in
                  </Link>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
