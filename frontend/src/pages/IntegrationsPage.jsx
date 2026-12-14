import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  CheckCircle2,
  Clock,
  Loader2,
  Play,
  Plug,
  Plus,
  Settings,
  Trash2,
  Unplug,
  XCircle
} from 'lucide-react';
import { extractErrorMessage, mcpApi, systemApi } from '../lib/api';
import JsonViewer from '../components/JsonViewer';
import ConfirmDialog from '../components/ConfirmDialog';
import { GeminiMark, HttpMark, McpMark, SerperMark, TelegramMark } from '../components/ProviderIcons';
import { toast } from '../store/useToastStore';

function StatusBadge({ configured, testStatus }) {
  if (!configured) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-zinc-500/30 bg-zinc-500/10 px-2 py-0.5 text-[10px] font-medium text-zinc-400">
        <XCircle className="h-3 w-3" /> Not Configured
      </span>
    );
  }
  if (testStatus === 'verified') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400">
        <CheckCircle2 className="h-3 w-3" /> Verified
      </span>
    );
  }
  if (testStatus === 'failed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] font-medium text-rose-400">
        <XCircle className="h-3 w-3" /> Test Failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-400">
      <Clock className="h-3 w-3" /> Configured (Untested)
    </span>
  );
}

export default function IntegrationsPage() {
  const queryClient = useQueryClient();
  const [showAddMcp, setShowAddMcp] = useState(false);
  const [mcpName, setMcpName] = useState('');
  const [mcpUrl, setMcpUrl] = useState('');
  const [mcpDesc, setMcpDesc] = useState('');
  const [invokeTarget, setInvokeTarget] = useState(null);
  const [invokeArgs, setInvokeArgs] = useState('{"message": "Hello MCP"}');
  const [invokeResult, setInvokeResult] = useState(null);
  const [testingProvider, setTestingProvider] = useState(null);
  const [deleteMcpTarget, setDeleteMcpTarget] = useState(null);

  const { data: statusData } = useQuery({
    queryKey: ['integrations-status'],
    queryFn: systemApi.integrationsStatus
  });

  const { data: mcpData, isLoading: mcpLoading } = useQuery({
    queryKey: ['mcp-servers'],
    queryFn: mcpApi.listServers
  });

  const testMutation = useMutation({
    mutationFn: (provider) => {
      setTestingProvider(provider);
      return systemApi.testIntegration(provider);
    },
    onSuccess: (res) => {
      setTestingProvider(null);
      queryClient.invalidateQueries({ queryKey: ['integrations-status'] });
      if (res.testStatus === 'verified') {
        toast.success(res.testMessage || `${res.provider} verified.`);
      } else {
        toast.error(res.testMessage || `${res.provider} test failed.`);
      }
    },
    onError: (err) => {
      setTestingProvider(null);
      toast.error(extractErrorMessage(err));
    }
  });

  const connectMutation = useMutation({
    mutationFn: mcpApi.connect,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mcp-servers'] });
      toast.success('MCP server connected and tool schemas discovered.');
    },
    onError: (err) => toast.error(extractErrorMessage(err))
  });

  const disconnectMutation = useMutation({
    mutationFn: mcpApi.disconnect,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mcp-servers'] });
      toast.info('MCP server disconnected.');
    }
  });

  const addMutation = useMutation({
    mutationFn: mcpApi.addServer,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mcp-servers'] });
      setShowAddMcp(false);
      setMcpName('');
      setMcpUrl('');
      setMcpDesc('');
      toast.success('MCP server configured.');
    },
    onError: (err) => toast.error(extractErrorMessage(err))
  });

  const permMutation = useMutation({
    mutationFn: ({ id, allowedTools }) => mcpApi.updatePermissions(id, { allowedTools }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mcp-servers'] });
      toast.success('MCP tool permissions updated.');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: mcpApi.remove,
    onSuccess: () => {
      setDeleteMcpTarget(null);
      queryClient.invalidateQueries({ queryKey: ['mcp-servers'] });
      toast.success('MCP server removed.');
    },
    onError: (err) => toast.error(extractErrorMessage(err))
  });

  const invokeMutation = useMutation({
    mutationFn: ({ serverId, toolName, args }) => mcpApi.invoke(serverId, { toolName, arguments: args }),
    onSuccess: (res) => setInvokeResult(res.result),
    onError: (err) => setInvokeResult({ error: extractErrorMessage(err) })
  });

  const integrations = statusData?.integrations || {};
  const servers = mcpData?.servers || [];

  const toggleMcpTool = (server, toolName) => {
    const current = server.allowedTools || [];
    const next = current.includes(toolName)
      ? current.filter((t) => t !== toolName)
      : [...current, toolName];
    permMutation.mutate({ id: server._id, allowedTools: next });
  };

  const providerCards = [
    {
      key: 'gemini',
      name: 'Google Gemini',
      subtitle: 'Interactions API · Text, JSON Schema & Tool Calling',
      mark: GeminiMark,
      info: integrations.gemini,
      meta: `Model: ${integrations.gemini?.model || 'gemini-3.5-flash-lite'} · Source: ${integrations.gemini?.source || 'none'}`,
      configLink: '/settings'
    },
    {
      key: 'telegram',
      name: 'Telegram Bot API',
      subtitle: 'Encrypted Bot Credentials & Human-Gated Alerts',
      mark: TelegramMark,
      info: integrations.telegram,
      meta: `Credential source: ${integrations.telegram?.source || 'none'}`,
      configLink: '/settings'
    },
    {
      key: 'http',
      name: 'HTTP API Client',
      subtitle: 'SSRF-Guarded Outbound Requests (512 KB Limit)',
      mark: HttpMark,
      info: integrations.http,
      meta: 'Private IPs, metadata hosts & redirects blocked',
      configLink: null
    },
    {
      key: 'serper',
      name: 'Serper.dev Search',
      subtitle: 'LinkedIn, Naukri, Wellfound & Glassdoor Job Search',
      mark: SerperMark,
      info: integrations.serper,
      meta: `Credential source: ${integrations.serper?.source || 'none'}`,
      configLink: '/settings'
    }
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">Integrations & MCP Servers</h1>
        <p className="text-xs text-zinc-400">
          Distinguishes stored configuration from live-verified connectivity across AI, messaging, HTTP, and MCP tools.
        </p>
      </div>

      {/* Core Provider Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {providerCards.map((card) => {
          const Mark = card.mark;
          const info = card.info || {};
          const isTesting = testingProvider === card.key;
          return (
            <div
              key={card.key}
              className="flex flex-col justify-between rounded-xl border border-borderc bg-surface-1 p-4 transition hover:border-zinc-500/60"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-borderc bg-surface-0">
                      <Mark className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-xs font-semibold">{card.name}</h2>
                      <p className="text-[10px] text-zinc-500">{card.subtitle}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <StatusBadge configured={Boolean(info.configured)} testStatus={info.testStatus} />
                  {info.lastTestedAt && (
                    <span className="font-mono text-[10px] text-zinc-500">
                      Tested {new Date(info.lastTestedAt).toLocaleTimeString()}
                    </span>
                  )}
                </div>

                <p className="mt-2.5 font-mono text-[11px] text-zinc-400">{card.meta}</p>
                {info.testMessage && (
                  <p
                    className={`mt-1.5 text-[11px] ${
                      info.testStatus === 'verified' ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {info.testMessage}
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-borderc pt-3">
                <button
                  type="button"
                  disabled={isTesting}
                  onClick={() => testMutation.mutate(card.key)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface-0 px-2.5 py-1.5 text-[11px] font-medium hover:bg-surface-2 disabled:opacity-50"
                >
                  {isTesting ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Activity className="h-3 w-3 text-indigo-400" />
                  )}
                  Test Connection
                </button>

                {card.configLink && (
                  <Link
                    to={card.configLink}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-400 hover:underline"
                  >
                    <Settings className="h-3 w-3" />
                    Configure
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* MCP Servers */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-borderc bg-surface-1">
              <McpMark className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">Model Context Protocol (MCP) Servers</h2>
              <p className="text-xs text-zinc-400">
                Connect trusted servers, inspect tool schemas, and govern permitted tool allowlists.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAddMcp(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
          >
            <Plus className="h-3.5 w-3.5" />
            Add HTTP MCP Server
          </button>
        </div>

        {mcpLoading ? (
          <div className="h-40 animate-pulse rounded-xl border border-borderc bg-surface-1" />
        ) : (
          <div className="space-y-4">
            {servers.map((srv) => (
              <div key={srv._id} className="rounded-xl border border-borderc bg-surface-1 p-4 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <McpMark className="h-4 w-4" />
                      <h3 className="text-sm font-semibold">{srv.name}</h3>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                          srv.status === 'connected'
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                            : srv.status === 'error'
                            ? 'border-rose-500/30 bg-rose-500/10 text-rose-400'
                            : 'border-zinc-500/30 bg-zinc-500/10 text-zinc-400'
                        }`}
                      >
                        {srv.status}
                      </span>
                      <span className="rounded border border-borderc bg-surface-0 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                        {srv.transport}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-zinc-400">{srv.description || srv.endpointUrl}</p>
                    {srv.lastError && <p className="mt-1 text-[11px] text-rose-400">{srv.lastError}</p>}
                  </div>

                  <div className="flex items-center gap-2">
                    {srv.status === 'connected' ? (
                      <button
                        type="button"
                        onClick={() => disconnectMutation.mutate(srv._id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-borderc px-3 py-1.5 text-xs hover:bg-surface-2"
                      >
                        <Unplug className="h-3.5 w-3.5" /> Disconnect
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={connectMutation.isPending}
                        onClick={() => connectMutation.mutate(srv._id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                      >
                        {connectMutation.isPending ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Plug className="h-3.5 w-3.5" />
                        )}
                        Connect & Discover
                      </button>
                    )}

                    {srv.transport !== 'builtin_demo' && (
                      <button
                        type="button"
                        onClick={() => setDeleteMcpTarget(srv)}
                        aria-label="Delete MCP server"
                        className="rounded-lg border border-borderc p-1.5 text-zinc-400 hover:bg-rose-500/10 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {srv.discoveredTools?.length > 0 && (
                  <div className="space-y-2 border-t border-borderc pt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Discovered Tools ({srv.discoveredTools.length}) — Toggle Allowed Tools
                    </p>
                    <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                      {srv.discoveredTools.map((tool) => {
                        const allowed = (srv.allowedTools || []).includes(tool.name);
                        return (
                          <div
                            key={tool.name}
                            className="flex flex-col justify-between rounded-lg border border-borderc bg-surface-0 p-3 text-xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="font-mono font-semibold">{tool.name}</p>
                                <p className="mt-0.5 text-[11px] text-zinc-400">{tool.description}</p>
                              </div>
                              <input
                                type="checkbox"
                                checked={allowed}
                                aria-label={`Allow ${tool.name}`}
                                onChange={() => toggleMcpTool(srv, tool.name)}
                              />
                            </div>
                            <div className="mt-2 flex items-center justify-between pt-2 border-t border-borderc">
                              <span
                                className={`font-mono text-[10px] ${
                                  allowed ? 'text-emerald-400' : 'text-zinc-500'
                                }`}
                              >
                                {allowed ? 'Permitted' : 'Blocked'}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setInvokeTarget({ serverId: srv._id, toolName: tool.name });
                                  setInvokeResult(null);
                                }}
                                className="inline-flex items-center gap-1 rounded border border-borderc px-2 py-0.5 text-[11px] hover:bg-surface-2"
                              >
                                <Play className="h-3 w-3" /> Test Tool
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {srv.executionLogs?.length > 0 && (
                  <div className="border-t border-borderc pt-3">
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Recent MCP Execution Logs
                    </p>
                    <div className="max-h-28 overflow-y-auto space-y-1 font-mono text-[10px] text-zinc-400">
                      {srv.executionLogs.slice(-6).reverse().map((log, i) => (
                        <div key={i}>
                          [{new Date(log.timestamp).toLocaleTimeString()}] {log.toolName} →{' '}
                          <span className={log.status === 'success' ? 'text-emerald-400' : 'text-rose-400'}>
                            {log.status}
                          </span>{' '}
                          ({log.durationMs}ms){log.error ? ` — ${log.error}` : ''}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add HTTP MCP Modal */}
      {showAddMcp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setShowAddMcp(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              addMutation.mutate({
                name: mcpName,
                description: mcpDesc,
                transport: 'http_sse',
                endpointUrl: mcpUrl
              });
            }}
            className="w-full max-w-md rounded-2xl border border-borderc bg-surface-1 p-5 space-y-3 shadow-2xl"
          >
            <h2 className="text-sm font-semibold">Add Trusted HTTP MCP Server</h2>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Server Name</label>
              <input
                type="text"
                required
                value={mcpName}
                onChange={(e) => setMcpName(e.target.value)}
                placeholder="Internal Knowledge MCP"
                className="w-full rounded-lg border border-borderc bg-surface-0 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Endpoint URL (HTTPS/HTTP)</label>
              <input
                type="url"
                required
                value={mcpUrl}
                onChange={(e) => setMcpUrl(e.target.value)}
                placeholder="https://mcp.example.com/mcp"
                className="w-full rounded-lg border border-borderc bg-surface-0 px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Description</label>
              <input
                type="text"
                value={mcpDesc}
                onChange={(e) => setMcpDesc(e.target.value)}
                className="w-full rounded-lg border border-borderc bg-surface-0 px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddMcp(false)} className="rounded-lg border border-borderc px-3 py-1.5 text-xs">
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white">
                Add Server
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Test Invoke Modal */}
      {invokeTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setInvokeTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-borderc bg-surface-1 p-5 space-y-3 shadow-2xl"
          >
            <h2 className="text-sm font-semibold font-mono">Invoke MCP Tool: {invokeTarget.toolName}</h2>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Arguments JSON</label>
              <textarea
                rows={4}
                value={invokeArgs}
                onChange={(e) => setInvokeArgs(e.target.value)}
                className="w-full rounded-lg border border-borderc bg-surface-0 p-2.5 font-mono text-xs"
              />
            </div>
            {invokeResult && <JsonViewer data={invokeResult} maxHeight="max-h-40" />}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setInvokeTarget(null)} className="rounded-lg border border-borderc px-3 py-1.5 text-xs">
                Close
              </button>
              <button
                type="button"
                disabled={invokeMutation.isPending}
                onClick={() => {
                  try {
                    const parsed = JSON.parse(invokeArgs || '{}');
                    invokeMutation.mutate({ ...invokeTarget, args: parsed });
                  } catch {
                    setInvokeResult({ error: 'Invalid JSON arguments' });
                  }
                }}
                className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white"
              >
                Run Tool
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteMcpTarget)}
        title="Delete MCP Server?"
        description={`Disconnect and remove "${deleteMcpTarget?.name}" from your account?`}
        confirmLabel="Remove Server"
        loading={deleteMutation.isPending}
        onCancel={() => setDeleteMcpTarget(null)}
        onConfirm={() => deleteMutation.mutate(deleteMcpTarget._id)}
      />
    </div>
  );
}
