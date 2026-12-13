import React, { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import { AlertTriangle, CheckCircle2, Clock, Loader2, PauseCircle, XCircle } from 'lucide-react';
import NodeIcon from './NodeIcon';
import { getNodeDefinition, getNodePreview, NODE_CATEGORIES } from '../data/nodeDefinitions';

const STATUS_BADGE = {
  running: { icon: Loader2, cls: 'text-indigo-400 bg-indigo-500/15 border-indigo-500/30', ring: 'ring-2 ring-indigo-500/30 border-indigo-500', spin: true, label: 'Running' },
  success: { icon: CheckCircle2, cls: 'text-emerald-400 bg-emerald-500/12 border-emerald-500/30', ring: 'border-emerald-500/50', label: 'Success' },
  failed: { icon: XCircle, cls: 'text-rose-400 bg-rose-500/12 border-rose-500/30', ring: 'ring-2 ring-rose-500/25 border-rose-500', label: 'Failed' },
  skipped: { icon: Clock, cls: 'text-zinc-400 bg-zinc-500/10 border-zinc-500/30', ring: 'opacity-65', label: 'Skipped' },
  waiting_approval: { icon: PauseCircle, cls: 'text-amber-400 bg-amber-500/15 border-amber-500/30', ring: 'ring-2 ring-amber-500/25 border-amber-500', label: 'Approval' }
};

const TOP_ACCENT = {
  triggers: 'bg-emerald-500/70',
  ai: 'bg-indigo-500/80',
  logic: 'bg-amber-500/70',
  integrations: 'bg-sky-500/70',
  safety: 'bg-rose-500/70'
};

function WorkflowNode({ type, data, selected }) {
  const def = getNodeDefinition(type);
  const category = NODE_CATEGORIES[def.category] || NODE_CATEGORIES.logic;
  const execStatus = data?.__executionStatus;
  const validationError = data?.__validationError;
  const statusInfo = execStatus ? STATUS_BADGE[execStatus] : null;
  const StatusIcon = statusInfo?.icon;

  return (
    <div
      className={`relative min-w-[235px] max-w-[265px] overflow-hidden rounded-xl border bg-surface-1 shadow-lg shadow-black/20 transition-all ${
        selected
          ? 'border-indigo-500 ring-2 ring-indigo-500/25'
          : validationError
          ? 'border-rose-500/80 ring-1 ring-rose-500/20'
          : statusInfo?.ring || 'border-borderc hover:border-zinc-500/80'
      }`}
    >
      <div className={`h-0.5 w-full ${TOP_ACCENT[def.category] || TOP_ACCENT.logic}`} />

      {!def.isTrigger && (
        <Handle
          type="target"
          position={Position.Left}
          className="!h-3 !w-3 !border-2 !border-surface-1 !bg-zinc-400 hover:!bg-indigo-400 transition-colors"
        />
      )}

      <div className="flex items-center justify-between gap-2 border-b border-borderc px-3 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-borderc bg-surface-2 ${category.color}`}>
            <NodeIcon type={type} className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              {data?.label || def.label}
            </p>
            <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
              {category.label}
            </p>
          </div>
        </div>

        {statusInfo && (
          <span className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${statusInfo.cls}`}>
            <StatusIcon className={`h-3 w-3 ${statusInfo.spin ? 'animate-spin' : ''}`} />
            {statusInfo.label}
          </span>
        )}
      </div>

      <div className="px-3 py-2.5">
        <p className="truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
          {getNodePreview({ type, data })}
        </p>
        {validationError && (
          <div className="mt-1.5 flex items-center gap-1 rounded bg-rose-500/10 px-1.5 py-1 text-[10px] text-rose-400">
            <AlertTriangle className="h-3 w-3 shrink-0" />
            <span className="truncate">{validationError}</span>
          </div>
        )}
      </div>

      {def.hasConditionHandles ? (
        <div className="relative flex flex-col gap-1 border-t border-borderc bg-surface-0/60 px-3 py-2 text-[10px] font-semibold">
          <div className="flex items-center justify-end pr-2 text-emerald-400">
            <span>TRUE</span>
            <Handle
              type="source"
              id="true"
              position={Position.Right}
              style={{ top: '28%' }}
              className="!h-3 !w-3 !border-2 !border-surface-1 !bg-emerald-400"
            />
          </div>
          <div className="flex items-center justify-end pr-2 text-rose-400">
            <span>FALSE</span>
            <Handle
              type="source"
              id="false"
              position={Position.Right}
              style={{ top: '72%' }}
              className="!h-3 !w-3 !border-2 !border-surface-1 !bg-rose-400"
            />
          </div>
        </div>
      ) : (
        <Handle
          type="source"
          position={Position.Right}
          className="!h-3 !w-3 !border-2 !border-surface-1 !bg-indigo-400 hover:!bg-indigo-300 transition-colors"
        />
      )}
    </div>
  );
}

export default memo(WorkflowNode);
