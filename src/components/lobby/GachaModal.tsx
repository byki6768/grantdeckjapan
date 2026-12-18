"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { useI18n } from "@/hooks/useI18n";
import {
  GACHA_POOL,
  getWalletCard,
  type WalletCardId,
} from "@/lib/lobby/walletCards";
import { gachaDelayMs, revealSpring } from "@/lib/motion/presets";
import { useAppStore } from "@/store/useAppStore";

export function GachaModal() {
  const { t, lang } = useI18n();
  const open = useAppStore((s) => s.gachaOpen);
  const setGachaOpen = useAppStore((s) => s.setGachaOpen);
  const setSelectedCategory = useAppStore((s) => s.setSelectedCategory);
  const beginQuestFlow = useAppStore((s) => s.beginQuestFlow);
  const unlockBadgeWithReward = useAppStore((s) => s.unlockBadgeWithReward);

  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<WalletCardId | null>(null);
  const highlight = useMemo(() => {
    const index = Math.floor(progress * GACHA_POOL.length) % GACHA_POOL.length;
    return GACHA_POOL[index] ?? "startup";
  }, [progress]);

  useEffect(() => {
    if (!open) {
      setProgress(0);
      setResult(null);
      return;
    }

    let cancelled = false;
    let timer: number | undefined;
    const started = performance.now();
    const duration = 2400;

    const step = () => {
      if (cancelled) return;
      const raw = Math.min(1, (performance.now() - started) / duration);
      setProgress(raw);
      if (raw < 1) {
        timer = window.setTimeout(step, gachaDelayMs(raw));
      } else {
        const pick =
          GACHA_POOL[Math.floor(Math.random() * GACHA_POOL.length)] ?? "startup";
        setResult(pick);
        unlockBadgeWithReward("Grant Seeker");
      }
    };

    timer = window.setTimeout(step, 40);
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [open, unlockBadgeWithReward]);

  const active = result ?? highlight;
  const card = getWalletCard(active);
  const subtitle = card
    ? lang === "en"
      ? card.subtitleEn
      : lang === "ko"
        ? card.subtitleKo
        : card.subtitleJa
    : "";

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          data-testid="gacha-modal"
        >
          <motion.div
            className="w-full max-w-md rounded-3xl bg-[#FAF7F2] p-6 shadow-[0_10px_28px_rgba(30,41,59,0.12)]"
            initial={{ scale: 0.94, opacity: 0.8 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={revealSpring}
          >
            <h2 className="text-xl font-semibold text-[var(--primary-ink)]">
              {t("lobby.gachaTitle")}
            </h2>
            <p className="mt-1 text-sm text-[var(--muted-ink)]">
              {result ? t("lobby.gachaResult") : t("lobby.gachaSpinning")}
            </p>

            <motion.div
              key={active}
              className="mt-6 rounded-2xl p-5 text-white"
              style={{
                backgroundImage: card
                  ? `linear-gradient(135deg, ${card.gradientFrom}, ${card.gradientTo})`
                  : "linear-gradient(135deg,#0D9488,#0F766E)",
              }}
              animate={result ? { scale: [0.9, 1.08, 1] } : { scale: 1 }}
              transition={revealSpring}
            >
              <p className="text-xs uppercase tracking-[0.18em] text-white/70">
                {card?.seal ?? "MATCH"}
              </p>
              <p className="mt-2 text-2xl font-semibold">
                {t(card?.titleKey ?? "lobby.card01")}
              </p>
              <p className="mt-1 text-sm text-white/80">{subtitle}</p>
            </motion.div>

            <div className="mt-6 flex flex-col gap-2">
              {result ? (
                <button
                  type="button"
                  className="min-h-11 rounded-full bg-[var(--trust-emerald)] px-4 text-sm font-semibold text-white"
                  data-testid="gacha-continue"
                  onClick={() => {
                    setSelectedCategory(result);
                    setGachaOpen(false);
                    beginQuestFlow();
                  }}
                >
                  {t("lobby.gachaContinue")}
                </button>
              ) : null}
              <button
                type="button"
                className="min-h-11 rounded-full bg-white px-4 text-sm font-semibold text-[var(--primary-ink)]"
                onClick={() => setGachaOpen(false)}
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
