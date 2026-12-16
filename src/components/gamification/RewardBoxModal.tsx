"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Gift } from "lucide-react";
import { useI18n } from "@/hooks/useI18n";
import { revealSpring } from "@/lib/motion/presets";
import { useAppStore } from "@/store/useAppStore";

export function RewardBoxModal() {
  const { t } = useI18n();
  const rewardBox = useAppStore((s) => s.rewardBox);
  const setRewardBox = useAppStore((s) => s.setRewardBox);

  return (
    <AnimatePresence>
      {rewardBox.open ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          data-testid="reward-box"
        >
          <motion.div
            className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-[0_10px_28px_rgba(30,41,59,0.12)]"
            initial={{ scale: 0.8, rotate: -6 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={revealSpring}
          >
            <div className="mx-auto mb-3 inline-flex rounded-2xl bg-[var(--sunlit-ivory)] p-4 text-[var(--stamp-gold)]">
              <Gift size={28} />
            </div>
            <h2 className="text-xl font-semibold text-[var(--primary-ink)]">
              {t("reward.title")}
            </h2>
            <p className="mt-2 text-sm text-[var(--muted-ink)]">
              {t("reward.body")}
            </p>
            <p className="mt-4 text-lg font-bold text-[var(--trust-emerald)]">
              {rewardBox.badge}
            </p>
            <button
              type="button"
              className="mt-5 min-h-11 w-full rounded-full bg-[var(--primary-ink)] text-sm font-semibold text-white"
              data-testid="reward-close"
              onClick={() => setRewardBox({ open: false, badge: null })}
            >
              {t("common.close")}
            </button>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
