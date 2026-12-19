import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Command,
  GitBranch,
  History,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plug,
  Settings,
  ShieldCheck,
  Sun,
  X
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { approvalsApi } from '../lib/api';
import { useAuthStore } from '../store/useAuthStore';
import { useThemeStore } from '../store/useThemeStore';
import CommandPalette from './CommandPalette';
import Tooltip from './Tooltip';
import { AetherFlowMark } from './ProviderIcons';

const NAV_GROUPS = [
  {
    title: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/workflows', label: 'Workflows', icon: GitBranch },
      { to: '/templates', label: 'Templates', icon: Layers }
    ]
  },
  {
    title: 'Orchestration',
    items: [
      { to: '/executions', label: 'Executions', icon: History },
      { to: '/approvals', label: 'Approvals', icon: ShieldCheck, badgeKey: 'pendingApprovals' }
    ]
  },
  {
    title: 'System',
    items: [
      { to: '/integrations', label: 'Integrations', icon: Plug },
      { to: '/settings', label: 'Settings', icon: Settings }
    ]
  }
];

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { user, logout } = useAuthStore();
  const { theme, toggleTheme, sidebarCollapsed, toggleSidebar } = useThemeStore();
  const navigate = useNavigate();

  const { data: pendingData } = useQuery({
    queryKey: ['approvals-pending-count'],
    queryFn: () => approvalsApi.list({ status: 'pending', limit: 1 }),
    refetchInterval: 15000
  });

  const pendingCount = pendingData?.pagination?.total || 0;

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-surface-0 text-zinc-900 dark:text-zinc-100">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/55 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Collapsible Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-borderc bg-surface-1 transition-all duration-200 lg:relative lg:z-30 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } ${sidebarCollapsed ? 'w-60 lg:w-[68px]' : 'w-60'}`}
      >
        <div
          className={`relative flex h-14 items-center border-b border-borderc ${
            sidebarCollapsed ? 'justify-between px-3.5 lg:justify-center lg:px-0' : 'justify-between px-3.5'
          }`}
        >
          <Link
            to="/dashboard"
            className={`flex items-center gap-2.5 font-semibold tracking-tight ${
              sidebarCollapsed ? 'lg:justify-center' : 'min-w-0 overflow-hidden'
            }`}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm shadow-indigo-500/20">
              <AetherFlowMark className="h-4 w-4" />
            </span>
            <span className={`truncate text-sm ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
              AetherFlow
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
            className="rounded p-1 text-zinc-400 hover:bg-surface-2 hover:text-zinc-900 dark:hover:text-zinc-100 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>

          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Collapse sidebar"
              className="hidden rounded-md p-1 text-zinc-400 transition hover:bg-surface-2 hover:text-zinc-900 dark:hover:text-zinc-100 lg:inline-flex"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Clean border-mounted expand button when collapsed on desktop */}
        {sidebarCollapsed && (
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Expand sidebar"
            className="absolute -right-3 top-4 z-40 hidden h-6 w-6 items-center justify-center rounded-full border border-borderc bg-surface-1 text-zinc-500 shadow-sm transition hover:border-indigo-500/50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 lg:inline-flex"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        )}

        <nav
          className={`flex-1 overflow-y-auto py-4 ${
            sidebarCollapsed ? 'space-y-3 px-2.5 lg:px-0' : 'space-y-5 px-2.5'
          }`}
        >
          {NAV_GROUPS.map((group, groupIdx) => (
            <div key={group.title}>
              {!sidebarCollapsed ? (
                <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
                  {group.title}
                </p>
              ) : (
                groupIdx > 0 && (
                  <div className="mx-auto mb-3 hidden w-7 border-t border-borderc lg:block" />
                )
              )}
              <div className={sidebarCollapsed ? 'space-y-1 lg:flex lg:flex-col lg:items-center' : 'space-y-0.5'}>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const linkEl = (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        `group relative flex items-center rounded-lg text-xs font-medium transition ${
                          isActive
                            ? 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 border border-indigo-500/25'
                            : 'border border-transparent text-zinc-500 dark:text-zinc-400 hover:bg-surface-2 hover:text-zinc-900 dark:hover:text-zinc-100'
                        } ${
                          sidebarCollapsed
                            ? 'justify-between px-2.5 py-2 lg:h-10 lg:w-10 lg:justify-center lg:px-0 lg:py-0'
                            : 'justify-between px-2.5 py-2'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && !sidebarCollapsed && (
                            <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r bg-indigo-500" />
                          )}
                          <span className="flex items-center gap-2.5">
                            <Icon className="h-[18px] w-[18px] shrink-0 lg:h-4 lg:w-4" />
                            <span className={sidebarCollapsed ? 'lg:hidden' : ''}>{item.label}</span>
                          </span>
                          {item.badgeKey === 'pendingApprovals' && pendingCount > 0 && (
                            <span
                              className={`rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-500 dark:text-amber-400 ${
                                sidebarCollapsed ? 'lg:absolute lg:-right-1 lg:-top-1 lg:px-1 lg:py-0 lg:text-[9px]' : ''
                              }`}
                            >
                              {pendingCount}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  );

                  return sidebarCollapsed ? (
                    <Tooltip
                      key={item.to}
                      content={item.label}
                      side="right"
                      className="flex w-full justify-center"
                    >
                      {linkEl}
                    </Tooltip>
                  ) : (
                    linkEl
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-borderc p-2.5">
          <div
            className={`flex items-center justify-between rounded-lg bg-surface-2/60 px-2.5 py-2 ${
              sidebarCollapsed ? 'lg:justify-center' : ''
            }`}
          >
            <div className={`min-w-0 ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
              <p className="truncate text-xs font-medium">{user?.name || 'Developer'}</p>
              <p className="truncate text-[10px] text-zinc-500">{user?.email}</p>
            </div>
            <Tooltip content="Sign out" side="right">
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                className="rounded-md p-1.5 text-zinc-400 hover:bg-surface-3 hover:text-rose-400"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-borderc bg-surface-1/85 px-4 backdrop-blur">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="rounded-lg border border-borderc p-1.5 text-zinc-400 hover:bg-surface-2 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="flex items-center gap-2 rounded-lg border border-borderc bg-surface-0 px-3 py-1.5 text-xs text-zinc-500 transition hover:border-zinc-500/80"
            >
              <Command className="h-3.5 w-3.5 text-indigo-400" />
              <span className="hidden sm:inline">Jump to workflow, command, or page...</span>
              <span className="sm:hidden">Search...</span>
              <kbd className="hidden sm:inline rounded border border-borderc bg-surface-1 px-1.5 py-0.5 font-mono text-[10px]">
                Ctrl+K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {pendingCount > 0 && (
              <Link
                to="/approvals"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-400 hover:bg-amber-500/15"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {pendingCount} Pending Approval{pendingCount > 1 ? 's' : ''}
              </Link>
            )}
            <Tooltip content={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} side="bottom">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
                className="rounded-lg border border-borderc p-2 text-zinc-400 hover:bg-surface-2 hover:text-zinc-100"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </Tooltip>
          </div>
        </header>

        <main className="flex-1 overflow-x-hidden">
          <Outlet />
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
