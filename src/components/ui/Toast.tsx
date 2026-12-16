"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect } from "react";
import { paperSpring } from "@/lib/motion/presets";
import { useAppStore } from "@/store/useAppStore";

export function Toast() {
  const toast = useAppStore((s) => s.toast);
  const clearToast = useAppStore((s) => s.clearToast);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(clearToast, 2200);
    return () => window.clearTimeout(timer);
  }, [toast, clearToast]);

  return (
    <AnimatePresence>
      {toast ? (
        <motion.div
          className="fixed bottom-6 left-1/2 z-[60] max-w-[90vw] -translate-x-1/2 rounded-full bg-[var(--primary-ink)] px-4 py-3 text-sm font-medium text-white shadow-[0_10px_28px_rgba(30,41,59,0.2)]"
          initial={{ y: 16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 12, opacity: 0 }}
          transition={paperSpring}
          data-testid="toast"
        >
          {toast.message}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
