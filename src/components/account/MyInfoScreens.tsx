"use client";

import { motion } from "framer-motion";
import { Bell, CalendarDays, FileText, History } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useI18n } from "@/hooks/useI18n";
import { useAppStore } from "@/store/useAppStore";

const shake = { x: [0, -8, 8, -6, 6, 0] };

export function MyInfoGateScreen() {
  const { t } = useI18n();
  const user = useAppStore((s) => s.user);
  const setScreen = useAppStore((s) => s.setScreen);
  const setMemberLockOpen = useAppStore((s) => s.setMemberLockOpen);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  useEffect(() => {
    if (user.authKind !== "member") {
      setMemberLockOpen(true);
      setScreen("lobby");
    }
  }, [user.authKind, setMemberLockOpen, setScreen]);

  if (user.authKind !== "member") {
    return null;
  }

  const verify = () => {
    if (password.trim().length < 4 && password.trim() !== "demo") {
      setError(t("myInfo.passwordMismatch"));
      setShakeKey((v) => v + 1);
      return;
    }
    setScreen("myInfo");
  };

  return (
    <section
      className="mx-auto max-w-md rounded-3xl bg-white p-6 shadow-[0_10px_28px_rgba(30,41,59,0.06)]"
      data-testid="screen-myInfoGate"
    >
      <h2 className="text-2xl font-semibold text-[var(--primary-ink)]">
        {t("myInfo.gateTitle")}
      </h2>
      <p className="mt-2 text-sm text-[var(--muted-ink)]">{t("myInfo.gateBody")}</p>
      <motion.div key={shakeKey} animate={error ? shake : undefined} className="mt-5">
        <input
          type="password"
          className="min-h-11 w-full rounded-2xl border border-black/10 bg-[var(--canvas)] px-3"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={t("auth.password")}
          data-testid="myinfo-password"
        />
        {error ? (
          <p className="mt-2 text-sm text-[#DC2626]" data-testid="myinfo-error">
            {error}
          </p>
        ) : null}
      </motion.div>
      <button
        type="button"
        className="mt-5 min-h-11 w-full rounded-full bg-[var(--primary-ink)] text-sm font-semibold text-white"
        data-testid="myinfo-unlock"
        onClick={verify}
      >
        {t("myInfo.unlock")}
      </button>
    </section>
  );
}

