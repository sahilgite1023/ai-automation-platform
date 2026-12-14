import React from 'react';

export function AetherFlowMark({ className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="2.5" y="9" width="5.5" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
      <rect x="16" y="3.5" width="5.5" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
      <rect x="16" y="14.5" width="5.5" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8 12h3.5c1.5 0 2-5.5 4.5-5.5M8 12h3.5c1.5 0 2 5.5 4.5 5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function GeminiMark({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M12 2C12 7.52 7.52 12 2 12C7.52 12 12 16.48 12 22C12 16.48 16.48 12 22 12C16.48 12 12 7.52 12 2Z"
        fill="url(#gemini-grad)"
      />
      <defs>
        <linearGradient id="gemini-grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop stopColor="#818CF8" />
          <stop offset="1" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function TelegramMark({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#0EA5E9" fillOpacity="0.14" stroke="#38BDF8" strokeWidth="1.4" />
      <path
        d="M16.8 8.2L6.9 12.1c-.6.2-.6.6-.1.8l2.5.8 5.8-3.6c.3-.2.5-.1.3.1l-4.7 4.3-.2 2.5c.3 0 .4-.1.6-.3l1.3-1.2 2.6 1.9c.5.3.8.1.9-.4l1.7-8c.1-.6-.2-.9-.8-.7z"
        fill="#38BDF8"
      />
    </svg>
  );
}

export function HttpMark({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="#34D399" strokeWidth="1.6" />
      <ellipse cx="12" cy="12" rx="4" ry="9" stroke="#34D399" strokeWidth="1.4" />
      <path d="M3.5 9.5h17M3.5 14.5h17" stroke="#34D399" strokeWidth="1.4" />
    </svg>
  );
}

export function McpMark({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="3" y="4" width="7" height="7" rx="2" stroke="#A78BFA" strokeWidth="1.6" />
      <rect x="14" y="13" width="7" height="7" rx="2" stroke="#A78BFA" strokeWidth="1.6" />
      <path d="M10 7.5h4.5a3 3 0 0 1 3 3V13M14 16.5H9.5a3 3 0 0 1-3-3V11" stroke="#A78BFA" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function SerperMark({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" stroke="#F59E0B" strokeWidth="1.7" />
      <path d="M16 16l4.5 4.5" stroke="#F59E0B" strokeWidth="1.9" strokeLinecap="round" />
      <circle cx="11" cy="11" r="2.2" fill="#F59E0B" fillOpacity="0.45" />
    </svg>
  );
}
