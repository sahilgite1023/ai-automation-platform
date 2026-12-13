import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  GitBranch,
  History,
  LayoutDashboard,
  Layers,
  Plug,
  Search,
  Settings,
  ShieldCheck
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { workflowsApi } from '../lib/api';

const STATIC_COMMANDS = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, group: 'Navigation' },
  { label: 'Workflows', path: '/workflows', icon: GitBranch, group: 'Navigation' },
  { label: 'Templates', path: '/templates', icon: Layers, group: 'Navigation' },
  { label: 'Executions History', path: '/executions', icon: History, group: 'Navigation' },
  { label: 'Approval Center', path: '/approvals', icon: ShieldCheck, group: 'Navigation' },
  { label: 'Integrations & MCP', path: '/integrations', icon: Plug, group: 'Navigation' },
  { label: 'Settings & Credentials', path: '/settings', icon: Settings, group: 'Navigation' }
];

export default function CommandPalette({ open, onClose }) {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const { data } = useQuery({
    queryKey: ['workflows-palette'],
    queryFn: () => workflowsApi.list({ limit: 20 }),
    enabled: open
  });

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const navMatches = STATIC_COMMANDS.filter((c) => c.label.toLowerCase().includes(q));
  const wfMatches = (data?.workflows || [])
    .filter((w) => w.name.toLowerCase().includes(q))
    .slice(0, 6);

  const go = (path) => {
    navigate(path);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-4 pt-20 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border border-borderc bg-surface-1 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-borderc px-3.5 py-2.5">
          <Search className="h-4 w-4 text-zinc-500" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to page or workflow..."
            className="w-full bg-transparent text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
          <kbd className="rounded border border-borderc px-1.5 py-0.5 font-mono text-[10px] text-zinc-500">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {navMatches.length > 0 && (
            <div className="mb-2">
              <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Pages
              </p>
              {navMatches.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => go(item.path)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-zinc-700 dark:text-zinc-200 hover:bg-surface-2"
                  >
                    <Icon className="h-4 w-4 text-zinc-400" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {wfMatches.length > 0 && (
            <div>
              <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Workflows
              </p>
              {wfMatches.map((wf) => (
                <button
                  key={wf._id}
                  type="button"
                  onClick={() => go(`/workflows/${wf._id}/builder`)}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs text-zinc-700 dark:text-zinc-200 hover:bg-surface-2"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Activity className="h-3.5 w-3.5 text-indigo-400" />
                    <span className="truncate">{wf.name}</span>
                  </span>
                  <span className="text-[10px] text-zinc-500">Open builder</span>
                </button>
              ))}
            </div>
          )}

          {navMatches.length === 0 && wfMatches.length === 0 && (
            <p className="py-8 text-center text-xs text-zinc-500">No matching commands found.</p>
          )}
        </div>
      </div>
    </div>
  );
}
