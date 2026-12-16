"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Lock } from "lucide-react";
import { useI18n } from "@/hooks/useI18n";
import { paperSpring } from "@/lib/motion/presets";
import { useAppStore } from "@/store/useAppStore";

export function MemberLockModal() {
  const { t } = useI18n();
  const open = useAppStore((s) => s.memberLockOpen);
  const setMemberLockOpen = useAppStore((s) => s.setMemberLockOpen);
  const setScreen = useAppStore((s) => s.setScreen);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          data-testid="member-lock-modal"
        >
          <motion.div
            className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-[0_10px_28px_rgba(30,41,59,0.06)]"
            initial={{ scale: 0.96, opacity: 0.8 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={paperSpring}
          >
            <div className="mb-3 inline-flex rounded-2xl bg-[var(--sunlit-ivory)] p-3 text-[var(--stamp-gold)]">
              <Lock size={20} />
            </div>
            <h2 className="text-lg font-semibold text-[var(--primary-ink)]">
              {t("auth.memberOnlyTitle")}
            </h2>
            <p className="mt-2 text-sm text-[var(--muted-ink)]">
              {t("auth.memberOnlyBody")}
            </p>
            <div className="mt-6 flex flex-col gap-2">
              <button
                type="button"
                className="min-h-11 rounded-full bg-[var(--primary-ink)] px-4 text-sm font-semibold text-white"
                onClick={() => {
                  setMemberLockOpen(false);
                  setScreen("signup");
                }}
              >
                {t("auth.goSignup")}
              </button>
              <button
                type="button"
                className="min-h-11 rounded-full bg-[var(--canvas)] px-4 text-sm font-semibold text-[var(--primary-ink)]"
                onClick={() => setMemberLockOpen(false)}
              >
                {t("common.close")}
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
