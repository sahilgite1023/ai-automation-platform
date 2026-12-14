import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  GitBranch,
  Layers,
  Plug,
  Plus,
  ShieldAlert,
  Sparkles,
  XCircle
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis
} from 'recharts';
import { executionsApi, systemApi } from '../lib/api';
import { MetricGridSkeleton, Skeleton } from '../components/Skeleton';
import EmptyState from '../components/EmptyState';
import { GeminiMark, HttpMark, SerperMark, TelegramMark } from '../components/ProviderIcons';

function IntegrationPill({ label, statusObj, icon: Mark }) {
  const configured = Boolean(statusObj?.configured);
  const testStatus = statusObj?.testStatus || 'untested';

  let badgeText = 'Not Configured';
  let badgeCls = 'border-zinc-500/30 bg-zinc-500/10 text-zinc-400';

  if (configured && testStatus === 'verified') {
    badgeText = 'Verified';
    badgeCls = 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400';
  } else if (configured && testStatus === 'failed') {
    badgeText = 'Test Failed';
    badgeCls = 'border-rose-500/30 bg-rose-500/10 text-rose-400';
  } else if (configured) {
    badgeText = 'Configured (Untested)';
    badgeCls = 'border-amber-500/30 bg-amber-500/10 text-amber-400';
  }

  return (
    <div className="flex items-center justify-between rounded-lg border border-borderc bg-surface-0 px-3 py-2 text-xs">
      <span className="flex items-center gap-2 font-medium">
        <Mark className="h-4 w-4" />
        {label}
      </span>
      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${badgeCls}`}>
        {badgeText}
      </span>
    </div>
  );
}

export default function DashboardPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: executionsApi.stats,
    refetchInterval: 20000
  });

  const { data: healthData } = useQuery({
    queryKey: ['system-health'],
    queryFn: systemApi.health,
    refetchInterval: 30000
  });

  const { data: intData } = useQuery({
    queryKey: ['integrations-status'],
    queryFn: systemApi.integrationsStatus
  });

  const stats = data?.stats || {};
  const recent = data?.recentExecutions || [];
  const daily = data?.dailyStats || [];
  const integrations = intData?.integrations || {};

  const primaryCards = [
    {
      label: 'Total Workflows',
      value: stats.totalWorkflows ?? 0,
      sub: `${stats.activeWorkflows ?? 0} active`,
      icon: GitBranch,
      accent: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20'
    },
    {
      label: 'Total Executions',
      value: stats.totalExecutions ?? 0,
      sub: `${stats.successfulExecutions ?? 0} succeeded · ${stats.failedExecutions ?? 0} failed`,
      icon: Layers,
      accent: 'text-sky-400 bg-sky-500/10 border-sky-500/20'
    },
    {
      label: 'Success Rate',
      value: `${stats.successRate ?? 0}%`,
      sub: 'Across completed runs',
      icon: CheckCircle2,
      accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
    },
    {
      label: 'Pending Approvals',
      value: stats.pendingApprovals ?? 0,
      sub: stats.pendingApprovals > 0 ? 'Requires owner review' : 'Queue clear',
      icon: ShieldAlert,
      accent: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
      link: '/approvals'
    }
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      {/* Header + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Operations Dashboard</h1>
          <p className="text-xs text-zinc-400">
            Real-time workflow telemetry, integration health, and human-in-the-loop queue.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/templates"
            className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface-1 px-3 py-1.5 text-xs font-medium hover:bg-surface-2"
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
            Templates
          </Link>
          <Link
            to="/integrations"
            className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface-1 px-3 py-1.5 text-xs font-medium hover:bg-surface-2"
          >
            <Plug className="h-3.5 w-3.5 text-zinc-400" />
            Integrations
          </Link>
          <Link
            to="/workflows"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
          >
            <Plus className="h-3.5 w-3.5" />
            New Workflow
          </Link>
        </div>
      </div>

      {isError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400">
          Unable to load dashboard metrics. Please verify backend connectivity.
        </div>
      )}

      {/* Bento Metric Row */}
      {isLoading ? (
        <MetricGridSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {primaryCards.map((c) => {
            const Icon = c.icon;
            const inner = (
              <div className="flex h-full flex-col justify-between rounded-xl border border-borderc bg-surface-1 p-4 transition hover:border-zinc-500/60">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-400">{c.label}</span>
                  <span className={`flex h-7 w-7 items-center justify-center rounded-lg border ${c.accent}`}>
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                </div>
                <div className="mt-3 flex items-baseline justify-between">
                  <p className="text-2xl font-semibold tracking-tight">{c.value}</p>
                  {c.link && <ArrowUpRight className="h-4 w-4 text-zinc-500" />}
                </div>
                <p className="mt-1 text-[11px] text-zinc-500">{c.sub}</p>
              </div>
            );
            return c.link ? (
              <Link key={c.label} to={c.link}>{inner}</Link>
            ) : (
              <div key={c.label}>{inner}</div>
            );
          })}
        </div>
      )}

      {/* Bento Middle Grid: Chart + Integration Health */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-borderc bg-surface-1 p-4 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">7-Day Execution Telemetry</h2>
              <p className="text-[11px] text-zinc-500">Successful vs. failed runs per day</p>
            </div>
            {healthData ? (
              <span className="rounded-full border border-borderc bg-surface-0 px-2.5 py-0.5 font-mono text-[10px] text-zinc-400">
                {healthData.queue?.mode === 'bullmq_redis' ? 'BullMQ + Redis' : 'Sync Dev Mode'} ·{' '}
                {healthData.activeSchedules ?? 0} cron active
              </span>
            ) : (
              <Skeleton className="h-5 w-32" />
            )}
          </div>

          {daily.length === 0 ? (
            <EmptyState
              variant="execution"
              title="No executions in the last 7 days"
              description="Run any workflow or launch a template to view live execution throughput and success metrics."
              primaryAction={
                <Link
                  to="/workflows"
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                >
                  Open Workflows
                </Link>
              }
            />
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={daily}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(113,113,122,0.18)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#71717a' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#71717a' }} />
                  <ChartTooltip
                    contentStyle={{
                      backgroundColor: '#141418',
                      borderColor: '#262630',
                      fontSize: '12px',
                      borderRadius: '8px'
                    }}
                  />
                  <Bar dataKey="success" name="Succeeded" fill="#34d399" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="failed" name="Failed" fill="#fb7185" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Integration Status & Breakdown */}
        <div className="flex flex-col justify-between rounded-xl border border-borderc bg-surface-1 p-4 space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Integration Health</h2>
              <Link to="/integrations" className="text-[11px] text-indigo-400 hover:underline">
                Test & configure
              </Link>
            </div>

            <div className="space-y-2">
              <IntegrationPill label="Google Gemini" statusObj={integrations.gemini} icon={GeminiMark} />
              <IntegrationPill label="Telegram Bot" statusObj={integrations.telegram} icon={TelegramMark} />
              <IntegrationPill label="Serper.dev Search" statusObj={integrations.serper} icon={SerperMark} />
              <IntegrationPill label="HTTP SSRF Client" statusObj={integrations.http} icon={HttpMark} />
            </div>
          </div>

          <div className="border-t border-borderc pt-3">
            <p className="mb-2 text-[11px] font-medium text-zinc-400">Run Outcome Summary</p>
            <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs">
              <div className="rounded-lg border border-borderc bg-surface-0 p-2">
                <Activity className="mx-auto h-3.5 w-3.5 text-emerald-400" />
                <p className="mt-1 font-semibold">{stats.successfulExecutions ?? 0}</p>
                <p className="text-[10px] text-zinc-500">Passed</p>
              </div>
              <div className="rounded-lg border border-borderc bg-surface-0 p-2">
                <XCircle className="mx-auto h-3.5 w-3.5 text-rose-400" />
                <p className="mt-1 font-semibold">{stats.failedExecutions ?? 0}</p>
                <p className="text-[10px] text-zinc-500">Failed</p>
              </div>
              <div className="rounded-lg border border-borderc bg-surface-0 p-2">
                <ShieldAlert className="mx-auto h-3.5 w-3.5 text-amber-400" />
                <p className="mt-1 font-semibold">{stats.waitingApprovalExecutions ?? 0}</p>
                <p className="text-[10px] text-zinc-500">Paused</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="rounded-xl border border-borderc bg-surface-1 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Recent Workflow Activity</h2>
          <Link to="/executions" className="text-[11px] text-indigo-400 hover:underline">
            View full history
          </Link>
        </div>

        {recent.length === 0 ? (
          <p className="py-6 text-center text-xs text-zinc-500">
            No workflow runs recorded yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {recent.map((exec) => (
              <Link
                key={exec._id}
                to={`/executions/${exec._id}`}
                className="flex items-center justify-between rounded-lg border border-borderc bg-surface-0 px-3.5 py-2.5 text-xs transition hover:border-zinc-500/60"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{exec.workflow?.name || 'Workflow'}</p>
                  <p className="mt-0.5 font-mono text-[10px] text-zinc-500">
                    {new Date(exec.createdAt).toLocaleString()} · {exec.duration ?? 0}ms
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                    exec.status === 'success'
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                      : exec.status === 'failed'
                      ? 'border-rose-500/30 bg-rose-500/10 text-rose-400'
                      : exec.status === 'waiting_approval'
                      ? 'border-amber-500/30 bg-amber-500/10 text-amber-400'
                      : 'border-zinc-500/30 bg-zinc-500/10 text-zinc-400'
                  }`}
                >
                  {exec.status}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
