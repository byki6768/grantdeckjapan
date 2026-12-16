import {
  filterMockGrants,
  type DeadlineFilter,
  type MockGrant,
} from "@/lib/grants/mockGrants";
import { mapDbGrantToMock, type DbGrantRow } from "@/lib/grants/mapDbGrant";
import type { WalletCardId } from "@/lib/lobby/walletCards";
import {
  getSupabaseAnonServerClient,
  getSupabaseServiceClient,
} from "@/lib/supabase/server";

export interface QuestMatchInput {
  category: WalletCardId | null;
  readiness: number;
  deadlineFilter: DeadlineFilter;
  nationwide: boolean;
  tokyoAreaCode: string | null;
  foreignerFocus: boolean;
  lang: "ja" | "en" | "ko";
}

async function loadLiveGrants(
  input: QuestMatchInput,
): Promise<MockGrant[] | null> {
  const client = getSupabaseServiceClient() ?? getSupabaseAnonServerClient();
  if (!client) return null;

  let query = client
    .from("grants")
    .select(
      "id,category_key,grant_kind,title_ja,title_en,title_ko,agency_name_ja,agency_name_en,agency_name_ko,max_amount_jpy,foreigner_eligible,application_deadline_at,status,summary_ja,summary_en,summary_ko,eligibility_quote_ja,deadline_quote_ja,official_portal_url,checklist_template",
    )
    .in("status", ["open", "upcoming"])
    .order("application_deadline_at", { ascending: true })
    .limit(40);

  if (input.category && input.category !== "gacha") {
    query = query.eq("category_key", input.category);
  }
  if (input.foreignerFocus) {
    query = query.eq("foreigner_eligible", true);
  }
  if (!input.nationwide && input.tokyoAreaCode) {
    query = query.or(
      `nationwide.eq.true,tokyo_area_code.eq.${input.tokyoAreaCode}`,
    );
  }

  const { data, error } = await query;
  if (error || !data?.length) return null;
  return (data as DbGrantRow[]).map(mapDbGrantToMock);
}

function localRank(grants: MockGrant[], input: QuestMatchInput): MockGrant[] {
  const now = Date.now();
  return [...grants]
    .map((grant) => {
      let score = 50;
      if (input.category && grant.category === input.category) score += 20;
      if (input.foreignerFocus && grant.foreignerEligible) score += 15;
      if (input.readiness < 40 && grant.maxAmountJpy <= 3_000_000) score += 10;
      if (input.readiness >= 70 && grant.maxAmountJpy >= 3_000_000) score += 8;
      const days =
        (new Date(grant.deadlineAt).getTime() - now) / (1000 * 60 * 60 * 24);
      if (input.deadlineFilter === "d7" && days <= 7) score += 12;
      if (input.deadlineFilter === "month" && days <= 31) score += 8;
      return { grant, score };
    })
    .sort((a, b) => b.score - a.score)
    .map((row) => row.grant)
    .slice(0, 12);
}

export async function matchGrantsLocally(input: QuestMatchInput) {
  const live = await loadLiveGrants(input);
  const base =
    live ??
    filterMockGrants({
      category: input.category,
      readiness: input.readiness,
      deadlineFilter: input.deadlineFilter,
    });
  const ranked = localRank(base.length ? base : filterMockGrants({
    category: null,
    readiness: input.readiness,
    deadlineFilter: "ai",
  }), input);
  return {
    grants: ranked,
    mode: live ? ("live" as const) : ("mock" as const),
  };
}

export function checklistForLang(lang: "ja" | "en" | "ko") {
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
}
