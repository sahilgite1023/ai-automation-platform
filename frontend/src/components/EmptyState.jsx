import React from 'react';

export default function EmptyState({
  title,
  description,
  primaryAction,
  secondaryAction,
  variant = 'workflow'
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-borderc bg-surface-1/60 px-6 py-12 text-center">
      {/* Crisp geometric SVG illustration */}
      <div className="mb-4 flex h-16 w-24 items-center justify-center">
        {variant === 'approval' ? (
          <svg viewBox="0 0 96 64" className="h-16 w-24" fill="none" aria-hidden="true">
            <rect x="12" y="14" width="72" height="36" rx="8" className="stroke-zinc-700 dark:stroke-zinc-700" strokeWidth="1.5" strokeDasharray="3 3" />
            <circle cx="48" cy="32" r="14" className="fill-indigo-500/10 stroke-indigo-500/60" strokeWidth="1.5" />
            <path d="M42 32l4 4 8-8" className="stroke-indigo-400" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : variant === 'execution' ? (
          <svg viewBox="0 0 96 64" className="h-16 w-24" fill="none" aria-hidden="true">
            <path d="M12 44 L30 28 L46 36 L66 18 L84 26" className="stroke-indigo-400/70" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="30" cy="28" r="3" className="fill-indigo-400" />
            <circle cx="66" cy="18" r="3" className="fill-emerald-400" />
            <line x1="10" y1="52" x2="86" y2="52" className="stroke-zinc-700" strokeWidth="1.5" />
          </svg>
        ) : (
          <svg viewBox="0 0 96 64" className="h-16 w-24" fill="none" aria-hidden="true">
            <rect x="6" y="22" width="22" height="20" rx="5" className="fill-surface-2 stroke-zinc-600" strokeWidth="1.5" />
            <rect x="37" y="10" width="22" height="20" rx="5" className="fill-indigo-500/15 stroke-indigo-400" strokeWidth="1.5" />
            <rect x="68" y="22" width="22" height="20" rx="5" className="fill-surface-2 stroke-zinc-600" strokeWidth="1.5" />
            <path d="M28 32 C33 32, 32 20, 37 20" className="stroke-indigo-400/70" strokeWidth="1.5" />
            <path d="M59 20 C64 20, 63 32, 68 32" className="stroke-indigo-400/70" strokeWidth="1.5" />
          </svg>
        )}
      </div>

      <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
        {description}
      </p>

      {(primaryAction || secondaryAction) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {primaryAction}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}
