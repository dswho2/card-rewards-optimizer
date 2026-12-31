'use client';

import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useUiStore } from '@/store/useUiStore';

const VISIBLE_MS = 6000;

export default function Toaster() {
  const toast = useUiStore((s) => s.toast);
  const dismiss = useUiStore((s) => s.dismissToast);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(dismiss, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [toast, dismiss]);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex justify-center md:bottom-8"
    >
      <AnimatePresence mode="popLayout">
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            className="pointer-events-auto flex items-center gap-4 rounded-2xl bg-foreground px-5 py-3 text-background shadow-2xl"
          >
            <span>{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                className="-mr-2 rounded-lg px-2 py-1 font-semibold underline underline-offset-4"
                onClick={() => {
                  dismiss();
                  toast.action?.run();
                }}
              >
                {toast.action.label}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
