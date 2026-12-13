import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

export default function JsonViewer({ data, maxHeight = 'max-h-72' }) {
  const [copied, setCopied] = useState(false);

  const formatted =
    typeof data === 'string'
      ? data
      : JSON.stringify(data ?? null, null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard may be unavailable
    }
  };

  return (
    <div className="relative rounded-lg border border-borderc bg-surface-0 font-mono text-xs">
      <button
        type="button"
        onClick={handleCopy}
        className="absolute right-2 top-2 inline-flex items-center gap-1 rounded border border-borderc bg-surface-1 px-2 py-1 text-[11px] text-zinc-400 hover:text-zinc-100"
        title="Copy JSON"
      >
        {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
        {copied ? 'Copied' : 'Copy'}
      </button>
      <pre className={`${maxHeight} overflow-auto p-3 pr-16 text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap break-words`}>
        {formatted}
      </pre>
    </div>
  );
}
