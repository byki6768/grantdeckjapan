"use client";

import { AnimatePresence, motion } from "framer-motion";
import { LogOut } from "lucide-react";
import { useEffect, useState } from "react";
import { useI18n } from "@/hooks/useI18n";
import { paperSpring } from "@/lib/motion/presets";
import { isAuthenticated, sessionDisplayName } from "@/lib/session/persist";
import { useAppStore } from "@/store/useAppStore";

/** Show the *next* language to switch into (ja→En, en→Ko, ko→Ja). */
const LANG_NEXT_LABEL = { ja: "En", en: "Ko", ko: "Ja" } as const;

export function TopHud() {
  const { t, lang, cycleLang } = useI18n();
  const screen = useAppStore((s) => s.screen);
  const xp = useAppStore((s) => s.xp);
  const level = useAppStore((s) => s.level);
  const nickname = useAppStore((s) =>
    isAuthenticated(s.user.authKind) ? sessionDisplayName(s.user) : null,
  );
  const savedGrants = useAppStore((s) => s.savedGrants);
  const setLogoutOpen = useAppStore((s) => s.setLogoutOpen);
  const [displayXp, setDisplayXp] = useState(xp);

  const hidden = ["intro", "login", "signup"].includes(screen);

  useEffect(() => {
    let frame = 0;
    const start = displayXp;
    const delta = xp - start;
    if (delta === 0) return;
    const startedAt = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / 500);
      setDisplayXp(Math.round(start + delta * progress));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // Intentionally animate from the value visible when xp changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [xp]);

  if (hidden) return null;

  const xpProgress = Math.min(100, ((displayXp % 500) / 500) * 100);

  return (
    <header
      className="sticky top-0 z-30 flex min-w-0 items-center gap-1.5 border-b border-black/5 bg-[color-mix(in_srgb,var(--canvas)_88%,white)] px-2 py-2 backdrop-blur-md sm:gap-2 sm:px-3"
      data-testid="top-hud"
    >
      <button
        type="button"
        onClick={cycleLang}
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-black/5 bg-white px-3 text-sm font-semibold text-[var(--primary-ink)] shadow-[0_10px_28px_rgba(30,41,59,0.06)]"
        aria-label={t("nav.language")}
        data-testid="lang-cycle"
      >
        {LANG_NEXT_LABEL[lang]}
      </button>

      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center justify-between gap-2 text-[11px] font-medium text-[var(--muted-ink)]">
          <span className="min-w-0 truncate">
            {nickname ? (
              <span className="text-[var(--primary-ink)]" data-testid="hud-nickname">
                {nickname}
              </span>
            ) : null}
            {nickname ? " · " : null}
            {t("common.level")} {level}
          </span>
          <span className="shrink-0">{displayXp} XP</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-black/5">
          <motion.div
            className="h-full rounded-full bg-[var(--trust-emerald)]"
            animate={{ width: `${xpProgress}%` }}
            transition={paperSpring}
          />
        </div>
      </div>

      <div className="relative shrink-0">
        <div
          className="inline-flex min-h-11 max-w-[7.5rem] items-center gap-1 truncate rounded-full border border-black/5 bg-white px-2.5 text-xs font-semibold text-[var(--primary-ink)] sm:max-w-none sm:px-3"
          data-testid="saved-pocket"
        >
          <span className="truncate">{t("nav.savedPocket")}</span>
          <AnimatePresence mode="popLayout">
            <motion.span
              key={savedGrants.length}
              initial={{ scale: 0.7, opacity: 0.4 }}
              animate={{ scale: 1, opacity: 1 }}
              className="inline-flex min-h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-[var(--stamp-gold)]/15 text-[var(--stamp-gold)]"
            >
              {savedGrants.length}
            </motion.span>
          </AnimatePresence>
        </div>
      </div>

      <button
        type="button"
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-black/5 bg-white text-[var(--primary-ink)] shadow-[0_10px_28px_rgba(30,41,59,0.06)]"
        aria-label={t("nav.logout")}
        data-testid="logout-button"
        onClick={() => setLogoutOpen(true)}
      >
        <LogOut size={16} />
      </button>
    </header>
  );
}
