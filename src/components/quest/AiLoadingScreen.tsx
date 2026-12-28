"use client";

import { motion } from "framer-motion";
import { Compass } from "lucide-react";
import { useEffect, useState } from "react";
import { useI18n } from "@/hooks/useI18n";
import { effectiveQuestCategory } from "@/lib/eligibility/profilesByCategory";
import { filterMockGrants } from "@/lib/grants/mockGrants";
import { useAppStore } from "@/store/useAppStore";

export function AiLoadingScreen() {
  const { t, lang } = useI18n();
  const selectedCategory = useAppStore((s) => s.selectedCategory);
  const aiQuestIntent = useAppStore((s) => s.aiQuestIntent);
  const readiness = useAppStore((s) => s.readiness);
  const deadlineFilter = useAppStore((s) => s.deadlineFilter);
  const nationwide = useAppStore((s) => s.nationwide);
  const prefectureCode = useAppStore((s) => s.prefectureCode);
  const tokyoAreaCode = useAppStore((s) => s.tokyoAreaCode);
  const profileTraits = useAppStore((s) => s.profileTraits);
  const setDeckGrants = useAppStore((s) => s.setDeckGrants);
  const setScreen = useAppStore((s) => s.setScreen);
  const [timedOut, setTimedOut] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  const questCategory = effectiveQuestCategory(selectedCategory, aiQuestIntent);

  useEffect(() => {
    // Job postings have their own screen and never fall back to grants.
    if (questCategory === "jobs") {
      setScreen("jobs");
      return;
    }
    let cancelled = false;
    setTimedOut(false);

    const timeout = window.setTimeout(() => {
      if (!cancelled) setTimedOut(true);
    }, 8000);

    const run = async () => {
      try {
        const res = await fetch("/api/quest", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            category: questCategory,
            readiness,
            deadlineFilter,
            nationwide,
            prefectureCode,
            tokyoAreaCode,
            foreignerFocus:
              selectedCategory === "foreigner" ||
              profileTraits.residency === "overseas" ||
              profileTraits.workAuth === "visa",
            lang,
          }),
        });
        const json = (await res.json()) as {
          grants?: ReturnType<typeof filterMockGrants>;
        };
        if (cancelled) return;
        if (json.grants?.length) {
          setDeckGrants(json.grants);
          setScreen("swipeDeck");
          return;
        }
      } catch {
        /* mock fallback below */
      }

      if (cancelled) return;
      const grants = filterMockGrants({
        category: questCategory,
        readiness,
        deadlineFilter,
      });
      setDeckGrants(
        grants.length
          ? grants
          : filterMockGrants({
              category: null,
              readiness,
              deadlineFilter: "ai",
            }),
      );
      setScreen("swipeDeck");
    };

    void run();

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [
    questCategory,
    selectedCategory,
    readiness,
    deadlineFilter,
    nationwide,
    prefectureCode,
    tokyoAreaCode,
    profileTraits.residency,
    profileTraits.workAuth,
    lang,
    retryToken,
    setDeckGrants,
    setScreen,
  ]);

  return (
    <section
      className="space-y-4 rounded-3xl bg-[#FFF8EE] p-5"
      data-testid="screen-aiLoading"
    >
      <div className="flex items-center gap-3">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 2.4, ease: "linear" }}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-white text-[var(--stamp-gold)] shadow-[0_10px_28px_rgba(30,41,59,0.06)]"
        >
          <Compass size={20} />
        </motion.div>
        <div>
          <h2 className="text-xl font-semibold text-[var(--primary-ink)]">
            {t("aiLoading.title")}
          </h2>
          <p className="text-sm text-[var(--muted-ink)]">{t("aiLoading.subtitle")}</p>
        </div>
      </div>

      <div className="space-y-3">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="relative overflow-hidden rounded-2xl bg-white p-4 shadow-[0_10px_28px_rgba(30,41,59,0.04)]"
          >
            <div className="h-4 w-2/3 rounded bg-black/5" />
            <div className="mt-3 h-3 w-full rounded bg-black/5" />
            <div className="mt-2 h-3 w-5/6 rounded bg-black/5" />
            <motion.div
              className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#FFE8C8]/80 to-transparent"
              animate={{ x: ["-120%", "220%"] }}
              transition={{
                repeat: Infinity,
                duration: 1.4,
                ease: "easeInOut",
                delay: index * 0.15,
              }}
            />
          </div>
        ))}
      </div>

      {timedOut ? (
        <button
          type="button"
          className="min-h-11 w-full rounded-full bg-[var(--primary-ink)] text-sm font-semibold text-white"
          data-testid="ai-retry"
          onClick={() => {
            setTimedOut(false);
            setRetryToken((value) => value + 1);
          }}
        >
          {t("aiLoading.retry")}
        </button>
      ) : null}
    </section>
  );
}
