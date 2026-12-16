"use client";

import { useEffect } from "react";
import { useI18n } from "@/hooks/useI18n";
import {
  hydrateProfileTraits,
  useAppStore,
  type ProfileTraits,
} from "@/store/useAppStore";

type TraitKey = keyof ProfileTraits;

const CARDS: Array<{
  key: TraitKey;
  front: { value: ProfileTraits[TraitKey]; labelKey: string };
  back: { value: ProfileTraits[TraitKey]; labelKey: string };
}> = [
  {
    key: "entity",
    front: { value: "corporation", labelKey: "eligibility.corporation" },
    back: { value: "sole", labelKey: "eligibility.sole" },
  },
  {
    key: "residency",
    front: { value: "japan", labelKey: "eligibility.japan" },
    back: { value: "overseas", labelKey: "eligibility.overseas" },
  },
  {
    key: "tenure",
    front: { value: "under3", labelKey: "eligibility.under3" },
    back: { value: "over3", labelKey: "eligibility.over3" },
  },
  {
    key: "scale",
    front: { value: "solo", labelKey: "eligibility.solo" },
    back: { value: "team", labelKey: "eligibility.team" },
  },
];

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

export function EligibilityFlipScreen() {
  const { t } = useI18n();
  const traits = useAppStore((s) => s.profileTraits);
  const setProfileTraits = useAppStore((s) => s.setProfileTraits);
  const setScreen = useAppStore((s) => s.setScreen);
  const showToast = useAppStore((s) => s.showToast);

  useEffect(() => {
    hydrateProfileTraits();
  }, []);

  return (
    <section className="space-y-4" data-testid="screen-eligibilityFlip">
      <div>
        <h2 className="text-2xl font-semibold text-[var(--primary-ink)]">
          {t("eligibility.title")}
        </h2>
        <p className="mt-1 text-sm text-[var(--muted-ink)]">
          {t("eligibility.subtitle")}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {CARDS.map((card) => {
          const flipped = traits[card.key] === card.back.value;
          return (
            <FlipCard
              key={card.key}
              labelFront={t(card.front.labelKey)}
              labelBack={t(card.back.labelKey)}
              flipped={flipped}
              onFlip={() => {
                setProfileTraits({
                  [card.key]: flipped ? card.front.value : card.back.value,
                } as Partial<ProfileTraits>);
              }}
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
          setScreen("readinessDial");
        }}
      >
        {t("common.continue")}
      </button>
    </section>
  );
}
