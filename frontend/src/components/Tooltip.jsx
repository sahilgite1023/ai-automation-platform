import React, { useState } from 'react';

export default function Tooltip({ content, side = 'top', children }) {
  const [visible, setVisible] = useState(false);

  if (!content) return children;

  const posClass =
    side === 'right'
      ? 'left-full top-1/2 -translate-y-1/2 ml-2'
      : side === 'bottom'
      ? 'top-full left-1/2 -translate-x-1/2 mt-1.5'
      : 'bottom-full left-1/2 -translate-x-1/2 mb-1.5';

  return (
    <div
      className="relative inline-flex"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}
      {visible && (
        <span
          role="tooltip"
          className={`pointer-events-none absolute z-50 whitespace-nowrap rounded-md border border-borderc bg-zinc-900 px-2 py-1 text-[11px] font-medium text-zinc-100 shadow-lg ${posClass}`}
        >
          {content}
        </span>
      )}
    </div>
  );
}
