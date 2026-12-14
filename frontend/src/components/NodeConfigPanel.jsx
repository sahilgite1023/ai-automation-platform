import React from 'react';
import { Trash2, ShieldAlert, Lock, Check } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { mcpApi, systemApi } from '../lib/api';
import { getNodeDefinition } from '../data/nodeDefinitions';
import NodeIcon from './NodeIcon';

const inputCls =
  'w-full rounded-lg border border-borderc bg-surface-0 px-2.5 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 focus:border-indigo-500 focus:outline-none';
const labelCls = 'block text-[11px] font-medium text-zinc-400 mb-1';

export default function NodeConfigPanel({ node, onChange, onDelete }) {
  const { data: toolsData } = useQuery({
    queryKey: ['tools-catalog'],
    queryFn: systemApi.tools
  });

  const { data: mcpData } = useQuery({
    queryKey: ['mcp-servers'],
    queryFn: mcpApi.listServers,
    enabled: node?.type === 'mcpTool'
  });

  if (!node) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center text-xs text-zinc-500">
        <p className="font-medium text-zinc-400">No node selected</p>
        <p className="mt-1">Click any node on the canvas to configure its inputs, permissions, and retry policy.</p>
      </div>
    );
  }

  const def = getNodeDefinition(node.type);
  const data = node.data || {};
  const tools = toolsData?.tools || [];
  const mcpServers = mcpData?.servers || [];
  const selectedServer = mcpServers.find((s) => s._id === data.serverId);

  const updateField = (key, value) => {
    onChange(node.id, { ...data, [key]: value });
  };

  const toggleAllowedTool = (toolName) => {
    const current = Array.isArray(data.allowedTools) ? data.allowedTools : [];
    const next = current.includes(toolName)
      ? current.filter((t) => t !== toolName)
      : [...current, toolName];
    updateField('allowedTools', next);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-borderc px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-borderc bg-surface-2 text-indigo-400">
            <NodeIcon type={node.type} className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">{def.label}</h3>
            <p className="font-mono text-[10px] text-zinc-500">{node.id}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onDelete(node.id)}
          className="rounded-md p-1.5 text-zinc-400 hover:bg-rose-500/10 hover:text-rose-400"
          title="Delete node"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <div>
          <label className={labelCls}>Node Name</label>
          <input
            type="text"
            value={data.label ?? ''}
            onChange={(e) => updateField('label', e.target.value)}
            placeholder={def.label}
            className={inputCls}
          />
        </div>

        {node.type === 'manualTrigger' && (
          <div>
            <label className={labelCls}>Default Run Prompt (Optional)</label>
            <textarea
              rows={3}
              value={data.prompt ?? ''}
              onChange={(e) => updateField('prompt', e.target.value)}
              placeholder="e.g. Find React & Node.js developer jobs for 0-2 years experience in Remote or India"
              className={inputCls}
            />
            <p className="mt-1 text-[10px] text-zinc-500">
              Passed as userPrompt into downstream agents when triggered manually.
            </p>
          </div>
        )}

        {node.type === 'scheduleTrigger' && (
          <>
            <div>
              <label className={labelCls}>Cron Expression</label>
              <input
                type="text"
                value={data.cronExpression ?? '0 9 * * *'}
                onChange={(e) => updateField('cronExpression', e.target.value)}
                placeholder="0 9 * * *"
                className={`${inputCls} font-mono`}
              />
              <p className="mt-1 text-[10px] text-zinc-500">Format: min hour day month weekday</p>
            </div>
            <div>
              <label className={labelCls}>Timezone (IANA)</label>
              <input
                type="text"
                value={data.timezone ?? 'UTC'}
                onChange={(e) => updateField('timezone', e.target.value)}
                placeholder="UTC or America/New_York"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Scheduled Task / Job Prompt (Optional)</label>
              <textarea
                rows={3}
                value={data.prompt ?? ''}
                onChange={(e) => updateField('prompt', e.target.value)}
                placeholder="Describe target role, skills, experience level, location, and portals..."
                className={inputCls}
              />
              <p className="mt-1 text-[10px] text-zinc-500">
                Passed as userPrompt into downstream AI agents on every scheduled or manual run.
              </p>
            </div>
          </>
        )}

        {node.type === 'httpRequest' && (
          <>
            <div>
              <label className={labelCls}>Method</label>
              <select
                value={data.method ?? 'GET'}
                onChange={(e) => updateField('method', e.target.value)}
                className={inputCls}
              >
                {['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD'].map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>URL (SSRF-Protected)</label>
              <input
                type="url"
                value={data.url ?? ''}
                onChange={(e) => updateField('url', e.target.value)}
                placeholder="https://jsonplaceholder.typicode.com/posts"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Timeout (ms)</label>
              <input
                type="number"
                min={1000}
                max={15000}
                value={data.timeoutMs ?? 10000}
                onChange={(e) => updateField('timeoutMs', Number(e.target.value))}
                className={inputCls}
              />
            </div>
          </>
        )}

        {node.type === 'aiAgent' && (
          <>
            <div>
              <label className={labelCls}>Prompt</label>
              <textarea
                rows={4}
                value={data.prompt ?? ''}
                onChange={(e) => updateField('prompt', e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Output Format</label>
              <select
                value={data.outputFormat ?? 'text'}
                onChange={(e) => updateField('outputFormat', e.target.value)}
                className={inputCls}
              >
                <option value="text">Text</option>
                <option value="json">Structured JSON</option>
              </select>
            </div>
          </>
        )}

        {node.type === 'autonomousAgent' && (
          <>
            <div>
              <label className={labelCls}>Agent Instructions</label>
              <textarea
                rows={4}
                value={data.prompt ?? ''}
                onChange={(e) => updateField('prompt', e.target.value)}
                placeholder="Describe the agent's objective..."
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>Allowed Tools ({(data.allowedTools || []).length} selected)</label>
              <div className="space-y-1.5 max-h-56 overflow-y-auto rounded-lg border border-borderc bg-surface-0 p-2">
                {tools.map((tool) => {
                  const isSelected = (data.allowedTools || []).includes(tool.name);
                  const isDisabled = tool.restricted && !(tool.requiresApproval && data.requireHumanApproval);
                  return (
                    <button
                      key={tool.name}
                      type="button"
                      disabled={isDisabled}
                      onClick={() => toggleAllowedTool(tool.name)}
                      className={`flex w-full items-start justify-between gap-2 rounded-md border px-2 py-1.5 text-left text-[11px] transition ${
                        isSelected
                          ? 'border-indigo-500/40 bg-indigo-500/10 text-zinc-100'
                          : isDisabled
                          ? 'border-transparent opacity-45 cursor-not-allowed text-zinc-500'
                          : 'border-transparent hover:bg-surface-2 text-zinc-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-mono font-medium">
                          <span>{tool.name}</span>
                          {tool.restricted && <Lock className="h-3 w-3 text-amber-400" />}
                        </div>
                        <p className="truncate text-[10px] text-zinc-500">{tool.description}</p>
                      </div>
                      {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-indigo-400 mt-0.5" />}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1 text-[10px] text-zinc-500">
                Restricted tools require enabling Human Approval below.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls}>Max Iterations (1-10)</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={data.maxIterations ?? 5}
                  onChange={(e) => updateField('maxIterations', Number(e.target.value))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Max Tool Calls (1-25)</label>
                <input
                  type="number"
                  min={1}
                  max={25}
                  value={data.maxToolCalls ?? 10}
                  onChange={(e) => updateField('maxToolCalls', Number(e.target.value))}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="space-y-2 rounded-lg border border-borderc bg-surface-0 p-2.5 text-xs">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-zinc-300">Pass previous node output</span>
                <input
                  type="checkbox"
                  checked={data.includePreviousContext ?? true}
                  onChange={(e) => updateField('includePreviousContext', e.target.checked)}
                />
              </label>
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-zinc-300">Persistent memory</span>
                <input
                  type="checkbox"
                  checked={Boolean(data.memoryEnabled)}
                  onChange={(e) => updateField('memoryEnabled', e.target.checked)}
                />
              </label>
              {data.memoryEnabled && (
                <input
                  type="text"
                  value={data.memoryKey ?? ''}
                  onChange={(e) => updateField('memoryKey', e.target.value)}
                  placeholder="Memory key (e.g. research-session)"
                  className={inputCls}
                />
              )}
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="flex items-center gap-1 text-amber-400">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Require human approval
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(data.requireHumanApproval)}
                  onChange={(e) => updateField('requireHumanApproval', e.target.checked)}
                />
              </label>
            </div>
          </>
        )}

        {node.type === 'condition' && (
          <>
            <div>
              <label className={labelCls}>Field Path</label>
              <input
                type="text"
                value={data.field ?? ''}
                onChange={(e) => updateField('field', e.target.value)}
                placeholder="data.shouldNotify"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Operator</label>
              <select
                value={data.operator ?? 'boolean'}
                onChange={(e) => updateField('operator', e.target.value)}
                className={inputCls}
              >
                <option value="boolean">Boolean equals</option>
                <option value="equals">Equals</option>
                <option value="not_equals">Not equals</option>
                <option value="gt">Greater than</option>
                <option value="lt">Less than</option>
                <option value="contains">Contains</option>
                <option value="exists">Exists</option>
              </select>
            </div>
            {data.operator !== 'exists' && (
              <div>
                <label className={labelCls}>Expected Value</label>
                {data.operator === 'boolean' ? (
                  <select
                    value={String(data.expectedValue ?? true)}
                    onChange={(e) => updateField('expectedValue', e.target.value === 'true')}
                    className={inputCls}
                  >
                    <option value="true">true</option>
                    <option value="false">false</option>
                  </select>
                ) : (
                  <input
                    type="text"
                    value={String(data.expectedValue ?? '')}
                    onChange={(e) => {
                      const raw = e.target.value;
                      const num = Number(raw);
                      updateField('expectedValue', raw !== '' && !Number.isNaN(num) ? num : raw);
                    }}
                    className={inputCls}
                  />
                )}
              </div>
            )}
          </>
        )}

        {node.type === 'dataTransform' && (
          <>
            <div>
              <label className={labelCls}>Mode</label>
              <select
                value={data.mode ?? 'extract'}
                onChange={(e) => updateField('mode', e.target.value)}
                className={inputCls}
              >
                <option value="extract">Extract Path</option>
                <option value="pick">Pick Fields</option>
                <option value="omit">Omit Fields</option>
                <option value="template">Text Template</option>
              </select>
            </div>
            {data.mode === 'template' ? (
              <div>
                <label className={labelCls}>Template (use {'{{field.path}}'})</label>
                <textarea
                  rows={4}
                  value={data.template ?? ''}
                  onChange={(e) => updateField('template', e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>
            ) : (
              <div>
                <label className={labelCls}>Extract Path</label>
                <input
                  type="text"
                  value={data.extractPath ?? ''}
                  onChange={(e) => updateField('extractPath', e.target.value)}
                  placeholder="data"
                  className={`${inputCls} font-mono`}
                />
              </div>
            )}
          </>
        )}

        {node.type === 'filter' && (
          <>
            <div>
              <label className={labelCls}>Array Path (optional)</label>
              <input
                type="text"
                value={data.arrayPath ?? ''}
                onChange={(e) => updateField('arrayPath', e.target.value)}
                placeholder="data"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Item Field</label>
              <input
                type="text"
                value={data.field ?? ''}
                onChange={(e) => updateField('field', e.target.value)}
                placeholder="userId"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls}>Operator</label>
                <select
                  value={data.operator ?? 'equals'}
                  onChange={(e) => updateField('operator', e.target.value)}
                  className={inputCls}
                >
                  <option value="equals">Equals</option>
                  <option value="not_equals">Not equals</option>
                  <option value="gt">Greater than</option>
                  <option value="lt">Less than</option>
                  <option value="contains">Contains</option>
                  <option value="exists">Exists</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Value</label>
                <input
                  type="text"
                  value={String(data.value ?? '')}
                  onChange={(e) => {
                    const raw = e.target.value;
                    const num = Number(raw);
                    updateField('value', raw !== '' && !Number.isNaN(num) ? num : raw);
                  }}
                  className={inputCls}
                />
              </div>
            </div>
          </>
        )}

        {node.type === 'delay' && (
          <div>
            <label className={labelCls}>Delay Duration (0 - 60000 ms)</label>
            <input
              type="number"
              min={0}
              max={60000}
              value={data.delayMs ?? 1000}
              onChange={(e) => updateField('delayMs', Number(e.target.value))}
              className={inputCls}
            />
          </div>
        )}

        {node.type === 'humanApproval' && (
          <>
            <div>
              <label className={labelCls}>Approval Title</label>
              <input
                type="text"
                value={data.title ?? ''}
                onChange={(e) => updateField('title', e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Review Instructions</label>
              <textarea
                rows={3}
                value={data.description ?? ''}
                onChange={(e) => updateField('description', e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Expiration (Minutes)</label>
              <input
                type="number"
                min={1}
                max={10080}
                value={data.expiresInMinutes ?? 60}
                onChange={(e) => updateField('expiresInMinutes', Number(e.target.value))}
                className={inputCls}
              />
            </div>
          </>
        )}

        {node.type === 'mcpTool' && (
          <>
            <div>
              <label className={labelCls}>MCP Server</label>
              <select
                value={data.serverId ?? ''}
                onChange={(e) => updateField('serverId', e.target.value)}
                className={inputCls}
              >
                <option value="">Select MCP server...</option>
                {mcpServers.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} ({s.status})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Tool Name</label>
              {selectedServer?.discoveredTools?.length > 0 ? (
                <select
                  value={data.toolName ?? ''}
                  onChange={(e) => updateField('toolName', e.target.value)}
                  className={inputCls}
                >
                  {selectedServer.discoveredTools.map((t) => (
                    <option key={t.name} value={t.name}>{t.name}</option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={data.toolName ?? ''}
                  onChange={(e) => updateField('toolName', e.target.value)}
                  placeholder="echo_message"
                  className={`${inputCls} font-mono`}
                />
              )}
            </div>
            <div>
              <label className={labelCls}>Arguments (JSON)</label>
              <textarea
                rows={4}
                value={
                  typeof data.arguments === 'string'
                    ? data.arguments
                    : JSON.stringify(data.arguments ?? {}, null, 2)
                }
                onChange={(e) => {
                  try {
                    updateField('arguments', JSON.parse(e.target.value));
                  } catch {
                    updateField('arguments', e.target.value);
                  }
                }}
                className={`${inputCls} font-mono`}
              />
            </div>
          </>
        )}

        {node.type === 'telegram' && (
          <>
            <div>
              <label className={labelCls}>Message (optional, supports {'{{field}}'})</label>
              <textarea
                rows={4}
                value={data.message ?? ''}
                onChange={(e) => updateField('message', e.target.value)}
                placeholder="Leave blank to forward upstream text, digest, or analysis..."
                className={inputCls}
              />
            </div>
            <label className="flex items-center justify-between gap-2 rounded-lg border border-borderc bg-surface-0 px-3 py-2 text-xs cursor-pointer">
              <span className="text-zinc-300">Auto-fit to Telegram 4096-char limit</span>
              <input
                type="checkbox"
                checked={data.fitToTelegramLimit ?? true}
                onChange={(e) => updateField('fitToTelegramLimit', e.target.checked)}
              />
            </label>
          </>
        )}

        {!def.isTrigger && (
          <div className="border-t border-borderc pt-3">
            <label className={labelCls}>Retry Policy (Transient Errors)</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                max={3}
                value={data.retryCount ?? 0}
                onChange={(e) => updateField('retryCount', Number(e.target.value))}
                placeholder="Retries (0-3)"
                className={inputCls}
              />
              <input
                type="number"
                min={0}
                max={5000}
                value={data.retryDelayMs ?? 500}
                onChange={(e) => updateField('retryDelayMs', Number(e.target.value))}
                placeholder="Delay ms"
                className={inputCls}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
