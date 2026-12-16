"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/hooks/useI18n";
import { MOCK_GRANTS } from "@/lib/grants/mockGrants";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

interface StatusData {
  activeGrants: number;
  budgetExhausted: number;
  sources: number;
  lastSync: string | null;
  mode: "live" | "mock";
}

export function SystemStatusScreen() {
  const { t } = useI18n();
  const [data, setData] = useState<StatusData>({
    activeGrants: MOCK_GRANTS.filter((g) => !g.budgetExhausted).length,
    budgetExhausted: MOCK_GRANTS.filter((g) => g.budgetExhausted).length,
    sources: 0,
    lastSync: null,
    mode: "mock",
  });

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) return;

    void (async () => {
      const [grantsRes, sourcesRes, logsRes] = await Promise.all([
        client.from("grants").select("id,status", { count: "exact" }),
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
      ]);

      const anyLive =
        !grantsRes.error || !sourcesRes.error || !logsRes.error;
      if (!anyLive) return;

      setData({
        activeGrants: grantsRes.error
          ? MOCK_GRANTS.filter((g) => !g.budgetExhausted).length
          : (grantsRes.data?.filter((row) => row.status === "open").length ??
            0),
        budgetExhausted: grantsRes.error
          ? MOCK_GRANTS.filter((g) => g.budgetExhausted).length
          : (grantsRes.data?.filter((row) => row.status === "budget_exhausted")
              .length ?? 0),
        sources: sourcesRes.error ? 0 : (sourcesRes.count ?? 0),
        lastSync: logsRes.error
          ? null
          : (logsRes.data?.[0]?.started_at ?? null),
        mode: "live",
      });
    })();
  }, []);

  return (
    <section className="space-y-4" data-testid="screen-systemStatus">
      <h2 className="text-2xl font-semibold text-[var(--primary-ink)]">
        {t("nav.systemStatus")}
      </h2>
      <p className="text-sm text-[var(--muted-ink)]">
        {data.mode === "live" ? t("status.live") : t("status.mock")}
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
    </section>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-3xl bg-white p-4 shadow-[0_10px_28px_rgba(30,41,59,0.06)]">
      <p className="text-xs text-[var(--muted-ink)]">{label}</p>
      <p className="mt-2 text-xl font-semibold text-[var(--primary-ink)]">{value}</p>
    </div>
  );
}
