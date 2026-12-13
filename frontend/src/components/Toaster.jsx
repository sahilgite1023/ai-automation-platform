import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useToastStore } from '../store/useToastStore';

const STYLE_MAP = {
  success: {
    icon: CheckCircle2,
    border: 'border-emerald-500/30',
    iconColor: 'text-emerald-400'
  },
  error: {
    icon: XCircle,
    border: 'border-rose-500/30',
    iconColor: 'text-rose-400'
  },
  warning: {
    icon: AlertTriangle,
    border: 'border-amber-500/30',
    iconColor: 'text-amber-400'
  },
  info: {
    icon: Info,
    border: 'border-indigo-500/30',
    iconColor: 'text-indigo-400'
  }
};

export default function Toaster() {
  const { toasts, dismissToast } = useToastStore();

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      <AnimatePresence>
        {toasts.map((item) => {
          const cfg = STYLE_MAP[item.type] || STYLE_MAP.info;
          const Icon = cfg.icon;
          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.18 }}
              className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border ${cfg.border} bg-surface-1/95 p-3 shadow-2xl backdrop-blur`}
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${cfg.iconColor}`} />
              <div className="min-w-0 flex-1">
                {item.title && (
                  <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{item.title}</p>
                )}
                {item.message && (
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 break-words">
                    {item.message}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(item.id)}
                aria-label="Dismiss notification"
                className="rounded p-0.5 text-zinc-400 hover:bg-surface-2 hover:text-zinc-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
