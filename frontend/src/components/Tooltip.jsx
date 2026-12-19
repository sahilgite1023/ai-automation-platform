import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export default function Tooltip({ content, side = 'top', className = 'inline-flex', children }) {
  const [visible, setVisible] = useState(false);
  const [coords, setCoords] = useState(null);
  const triggerRef = useRef(null);

  useLayoutEffect(() => {
    if (!visible || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const gap = 8;

    if (side === 'right') {
      setCoords({
        top: rect.top + rect.height / 2,
        left: rect.right + gap,
        transform: 'translateY(-50%)'
      });
    } else if (side === 'bottom') {
      setCoords({
        top: rect.bottom + gap,
        left: rect.left + rect.width / 2,
        transform: 'translateX(-50%)'
      });
    } else {
      setCoords({
        top: rect.top - gap,
        left: rect.left + rect.width / 2,
        transform: 'translate(-50%, -100%)'
      });
    }
  }, [visible, side]);

  if (!content) return children;

  return (
    <div
      ref={triggerRef}
      className={`relative ${className}`}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}
      {visible &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <span
            role="tooltip"
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              transform: coords.transform
            }}
            className="pointer-events-none z-[100] whitespace-nowrap rounded-md border border-zinc-700/80 bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-100 shadow-lg"
          >
            {content}
          </span>,
          document.body
        )}
    </div>
  );
}
