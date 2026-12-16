"use client";

import confetti from "canvas-confetti";
import { motion, useMotionValue, useTransform } from "framer-motion";
import { Check, Scissors } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useI18n } from "@/hooks/useI18n";
import { MOCK_GRANTS, formatJpy, jstDeadlineLabel } from "@/lib/grants/mockGrants";
import {
  REPORT_HERO,
  defaultChecklist,
  unsplashCreditHref,
} from "@/lib/grants/reportAssets";
import { useAppStore } from "@/store/useAppStore";

interface HeroPhoto {
  regularUrl: string;
  avgColor: string;
  photographerName: string;
  photographerHref: string;
  fallback?: boolean;
  gradient?: string;
}

export function GrantReportScreen() {
  const { t, lang } = useI18n();
  const selectedGrantId = useAppStore((s) => s.selectedGrantId);
  const deckGrants = useAppStore((s) => s.deckGrants);
  const user = useAppStore((s) => s.user);
  const addXp = useAppStore((s) => s.addXp);
  const addPassportEntry = useAppStore((s) => s.addPassportEntry);
  const pushExploration = useAppStore((s) => s.pushExploration);
  const unlockBadgeWithReward = useAppStore((s) => s.unlockBadgeWithReward);
  const showToast = useAppStore((s) => s.showToast);
  const setScreen = useAppStore((s) => s.setScreen);

  const grant =
    deckGrants.find((item) => item.id === selectedGrantId) ??
    MOCK_GRANTS.find((item) => item.id === selectedGrantId) ??
    MOCK_GRANTS[0];

  const [quoteOpen, setQuoteOpen] = useState(true);
  const [checks, setChecks] = useState(() => defaultChecklist(lang));
  const [torn, setTorn] = useState(false);
  const [stamp, setStamp] = useState(false);
  const [xpFloat, setXpFloat] = useState<number | null>(null);
  const [hero, setHero] = useState<HeroPhoto>({
    regularUrl: REPORT_HERO.regularUrl,
    avgColor: REPORT_HERO.avgColor,
    photographerName: REPORT_HERO.photographerName,
    photographerHref: unsplashCreditHref(),
  });
  const tearX = useMotionValue(0);
  const tearFillWidth = useTransform(tearX, [0, 280], ["0%", "100%"]);

  useEffect(() => {
    let cancelled = false;
    const query =
      grant.category === "it_dx"
        ? "japanese business meeting"
        : grant.category === "contest"
          ? "startup notebook desk"
          : "tokyo office architecture";

    void (async () => {
      try {
        const res = await fetch(
          `/api/photo?query=${encodeURIComponent(query)}&orientation=landscape`,
        );
        const json = (await res.json()) as {
          fallback?: boolean;
          regularUrl?: string;
          avgColor?: string | null;
          photographerName?: string;
          photographerHref?: string;
          gradient?: string;
        };
        if (cancelled) return;
        if (json.fallback) {
          setHero({
            regularUrl: "",
            avgColor: REPORT_HERO.avgColor,
            photographerName: "",
            photographerHref: "",
            fallback: true,
            gradient: json.gradient,
          });
          return;
        }
        if (json.regularUrl && json.photographerName && json.photographerHref) {
          setHero({
            regularUrl: json.regularUrl,
            avgColor: json.avgColor || REPORT_HERO.avgColor,
            photographerName: json.photographerName,
            photographerHref: json.photographerHref,
          });
        }
      } catch {
        /* keep REPORT_HERO */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [grant.category, grant.id]);

  const title =
    lang === "ja" ? grant.titleJa : lang === "ko" ? grant.titleKo : grant.titleEn;
  const summary =
    lang === "ja"
      ? grant.summaryJa
      : lang === "ko"
        ? grant.summaryKo
        : grant.summaryEn;

  const guide = useMemo(() => {
    if (lang === "ja") {
      return [
        "公募要領の応募資格・除外要件を原文で確認",
        "必要書類と事業計画を逆算して準備",
        "締切日時(JST)に合わせて提出・追跡",
      ];
    }
    if (lang === "ko") {
      return [
        "공모요령 자격·제외 요건을 원문으로 확인",
        "필요 서류와 사업계획을 역산해 준비",
        "마감 시각(JST)에 맞춰 제출·추적",
      ];
    }
    return [
      "Confirm eligibility exclusions from the Japanese source",
      "Reverse-engineer required docs and plan",
      "Submit and track against the JST deadline",
    ];
  }, [lang]);

  const completeTear = () => {
    if (torn) return;
    setTorn(true);
    setStamp(true);
    try {
      confetti({ particleCount: 90, spread: 70, origin: { y: 0.65 } });
    } catch {
      /* confetti is decorative */
    }
    addXp(150);
    setXpFloat(150);
    unlockBadgeWithReward("Grant Pioneer");
    const checklist = defaultChecklist(lang);
    addPassportEntry({
      grantId: grant.id,
      tornAt: new Date().toISOString(),
      stampLabel: "APPLIED / COMMITTED",
      xpAwarded: 150,
      checklist,
      deadlineAt: grant.deadlineAt,
      titleJa: grant.titleJa,
      titleEn: grant.titleEn,
      titleKo: grant.titleKo,
    });
    pushExploration({
      label: title,
      kind: "grant",
    });
    showToast(t("report.tornToast"));
    window.setTimeout(() => setXpFloat(null), 1800);

    if (user.id && user.authKind === "member") {
      void fetch("/api/passport/tear", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          grantId: grant.id,
          checklist,
          xp: 150,
          badge: "Grant Pioneer",
        }),
      }).catch(() => {
        /* local XP already applied */
      });
    }
  };

  return (
    <section className="space-y-4" data-testid="screen-grantReport">
      <div className="relative -mx-4 overflow-hidden rounded-b-3xl">
        <motion.div
          className="h-52 w-full bg-cover bg-center"
          style={{
            backgroundColor: hero.avgColor,
            backgroundImage: hero.fallback
              ? hero.gradient || undefined
              : `url(${hero.regularUrl})`,
          }}
          initial={{ scale: 1.08, opacity: 0.5 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.7 }}
          layoutId={`grant-card-${grant.id}`}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
        <div className="absolute bottom-3 left-4 right-4 text-white">
          <h2 className="text-2xl font-semibold">{title}</h2>
          <p className="text-sm text-white/85">{formatJpy(grant.maxAmountJpy)}</p>
          {!hero.fallback && hero.photographerHref ? (
            <a
              href={hero.photographerHref}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-block text-xs text-white/80 underline"
              data-testid="unsplash-credit"
            >
              Photo by {hero.photographerName} on Unsplash
            </a>
          ) : (
            <p className="mt-2 text-xs text-white/70" data-testid="unsplash-credit">
              Editorial placeholder
            </p>
          )}
        </div>
      </div>

      <p className="text-sm text-[var(--primary-ink)]">{summary}</p>
      <p className="text-sm font-medium text-[var(--stamp-gold)]">
        {jstDeadlineLabel(grant.deadlineAt)}
      </p>

      <div className="rounded-2xl border border-[var(--trust-emerald)]/20 bg-[var(--mint-trust)] p-4">
        <button
          type="button"
          className="text-sm font-semibold text-[var(--primary-ink)]"
          onClick={() => setQuoteOpen((v) => !v)}
        >
          {t("report.evidenceTitle")}
        </button>
        {quoteOpen ? (
          <div className="mt-3 space-y-2 text-sm text-[var(--primary-ink)]">
            <blockquote className="rounded-xl bg-white/80 p-3">
              {grant.eligibilityQuoteJa}
            </blockquote>
            <blockquote className="rounded-xl bg-white/80 p-3">
              {grant.deadlineQuoteJa}
            </blockquote>
          </div>
        ) : null}
        <a
          href="https://www.jgrants-portal.go.jp/"
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-flex min-h-11 items-center rounded-full bg-[var(--primary-ink)] px-4 text-sm font-semibold text-white"
        >
          {t("report.officialPortal")}
        </a>
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-[0_10px_28px_rgba(30,41,59,0.06)]">
        <h3 className="font-semibold text-[var(--primary-ink)]">
          {t("report.guideTitle")}
        </h3>
        <ol className="mt-3 space-y-2 text-sm text-[var(--muted-ink)]">
          {guide.map((step, index) => (
            <li key={step}>
              {index + 1}. {step}
            </li>
          ))}
        </ol>
        <div className="mt-4 space-y-2">
          {checks.map((item) => (
            <button
              key={item.id}
              type="button"
              className="flex min-h-11 w-full items-center gap-2 rounded-xl bg-[var(--canvas)] px-3 text-left text-sm"
              onClick={() =>
                setChecks((list) =>
                  list.map((row) =>
                    row.id === item.id ? { ...row, done: !row.done } : row,
                  ),
                )
              }
            >
              <span
                className={`inline-flex h-5 w-5 items-center justify-center rounded-full ${
                  item.done
                    ? "bg-[var(--trust-emerald)] text-white"
                    : "bg-white text-transparent"
                }`}
              >
                <Check size={12} />
              </span>
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div
        className="relative overflow-hidden rounded-2xl border border-dashed border-[var(--primary-ink)]/30 bg-white p-4"
        data-testid="tear-ticket"
      >
        <p className="text-sm font-semibold text-[var(--primary-ink)]">
          {t("report.tearTitle")}
        </p>
        <p className="mt-1 text-xs text-[var(--muted-ink)]">{t("report.tearHint")}</p>

        {!torn ? (
          <div className="relative mt-6 h-12 rounded-full bg-[var(--canvas)]">
            <div className="absolute inset-y-0 left-0 right-0 border-t border-dashed border-[var(--muted-ink)]/40 top-1/2" />
            <motion.div
              className="absolute left-0 top-1/2 z-10 -translate-y-1/2"
              style={{ x: tearX }}
              drag="x"
              dragConstraints={{ left: 0, right: 280 }}
              dragElastic={0.05}
              dragMomentum={false}
              onDragEnd={() => {
                if (tearX.get() / 280 >= 0.92) completeTear();
                else tearX.set(0);
              }}
              data-testid="tear-handle"
            >
              <div className="inline-flex min-h-11 min-w-11 -translate-x-1/2 items-center justify-center rounded-full bg-[var(--stamp-gold)] text-white shadow">
                <Scissors size={16} />
              </div>
            </motion.div>
            <motion.div
              className="pointer-events-none absolute inset-y-2 left-2 rounded-full bg-[var(--stamp-gold)]/25"
              style={{ width: tearFillWidth }}
            />
          </div>
        ) : (
          <p className="mt-4 text-sm font-semibold text-[var(--trust-emerald)]">
            {t("report.tornDone")}
          </p>
        )}

        {stamp ? (
          <motion.div
            className="pointer-events-none absolute right-6 top-10 rotate-[-6deg] rounded-lg border-4 border-[#DC2626] px-3 py-2 text-sm font-black text-[#DC2626]"
            initial={{ scale: 2.4, rotate: -22, opacity: 0 }}
            animate={{ scale: 1, rotate: -6, opacity: 1 }}
            transition={{ type: "spring", stiffness: 380, damping: 16 }}
            data-testid="rubber-stamp"
          >
            APPLIED / COMMITTED
          </motion.div>
        ) : null}

        {xpFloat ? (
          <motion.div
            className="absolute left-1/2 top-2 -translate-x-1/2 text-lg font-bold text-[var(--trust-emerald)]"
            initial={{ y: 12, opacity: 0 }}
            animate={{ y: -20, opacity: 1 }}
            data-testid="xp-float"
          >
            +{xpFloat} XP
          </motion.div>
        ) : null}

        {!torn ? (
          <button
            type="button"
            className="mt-4 min-h-11 w-full rounded-full border border-[var(--stamp-gold)] text-sm font-semibold text-[var(--stamp-gold)]"
            data-testid="tear-complete"
            onClick={completeTear}
          >
            {t("report.tearCommit")}
          </button>
        ) : null}
      </div>

      <button
        type="button"
        className="min-h-11 w-full rounded-full bg-[var(--primary-ink)] text-sm font-semibold text-white"
        onClick={() => setScreen("grantPassport")}
      >
        {t("nav.grantPassport")}
      </button>
    </section>
  );
}
