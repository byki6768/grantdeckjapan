"use client";

import {
  motion,
  useMotionValue,
  useTransform,
  type PanInfo,
} from "framer-motion";
import { useState } from "react";
import { useI18n } from "@/hooks/useI18n";
import {
  approxKrw,
  formatJpy,
  jstDeadlineLabel,
  type MockGrant,
} from "@/lib/grants/mockGrants";
import { paperSpring } from "@/lib/motion/presets";
import { useAppStore } from "@/store/useAppStore";

function SwipeCard({
  grant,
  onPass,
  onSave,
  onInspect,
}: {
  grant: MockGrant;
  onPass: () => void;
  onSave: () => void;
  onInspect: () => void;
}) {
  const { t, lang } = useI18n();
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-12, 12]);
  const saveOpacity = useTransform(x, [40, 140], [0, 1]);
  const passOpacity = useTransform(x, [-140, -40], [1, 0]);

  const title =
    lang === "ja" ? grant.titleJa : lang === "ko" ? grant.titleKo : grant.titleEn;
  const agency =
    lang === "ja" ? grant.agencyJa : lang === "ko" ? grant.agencyKo : grant.agencyEn;
  const summary =
    lang === "ja"
      ? grant.summaryJa
      : lang === "ko"
        ? grant.summaryKo
        : grant.summaryEn;

  const settle = (_: unknown, info: PanInfo) => {
    if (info.offset.x > 120) onSave();
    else if (info.offset.x < -120) onPass();
  };

  return (
    <motion.article
      className="relative w-full max-w-md touch-pan-y rounded-3xl bg-white p-5 shadow-[0_16px_40px_rgba(30,41,59,0.12)]"
      style={{ x, rotate }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      onDragEnd={settle}
      transition={paperSpring}
      layoutId={`grant-card-${grant.id}`}
      data-testid={`swipe-card-${grant.id}`}
    >
      <motion.div
        className="pointer-events-none absolute left-5 top-5 rounded-lg border-2 border-[#DC2626] px-3 py-1 text-sm font-bold text-[#DC2626]"
        style={{ opacity: passOpacity }}
      >
        PASS
      </motion.div>
      <motion.div
        className="pointer-events-none absolute right-5 top-5 rounded-lg border-2 border-[var(--trust-emerald)] px-3 py-1 text-sm font-bold text-[var(--trust-emerald)]"
        style={{ opacity: saveOpacity }}
      >
        SAVE
      </motion.div>

      <div className="flex flex-wrap gap-2">
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
            grant.kind === "subsidy"
              ? "bg-teal-50 text-teal-800"
              : grant.kind === "grant"
                ? "bg-blue-50 text-blue-800"
                : "bg-rose-50 text-rose-800"
          }`}
        >
          {grant.kind === "subsidy"
            ? t("swipe.subsidy")
            : grant.kind === "grant"
              ? t("swipe.grant")
              : t("swipe.contest")}
        </span>
        {grant.foreignerEligible ? (
          <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700">
            {t("swipe.foreignerOk")}
          </span>
        ) : null}
        {grant.budgetExhausted ? (
          <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
            {t("swipe.budgetExhausted")}
          </span>
        ) : null}
      </div>

      <h3 className="mt-3 text-xl font-semibold text-[var(--primary-ink)]">
        {title}
      </h3>
      <p className="mt-1 text-sm text-[var(--muted-ink)]">{agency}</p>
      <p className="mt-3 text-sm text-[var(--primary-ink)]">{summary}</p>

      <div className="mt-4 rounded-2xl bg-[var(--canvas)] p-3">
        <p className="text-lg font-semibold text-[var(--primary-ink)]">
          {formatJpy(grant.maxAmountJpy)}
        </p>
        <p className="text-xs text-[var(--muted-ink)]">
          ≈ {approxKrw(grant.maxAmountJpy)}
        </p>
        <p className="mt-2 text-sm font-medium text-[var(--stamp-gold)]">
          {jstDeadlineLabel(grant.deadlineAt)}
        </p>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2">
        <button
          type="button"
          className="min-h-11 rounded-full bg-[var(--canvas)] text-sm font-semibold"
          data-testid="swipe-pass"
          onClick={onPass}
        >
          {t("swipe.pass")}
        </button>
        <button
          type="button"
          className="min-h-11 rounded-full bg-[var(--primary-ink)] text-sm font-semibold text-white"
          data-testid="swipe-inspect"
          onClick={onInspect}
        >
          {t("swipe.inspect")}
        </button>
        <button
          type="button"
          className="min-h-11 rounded-full bg-[var(--trust-emerald)] text-sm font-semibold text-white"
          data-testid="swipe-save"
          onClick={onSave}
        >
          {t("swipe.save")}
        </button>
      </div>
    </motion.article>
  );
}

export function SwipeDeckScreen() {
  const { t } = useI18n();
  const deckGrants = useAppStore((s) => s.deckGrants);
  const toggleSavedGrant = useAppStore((s) => s.toggleSavedGrant);
  const setSelectedGrantId = useAppStore((s) => s.setSelectedGrantId);
  const setScreen = useAppStore((s) => s.setScreen);
  const showToast = useAppStore((s) => s.showToast);
  const [index, setIndex] = useState(0);

  const current = deckGrants[index];

  const advance = () => {
    if (index >= deckGrants.length - 1) {
      showToast(t("swipe.deckComplete"));
      setScreen("lobby");
      return;
    }
    setIndex((value) => value + 1);
  };

  if (!current) {
    return (
      <section className="rounded-3xl bg-white p-6" data-testid="screen-swipeDeck">
        <p className="text-[var(--muted-ink)]">{t("swipe.empty")}</p>
        <button
          type="button"
          className="mt-4 min-h-11 rounded-full bg-[var(--primary-ink)] px-4 text-sm font-semibold text-white"
          onClick={() => setScreen("lobby")}
        >
          {t("nav.lobby")}
        </button>
      </section>
    );
  }

  return (
    <section className="flex flex-col items-center gap-4" data-testid="screen-swipeDeck">
      <div className="w-full max-w-md">
        <h2 className="text-2xl font-semibold text-[var(--primary-ink)]">
          {t("swipe.title")}
        </h2>
        <p className="mt-1 text-sm text-[var(--muted-ink)]">
          {t("swipe.subtitle")} ({index + 1}/{deckGrants.length})
        </p>
      </div>

      <SwipeCard
        key={current.id}
        grant={current}
        onPass={() => {
          showToast(t("swipe.passed"));
          advance();
        }}
        onSave={() => {
          toggleSavedGrant(current.id);
          showToast(t("swipe.saved"));
          advance();
        }}
        onInspect={() => {
          setSelectedGrantId(current.id);
          setScreen("grantReport");
        }}
      />
    </section>
  );
}
