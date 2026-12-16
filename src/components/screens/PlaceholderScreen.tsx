"use client";

import { useI18n } from "@/hooks/useI18n";
import { useAppStore, type ScreenId } from "@/store/useAppStore";

const TITLE_KEYS: Partial<Record<ScreenId, string>> = {
  login: "auth.login",
  signup: "auth.signup",
  guestGate: "auth.guest",
  eligibilityFlip: "common.continue",
  myInfoGate: "nav.myInfo",
  myInfo: "nav.myInfo",
  myPage: "nav.myPage",
  grantPassport: "nav.grantPassport",
  badges: "nav.badges",
  systemStatus: "nav.systemStatus",
  animationLab: "nav.animationLab",
};

export function PlaceholderScreen({ screen }: { screen: ScreenId }) {
  const { t } = useI18n();
  const setScreen = useAppStore((s) => s.setScreen);
  const titleKey = TITLE_KEYS[screen] ?? "app.name";

  return (
    <section
      className="rounded-3xl bg-white p-6 shadow-[0_10px_28px_rgba(30,41,59,0.06)]"
      data-testid={`screen-${screen}`}
    >
      <p className="text-xs uppercase tracking-[0.16em] text-[var(--muted-ink)]">
        Coming in later steps
      </p>
      <h2 className="mt-2 text-2xl font-semibold text-[var(--primary-ink)]">
        {t(titleKey)}
      </h2>
      <button
        type="button"
        className="mt-6 min-h-11 rounded-full bg-[var(--primary-ink)] px-4 text-sm font-semibold text-white"
        onClick={() => setScreen("lobby")}
      >
        {t("nav.lobby")}
      </button>
    </section>
  );
}
