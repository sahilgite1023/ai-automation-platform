import React from 'react';

/**
 * Clean architectural hairline card with restrained solid hover feedback
 * (crisp border contrast shift + subtle surface tint) and optional corner ticks.
 */
export default function SpotlightCard({
  children,
  className = '',
  showTicks = false,
  as: Tag = 'div',
  ...props
}) {
  return (
    <Tag
      className={`spotlight-card group rounded-xl border border-borderc bg-surface-1 hover:border-zinc-400/80 hover:bg-surface-2/35 dark:hover:border-zinc-600 dark:hover:bg-surface-2/30 ${className}`}
      {...props}
    >
      {showTicks && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-2 top-2 font-mono text-[9px] leading-none text-zinc-400/45 transition-colors duration-200 group-hover:text-indigo-500/80 dark:text-zinc-600 dark:group-hover:text-indigo-400/80"
          >
            +
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2 top-2 font-mono text-[9px] leading-none text-zinc-400/45 transition-colors duration-200 group-hover:text-indigo-500/80 dark:text-zinc-600 dark:group-hover:text-indigo-400/80"
          >
            +
          </span>
        </>
      )}
      <div className="relative z-10 h-full">{children}</div>
    </Tag>
  );
}