export function MyInfoScreen() {
  const { t, lang } = useI18n();
  const user = useAppStore((s) => s.user);
  const vault = useAppStore((s) => s.vault);
  const setVault = useAppStore((s) => s.setVault);
  const explorationHistory = useAppStore((s) => s.explorationHistory);
  const passportEntries = useAppStore((s) => s.passportEntries);
  const alarmPrefs = useAppStore((s) => s.alarmPrefs);
  const setAlarmPrefs = useAppStore((s) => s.setAlarmPrefs);
  const showToast = useAppStore((s) => s.showToast);
  const [tab, setTab] = useState<"vault" | "history" | "calendar">("vault");
  const [syncing, setSyncing] = useState(false);

  const monthLabel = useMemo(() => {
    return new Intl.DateTimeFormat(lang === "ja" ? "ja" : lang === "ko" ? "ko" : "en", {
      month: "long",
      year: "numeric",
    }).format(new Date());
  }, [lang]);

  useEffect(() => {
    const userId = user.id;
    if (!userId) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/api/vault?userId=${encodeURIComponent(userId)}`);
        const json = (await res.json()) as {
          vault?: {
            founder_bio?: string | null;
            corporate_info?: { text?: string } | string | null;
            resume_docs?: Array<{ id: string; name: string; type: string }>;
            alarm_prefs?: Partial<typeof alarmPrefs>;
          } | null;
        };
        if (cancelled || !json.vault) return;
        const corporate =
          typeof json.vault.corporate_info === "string"
            ? json.vault.corporate_info
            : (json.vault.corporate_info?.text ?? "");
        setVault({
          founderBio: json.vault.founder_bio ?? "",
          corporateInfo: corporate,
          resumeDocs: json.vault.resume_docs ?? [],
        });
        if (json.vault.alarm_prefs) {
          setAlarmPrefs(json.vault.alarm_prefs);
        }
      } catch {
        /* keep local vault */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user.id, setVault, setAlarmPrefs]);

  const saveVault = async () => {
    if (!user.id) return;
    setSyncing(true);
    try {
      const res = await fetch("/api/vault", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          founderBio: vault.founderBio,
          corporateInfo: vault.corporateInfo,
          resumeDocs: vault.resumeDocs,
          explorationHistory,
          calendarSchedules: passportEntries,
          alarmPrefs,
        }),
      });
      const json = (await res.json()) as { mode?: string };
      showToast(
        json.mode === "live" ? t("myInfo.savedCloud") : t("myInfo.syncFailed"),
      );
    } catch {
      showToast(t("myInfo.syncFailed"));
    } finally {
      setSyncing(false);
    }
  };

  const clearVault = async () => {
    if (!user.id) return;
    setSyncing(true);
    try {
      const res = await fetch("/api/vault", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id }),
      });
      const json = (await res.json()) as { mode?: string };
      setVault({ founderBio: "", corporateInfo: "", resumeDocs: [] });
      showToast(
        json.mode === "live" ? t("myInfo.clearedCloud") : t("myInfo.syncFailed"),
      );
    } catch {
      showToast(t("myInfo.syncFailed"));
    } finally {
      setSyncing(false);
    }
  };

  return (
    <section className="space-y-4" data-testid="screen-myInfo">
      <h2 className="text-2xl font-semibold text-[var(--primary-ink)]">
        {t("nav.myInfo")}
      </h2>
      <div className="flex gap-2">
        {(
          [
            ["vault", t("myInfo.tabVault"), FileText],
            ["history", t("myInfo.tabHistory"), History],
            ["calendar", t("myInfo.tabCalendar"), CalendarDays],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1 rounded-full text-xs font-semibold ${
              tab === id
                ? "bg-[var(--primary-ink)] text-white"
                : "bg-white text-[var(--primary-ink)]"
            }`}
            data-testid={`myinfo-tab-${id}`}
            onClick={() => setTab(id)}
          >
            <Icon size={14} />
            {label}
          </button>
        ))}
      </div>

      {tab === "vault" ? (
        <div className="space-y-3 rounded-3xl bg-white p-4 shadow-[0_10px_28px_rgba(30,41,59,0.06)]">
          <label className="block text-sm font-medium">
            {t("myInfo.founderBio")}
            <textarea
              className="mt-1 min-h-24 w-full rounded-2xl border border-black/10 bg-[var(--canvas)] p-3"
              value={vault.founderBio}
              onChange={(e) => setVault({ founderBio: e.target.value })}
              data-testid="vault-bio"
            />
          </label>
          <label className="block text-sm font-medium">
            {t("myInfo.corporateInfo")}
            <textarea
              className="mt-1 min-h-20 w-full rounded-2xl border border-black/10 bg-[var(--canvas)] p-3"
              value={vault.corporateInfo}
              onChange={(e) => setVault({ corporateInfo: e.target.value })}
            />
          </label>
          <button
            type="button"
            className="min-h-11 rounded-full bg-[var(--trust-emerald)] px-4 text-sm font-semibold text-white"
            onClick={() => {
              setVault({
                resumeDocs: [
                  ...vault.resumeDocs,
                  {
                    id: crypto.randomUUID(),
                    name: `resume-${vault.resumeDocs.length + 1}.pdf`,
                    type: "resume",
                  },
                ],
              });
              showToast(t("myInfo.docAdded"));
            }}
          >
            {t("myInfo.addResume")}
          </button>
          <ul className="space-y-1 text-sm text-[var(--muted-ink)]">
            {vault.resumeDocs.map((doc) => (
              <li key={doc.id}>• {doc.name}</li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              className="min-h-11 flex-1 rounded-full bg-[var(--primary-ink)] px-4 text-sm font-semibold text-white disabled:opacity-60"
              data-testid="vault-save"
              disabled={syncing || !user.id}
              onClick={() => void saveVault()}
            >
              {t("myInfo.saveCloud")}
            </button>
            <button
              type="button"
              className="min-h-11 flex-1 rounded-full border border-[#DC2626]/40 px-4 text-sm font-semibold text-[#DC2626] disabled:opacity-60"
              data-testid="vault-clear"
              disabled={syncing || !user.id}
              onClick={() => void clearVault()}
            >
              {t("myInfo.clearCloud")}
            </button>
          </div>
        </div>
      ) : null}

      {tab === "history" ? (
        <div className="space-y-2 rounded-3xl bg-white p-4 shadow-[0_10px_28px_rgba(30,41,59,0.06)]">
          {explorationHistory.map((item) => (
            <div key={item.id} className="rounded-2xl bg-[var(--canvas)] p-3 text-sm">
              <p className="font-semibold text-[var(--primary-ink)]">{item.label}</p>
              <p className="text-xs text-[var(--muted-ink)]">
                {item.kind} · {new Date(item.at).toLocaleString()}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      {tab === "calendar" ? (
        <div className="space-y-3 rounded-3xl bg-white p-4 shadow-[0_10px_28px_rgba(30,41,59,0.06)]">
          <p className="font-semibold text-[var(--primary-ink)]">{monthLabel}</p>
          <div className="space-y-2">
            {passportEntries.length === 0 ? (
              <p className="text-sm text-[var(--muted-ink)]">{t("myInfo.noSchedules")}</p>
            ) : (
              passportEntries.map((entry) => (
                <div key={entry.grantId} className="rounded-2xl bg-[var(--canvas)] p-3 text-sm">
                  <p className="font-semibold">
                    {lang === "ja"
                      ? entry.titleJa
                      : lang === "ko"
                        ? entry.titleKo
                        : entry.titleEn}
                  </p>
                  <p className="text-xs text-[var(--muted-ink)]">
                    {new Date(entry.deadlineAt).toLocaleString("en-GB", {
                      timeZone: "Asia/Tokyo",
                    })}{" "}
                    JST
                  </p>
                </div>
              ))
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["d7", "D-7"],
                ["d3", "D-3"],
                ["d1", "D-1"],
                ["h3", "3h"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full text-sm font-semibold ${
                  alarmPrefs[key]
                    ? "bg-[var(--stamp-gold)]/15 text-[var(--stamp-gold)]"
                    : "bg-[var(--canvas)] text-[var(--muted-ink)]"
                }`}
                onClick={() => setAlarmPrefs({ [key]: !alarmPrefs[key] })}
              >
                <Bell size={14} />
                {label}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
