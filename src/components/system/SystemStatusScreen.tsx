"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/hooks/useI18n";
import { PREFECTURE_LABELS, type PrefectureCode } from "@/lib/areas/types";
import { MOCK_GRANTS } from "@/lib/grants/mockGrants";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

interface StatusData {
  activeGrants: number;
  budgetExhausted: number;
  sources: number;
  lastSync: string | null;
  mode: "live" | "mock";
  byPrefecture: Array<{ code: string; count: number }>;
  nextDue: Array<{ name: string; at: string | null }>;
}

export function SystemStatusScreen() {
  const { t, lang } = useI18n();
  const [data, setData] = useState<StatusData>({
    activeGrants: MOCK_GRANTS.filter((g) => !g.budgetExhausted).length,
    budgetExhausted: MOCK_GRANTS.filter((g) => g.budgetExhausted).length,
    sources: 0,
    lastSync: null,
    mode: "mock",
    byPrefecture: [],
    nextDue: [],
  });

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) return;

    void (async () => {
      const [grantsRes, sourcesRes, logsRes, dueRes] = await Promise.all([
        client
          .from("grants")
          .select("id,status,prefecture_code")
          .in("status", ["open", "upcoming", "budget_exhausted"]),
        client
          .from("crawl_sources")
          .select("id", { count: "exact" })
          .contains("target_apps", ["grantdeck"]),
        client
          .from("crawl_logs")
          .select("started_at")
          .eq("target_app", "grantdeck")
          .order("started_at", { ascending: false })
          .limit(1),
        client
          .from("crawl_sources")
          .select("name,next_crawl_at,tokyo_area_code,prefecture_code")
          .contains("target_apps", ["grantdeck"])
          .eq("is_active", true)
          .order("next_crawl_at", { ascending: true })
          .limit(8),
      ]);

      if (grantsRes.error && sourcesRes.error && logsRes.error) return;

      const rows = grantsRes.data ?? [];
      const prefCounts = new Map<string, number>();
      for (const row of rows) {
        if (row.status !== "open" && row.status !== "upcoming") continue;
        const key = row.prefecture_code || "NATIONWIDE";
        prefCounts.set(key, (prefCounts.get(key) ?? 0) + 1);
      }

      setData({
        activeGrants: rows.filter((row) => row.status === "open").length,
        budgetExhausted: rows.filter((row) => row.status === "budget_exhausted")
          .length,
        sources: sourcesRes.error ? 0 : (sourcesRes.count ?? 0),
        lastSync: logsRes.error
          ? null
          : (logsRes.data?.[0]?.started_at ?? null),
        mode: "live",
        byPrefecture: [...prefCounts.entries()].map(([code, count]) => ({
          code,
          count,
        })),
        nextDue: (dueRes.data ?? []).map((row) => ({
          name: row.name as string,
          at: (row.next_crawl_at as string | null) ?? null,
        })),
      });
    })();
  }, []);

  const prefName = (code: string) => {
    if (code === "NATIONWIDE") return t("readiness.nationwideOn");
    const labels = PREFECTURE_LABELS[code as PrefectureCode];
    if (!labels) return code;
    return lang === "ja" ? labels.ja : lang === "ko" ? labels.ko : labels.en;
  };

  return (
    <section className="space-y-4" data-testid="screen-systemStatus">
      <h2 className="text-2xl font-semibold text-[var(--primary-ink)]">
        {t("nav.systemStatus")}
      </h2>
      <p className="text-sm text-[var(--muted-ink)]">
        {data.mode === "live" ? t("status.live") : t("status.mock")} ·{" "}
        {t("status.retention")}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Kpi label={t("status.activeGrants")} value={String(data.activeGrants)} />
        <Kpi
          label={t("status.budgetExhausted")}
          value={String(data.budgetExhausted)}
        />
        <Kpi label={t("status.sources")} value={String(data.sources)} />
        <Kpi
          label={t("status.lastSync")}
          value={
            data.lastSync
              ? new Date(data.lastSync).toLocaleString()
              : t("status.never")
          }
        />
      </div>

      {data.byPrefecture.length ? (
        <div className="rounded-3xl bg-white p-4 shadow-[0_10px_28px_rgba(30,41,59,0.06)]">
          <p className="text-xs text-[var(--muted-ink)]">
            {t("status.byPrefecture")}
          </p>
          <ul className="mt-3 space-y-2 text-sm text-[var(--primary-ink)]">
            {data.byPrefecture.map((row) => (
              <li
                key={row.code}
                className="flex items-center justify-between gap-2"
              >
                <span>{prefName(row.code)}</span>
                <span className="font-semibold">{row.count}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {data.nextDue.length ? (
        <div className="rounded-3xl bg-white p-4 shadow-[0_10px_28px_rgba(30,41,59,0.06)]">
          <p className="text-xs text-[var(--muted-ink)]">{t("status.nextDue")}</p>
          <ul className="mt-3 space-y-2 text-sm text-[var(--primary-ink)]">
            {data.nextDue.map((row) => (
              <li
                key={`${row.name}-${row.at}`}
                className="flex items-center justify-between gap-2"
              >
                <span className="truncate">{row.name}</span>
                <span className="shrink-0 text-xs text-[var(--muted-ink)]">
                  {row.at ? new Date(row.at).toLocaleString() : "—"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-3xl bg-white p-4 shadow-[0_10px_28px_rgba(30,41,59,0.06)]">
      <p className="text-xs text-[var(--muted-ink)]">{label}</p>
      <p className="mt-2 text-xl font-semibold text-[var(--primary-ink)]">
        {value}
      </p>
    </div>
  );
}
