"use client";

import { useEffect } from "react";
import { useI18n } from "@/hooks/useI18n";
import {
  effectiveQuestCategory,
  resolveEligibilityProfile,
  type EligibilityFlipDef,
} from "@/lib/eligibility/profilesByCategory";
import {
  hydrateProfileTraits,
  useAppStore,
  type AiQuestIntent,
  type ProfileTraits,
} from "@/store/useAppStore";

function FlipCard({
  labelFront,
  labelBack,
  flipped,
  onFlip,
}: {
  labelFront: string;
  labelBack: string;
  flipped: boolean;
  onFlip: () => void;
}) {
  return (
    <button
      type="button"
      className="h-36 w-full [perspective:1000px]"
      onClick={onFlip}
      data-testid="flip-card"
    >
      <div
        className="relative h-full w-full transition-transform duration-500 [transform-style:preserve-3d]"
        style={{ transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)" }}
      >
        <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-white p-4 text-center text-base font-semibold text-[var(--primary-ink)] shadow-[0_10px_28px_rgba(30,41,59,0.06)] [backface-visibility:hidden]">
          {labelFront}
        </div>
        <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-[var(--mint-trust)] p-4 text-center text-base font-semibold text-[var(--primary-ink)] shadow-[0_10px_28px_rgba(30,41,59,0.06)] [backface-visibility:hidden] [transform:rotateY(180deg)]">
          {labelBack}
        </div>
      </div>
    </button>
  );
}

const AI_INTENTS: Array<{
  id: AiQuestIntent;
  titleKey: string;
  bodyKey: string;
}> = [
  {
    id: "hiring",
    titleKey: "eligibility.aiIntent.hiringTitle",
    bodyKey: "eligibility.aiIntent.hiringBody",
  },
  {
    id: "seeking",
    titleKey: "eligibility.aiIntent.seekingTitle",
    bodyKey: "eligibility.aiIntent.seekingBody",
  },
  {
    id: "business",
    titleKey: "eligibility.aiIntent.businessTitle",
    bodyKey: "eligibility.aiIntent.businessBody",
  },
];

export function EligibilityFlipScreen() {
  const { t } = useI18n();
  const traits = useAppStore((s) => s.profileTraits);
  const setProfileTraits = useAppStore((s) => s.setProfileTraits);
  const selectedCategory = useAppStore((s) => s.selectedCategory);
  const aiQuestIntent = useAppStore((s) => s.aiQuestIntent);
  const setAiQuestIntent = useAppStore((s) => s.setAiQuestIntent);
  const setScreen = useAppStore((s) => s.setScreen);
  const showToast = useAppStore((s) => s.showToast);

  useEffect(() => {
    hydrateProfileTraits();
  }, []);

  // Non-AI cards must never keep a leftover AI intent from a prior run.
  useEffect(() => {
    if (selectedCategory !== "gacha" && aiQuestIntent) {
      setAiQuestIntent(null);
    }
  }, [selectedCategory, aiQuestIntent, setAiQuestIntent]);

  // No card selected → bounce home (avoids legacy generic profile).
  useEffect(() => {
    if (!selectedCategory) {
      setScreen("lobby");
    }
  }, [selectedCategory, setScreen]);

  const needsAiIntent = selectedCategory === "gacha" && !aiQuestIntent;
  const profile = resolveEligibilityProfile(selectedCategory, aiQuestIntent);

  const onFlip = (def: EligibilityFlipDef) => {
    const flipped = traits[def.key] === def.back.value;
    setProfileTraits({
      [def.key]: flipped ? def.front.value : def.back.value,
    } as Partial<ProfileTraits>);
  };

  if (needsAiIntent) {
    return (
      <section className="space-y-4" data-testid="screen-eligibilityFlip">
        <div>
          <h2 className="text-2xl font-semibold text-[var(--primary-ink)]">
            {t("eligibility.aiIntent.title")}
          </h2>
          <p className="mt-1 text-sm text-[var(--muted-ink)]">
            {t("eligibility.aiIntent.subtitle")}
          </p>
        </div>

        <div className="grid gap-3">
          {AI_INTENTS.map((intent) => (
            <button
              key={intent.id}
              type="button"
              className="min-h-[5.5rem] rounded-2xl border border-black/5 bg-white p-4 text-left shadow-[0_10px_28px_rgba(30,41,59,0.06)] transition hover:border-[var(--trust-emerald)]/40"
              data-testid={`ai-intent-${intent.id}`}
              onClick={() => {
                setAiQuestIntent(intent.id);
                if (intent.id === "hiring") {
                  setProfileTraits({ laborSide: "hiring" });
                } else if (intent.id === "seeking") {
                  setProfileTraits({ laborSide: "seeking" });
                }
              }}
            >
              <p className="text-base font-semibold text-[var(--primary-ink)]">
                {t(intent.titleKey)}
              </p>
              <p className="mt-1 text-sm text-[var(--muted-ink)]">
                {t(intent.bodyKey)}
              </p>
            </button>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4" data-testid="screen-eligibilityFlip">
      <div>
        <h2 className="text-2xl font-semibold break-words text-[var(--primary-ink)]">
          {t(profile.titleKey)}
        </h2>
        <p className="mt-1 text-sm break-words text-[var(--muted-ink)]">
          {t(profile.subtitleKey)}
        </p>
        {selectedCategory === "gacha" && aiQuestIntent ? (
          <button
            type="button"
            className="mt-2 text-xs font-semibold text-[var(--trust-emerald)] underline-offset-2 hover:underline"
            data-testid="ai-intent-back"
            onClick={() => setAiQuestIntent(null)}
          >
            {t("eligibility.aiIntent.change")}
          </button>
        ) : null}
      </div>

      <div
        className="grid gap-3 sm:grid-cols-2"
        data-eligibility-category={selectedCategory ?? ""}
        data-eligibility-intent={aiQuestIntent ?? ""}
      >
        {profile.flips.map((card) => {
          const flipped = traits[card.key] === card.back.value;
          return (
            <FlipCard
              key={`${selectedCategory}-${aiQuestIntent}-${card.key}-${card.front.labelKey}`}
              labelFront={t(card.front.labelKey)}
              labelBack={t(card.back.labelKey)}
              flipped={flipped}
              onFlip={() => onFlip(card)}
            />
          );
        })}
      </div>

      <button
        type="button"
        className="min-h-11 w-full rounded-full bg-[var(--trust-emerald)] text-sm font-semibold text-white"
        data-testid="eligibility-continue"
        onClick={() => {
          showToast(t("eligibility.saved"));
          const isJobs = effectiveQuestCategory(selectedCategory, aiQuestIntent) === "jobs";
          setScreen(isJobs ? "jobs" : "readinessDial");
        }}
      >
        {t("common.continue")}
      </button>
    </section>
  );
}
