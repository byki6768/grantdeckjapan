"use client";

import { motion } from "framer-motion";
import { useI18n } from "@/hooks/useI18n";
import { useAppStore } from "@/store/useAppStore";

export function GrantPassportScreen() {
  const { t, lang } = useI18n();
  const user = useAppStore((s) => s.user);
  const passportEntries = useAppStore((s) => s.passportEntries);
  const xp = useAppStore((s) => s.xp);
  const level = useAppStore((s) => s.level);
  const togglePassportChecklist = useAppStore((s) => s.togglePassportChecklist);
  const removePassportEntry = useAppStore((s) => s.removePassportEntry);
  const showToast = useAppStore((s) => s.showToast);

  const removeEntry = async (grantId: string) => {
    removePassportEntry(grantId);
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        grantId,
      );
    if (!user.id || !isUuid) return;
    try {
      await fetch("/api/passport", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, grantId }),
      });
      showToast(t("passport.removed"));
    } catch {
      /* local removal already applied */
    }
  };

  return (
    <section className="min-w-0 space-y-4" data-testid="screen-grantPassport">
      <h2 className="text-2xl font-semibold break-words text-[var(--primary-ink)]">
        {t("nav.grantPassport")}
      </h2>
      <div className="rounded-3xl bg-white p-4 shadow-[0_10px_28px_rgba(30,41,59,0.06)]">
        <p className="text-sm text-[var(--muted-ink)]">
          {t("common.level")} {level}
        </p>
        <motion.div
          className="mt-2 h-3 overflow-hidden rounded-full bg-[var(--canvas)]"
          initial={false}
        >
          <motion.div
            className="h-full rounded-full bg-[var(--trust-emerald)]"
            animate={{ width: `${Math.min(100, (xp % 500) / 5)}%` }}
          />
        </motion.div>
        <p className="mt-2 text-sm font-semibold">{xp} XP</p>
      </div>

      {passportEntries.length === 0 ? (
        <p className="text-sm text-[var(--muted-ink)]">{t("passport.empty")}</p>
      ) : (
        passportEntries.map((entry) => (
          <details
            key={entry.grantId}
            className="min-w-0 rounded-3xl bg-white p-4 shadow-[0_10px_28px_rgba(30,41,59,0.06)]"
            open
          >
            <summary className="cursor-pointer break-words font-semibold text-[var(--primary-ink)]">
              {lang === "ja"
                ? entry.titleJa
                : lang === "ko"
                  ? entry.titleKo
                  : entry.titleEn}
              <span className="ml-2 inline-block text-xs text-[var(--stamp-gold)]">
                {entry.stampLabel}
              </span>
            </summary>
            <ul className="mt-3 space-y-2">
              {entry.checklist.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="min-h-11 w-full rounded-xl bg-[var(--canvas)] px-3 text-left text-sm"
                    onClick={() =>
                      togglePassportChecklist(entry.grantId, item.id)
                    }
                  >
                    {item.done ? "✓ " : "○ "}
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="mt-3 min-h-11 w-full rounded-full border border-[#DC2626]/30 text-sm font-semibold text-[#DC2626]"
              data-testid={`passport-remove-${entry.grantId}`}
              onClick={() => void removeEntry(entry.grantId)}
            >
              {t("passport.remove")}
            </button>
          </details>
        ))
      )}
    </section>
  );
}

export function BadgesScreen() {
  const { t } = useI18n();
  const badges = useAppStore((s) => s.badges);
  const catalog = [
    "Grant Seeker",
    "Grant Pioneer",
    "Neat Organizer",
    "Curious Founder",
  ];

  return (
    <section className="space-y-4" data-testid="screen-badges">
      <h2 className="text-2xl font-semibold text-[var(--primary-ink)]">
        {t("nav.badges")}
      </h2>
      <div className="grid grid-cols-2 gap-3">
        {catalog.map((badge) => {
          const owned = badges.includes(badge);
          return (
            <div
              key={badge}
              className={`rounded-3xl p-4 text-sm font-semibold ${
                owned
                  ? "bg-[var(--mint-trust)] text-[var(--primary-ink)]"
                  : "bg-white text-[var(--muted-ink)] opacity-60"
              }`}
              data-testid={`badge-${badge.replace(/\s+/g, "-").toLowerCase()}`}
            >
              {badge}
              <p className="mt-1 text-xs font-normal">
                {owned ? t("badges.unlocked") : t("badges.locked")}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
