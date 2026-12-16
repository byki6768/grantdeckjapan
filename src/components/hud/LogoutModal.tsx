"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useI18n } from "@/hooks/useI18n";
import { paperSpring } from "@/lib/motion/presets";
import { useAppStore } from "@/store/useAppStore";

export function LogoutModal() {
  const { t } = useI18n();
  const open = useAppStore((s) => s.logoutOpen);
  const setLogoutOpen = useAppStore((s) => s.setLogoutOpen);
  const clearSession = useAppStore((s) => s.clearSession);
  const setScreen = useAppStore((s) => s.setScreen);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          data-testid="logout-modal"
        >
          <motion.div
            className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-[0_10px_28px_rgba(30,41,59,0.06)]"
            initial={{ y: 16, opacity: 0.8 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 12, opacity: 0 }}
            transition={paperSpring}
          >
            <h2 className="text-lg font-semibold text-[var(--primary-ink)]">
              {t("auth.logoutConfirm")}
            </h2>
            <p className="mt-2 text-sm text-[var(--muted-ink)]">
              {t("auth.logoutConfirmBody")}
            </p>
            <div className="mt-6 flex flex-col gap-2">
              <button
                type="button"
                className="min-h-11 rounded-full bg-[#E11D48] px-4 text-sm font-semibold text-white"
                data-testid="logout-confirm"
                onClick={() => clearSession()}
              >
                {t("nav.logout")}
              </button>
              <button
                type="button"
                className="min-h-11 rounded-full bg-[var(--sunlit-ivory)] px-4 text-sm font-semibold text-[var(--primary-ink)]"
                onClick={() => {
                  setLogoutOpen(false);
                  setScreen("lobby");
                }}
              >
                {t("auth.returnLobby")}
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
