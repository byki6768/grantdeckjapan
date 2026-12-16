"use client";

import { motion } from "framer-motion";
import { useMemo } from "react";
import { useI18n } from "@/hooks/useI18n";
import type { DeadlineFilter } from "@/lib/grants/mockGrants";
import { useAppStore } from "@/store/useAppStore";

const FILTERS: DeadlineFilter[] = ["ai", "d7", "month", "quarter", "always"];

const TOKYO_AREAS = [
  { code: "shinjuku", ja: "新宿区", en: "Shinjuku", ko: "신주쿠" },
  { code: "shibuya", ja: "渋谷区", en: "Shibuya", ko: "시부야" },
  { code: "minato", ja: "港区", en: "Minato", ko: "미나토" },
  { code: "chiyoda", ja: "千代田区", en: "Chiyoda", ko: "치요다" },
  { code: "setagaya", ja: "世田谷区", en: "Setagaya", ko: "세타가야" },
];

export function ReadinessDialScreen() {
  const { t, lang } = useI18n();
  const readiness = useAppStore((s) => s.readiness);
  const setReadiness = useAppStore((s) => s.setReadiness);
  const deadlineFilter = useAppStore((s) => s.deadlineFilter);
  const setDeadlineFilter = useAppStore((s) => s.setDeadlineFilter);
  const nationwide = useAppStore((s) => s.nationwide);
  const setNationwide = useAppStore((s) => s.setNationwide);
  const tokyoAreaCode = useAppStore((s) => s.tokyoAreaCode);
  const setTokyoAreaCode = useAppStore((s) => s.setTokyoAreaCode);
  const setScreen = useAppStore((s) => s.setScreen);

  const tint =
    readiness < 40
      ? "bg-[#FFF6E8]"
      : readiness < 70
        ? "bg-[#ECFDF5]"
        : "bg-[#E0F2FE]";

  const waveY = useMemo(() => 100 - readiness, [readiness]);
  const smile = readiness < 40 ? "M28 40 Q40 36 52 40" : readiness < 70 ? "M28 38 Q40 42 52 38" : "M28 36 Q40 48 52 36";

  return (
    <section
      className={`space-y-5 rounded-3xl p-4 ${tint}`}
      data-testid="screen-readinessDial"
    >
      <div>
        <h2 className="text-2xl font-semibold text-[var(--primary-ink)]">
          {t("readiness.title")}
        </h2>
        <p className="mt-1 text-sm text-[var(--muted-ink)]">
          {t("readiness.subtitle")}
        </p>
      </div>

      <div className="mx-auto flex max-w-xs flex-col items-center">
        <div className="relative h-56 w-56 overflow-hidden rounded-full border border-black/5 bg-white shadow-[0_10px_28px_rgba(30,41,59,0.06)]">
          <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full">
            <defs>
              <clipPath id="dial-clip">
                <circle cx="100" cy="100" r="90" />
              </clipPath>
            </defs>
            <circle cx="100" cy="100" r="90" fill="#F8FAFC" />
            <g clipPath="url(#dial-clip)">
              <motion.rect
                x="0"
                width="200"
                height="200"
                fill="#0D9488"
                animate={{ y: waveY * 1.4 }}
                transition={{ type: "spring", stiffness: 120, damping: 22 }}
                opacity={0.85}
              />
              <motion.path
                d={`M0 ${waveY * 1.4 + 20} Q50 ${waveY * 1.4 - 8} 100 ${waveY * 1.4 + 16} T200 ${waveY * 1.4 + 10} V200 H0 Z`}
                fill="#14B8A6"
                animate={{ d: `M0 ${waveY * 1.4 + 20} Q50 ${waveY * 1.4 - 8} 100 ${waveY * 1.4 + 16} T200 ${waveY * 1.4 + 10} V200 H0 Z` }}
              />
            </g>
            <g transform="translate(60 55)">
              <circle cx="40" cy="28" r="22" fill="#FFF6E8" />
              <circle cx="32" cy="24" r="2.5" fill="#1E293B" />
              <circle cx="48" cy="24" r="2.5" fill="#1E293B" />
              <motion.path
                d={smile}
                fill="transparent"
                stroke="#1E293B"
                strokeWidth="3"
                strokeLinecap="round"
                animate={{ d: smile }}
              />
            </g>
          </svg>
          <div className="absolute inset-x-0 bottom-6 text-center text-2xl font-semibold text-[var(--primary-ink)]">
            {readiness}%
          </div>
        </div>

        <label className="mt-4 w-full text-sm font-medium text-[var(--primary-ink)]">
          {t("readiness.slider")}
          <input
            type="range"
            min={10}
            max={100}
            step={5}
            value={readiness}
            onChange={(e) => setReadiness(Number(e.target.value))}
            className="mt-2 w-full accent-[var(--trust-emerald)]"
            data-testid="readiness-slider"
          />
        </label>
        <p className="mt-2 text-center text-xs text-[var(--muted-ink)]">
          {readiness <= 40
            ? t("readiness.hintLow")
            : readiness >= 70
              ? t("readiness.hintHigh")
              : t("readiness.hintMid")}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((filter) => {
          const active = deadlineFilter === filter;
          return (
            <motion.button
              key={filter}
              type="button"
              whileTap={{ scale: 0.94 }}
              className={`relative min-h-11 overflow-hidden rounded-full px-3 text-sm font-semibold ${
                active
                  ? "bg-[var(--primary-ink)] text-white"
                  : "bg-white text-[var(--primary-ink)]"
              } ${filter === "ai" ? "ring-2 ring-[var(--stamp-gold)]/40" : ""}`}
              data-testid={`deadline-${filter}`}
              onClick={() => setDeadlineFilter(filter)}
            >
              {filter === "ai" ? (
                <span className="absolute inset-0 animate-pulse rounded-full bg-[var(--stamp-gold)]/10" />
              ) : null}
              <span className="relative">{t(`readiness.filter.${filter}`)}</span>
            </motion.button>
          );
        })}
      </div>

      <div className="rounded-2xl bg-white/80 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-[var(--primary-ink)]">
            {t("readiness.tokyo")}
          </p>
          <button
            type="button"
            className="min-h-11 rounded-full bg-[var(--canvas)] px-3 text-xs font-semibold"
            data-testid="nationwide-toggle"
            onClick={() => setNationwide(!nationwide)}
          >
            {nationwide ? t("readiness.nationwideOn") : t("readiness.nationwideOff")}
          </button>
        </div>
        {!nationwide ? (
          <div className="mt-2 flex flex-wrap gap-2">
            {TOKYO_AREAS.map((area) => (
              <button
                key={area.code}
                type="button"
                className={`min-h-11 rounded-full px-3 text-xs font-semibold ${
                  tokyoAreaCode === area.code
                    ? "bg-[var(--trust-emerald)] text-white"
                    : "bg-[var(--canvas)] text-[var(--primary-ink)]"
                }`}
                onClick={() => setTokyoAreaCode(area.code)}
              >
                {lang === "ja" ? area.ja : lang === "ko" ? area.ko : area.en}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <button
        type="button"
        className="min-h-11 w-full rounded-full bg-[var(--primary-ink)] text-sm font-semibold text-white"
        data-testid="readiness-continue"
        onClick={() => setScreen("aiLoading")}
      >
        {t("readiness.analyze")}
      </button>
    </section>
  );
}
