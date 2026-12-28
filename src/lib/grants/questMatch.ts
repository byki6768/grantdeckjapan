import { topicsForCard } from "@/lib/areas/topics";
import type { PrefectureCode } from "@/lib/areas/types";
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
  prefectureCode: PrefectureCode | null;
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
      "id,category_key,grant_kind,title_ja,title_en,title_ko,agency_name_ja,agency_name_en,agency_name_ko,max_amount_jpy,foreigner_eligible,application_deadline_at,status,summary_ja,summary_en,summary_ko,eligibility_quote_ja,deadline_quote_ja,official_portal_url,checklist_template,prefecture_code,tokyo_area_code,nationwide,topic_keys",
    )
    .in("status", ["open", "upcoming"])
    .order("application_deadline_at", { ascending: true })
    .limit(60);

  if (input.category && input.category !== "gacha") {
    // Prefer category match; topic overlap is applied in localRank
    query = query.eq("category_key", input.category);
  }
  if (input.foreignerFocus) {
    query = query.eq("foreigner_eligible", true);
  }

  if (!input.nationwide) {
    const parts: string[] = ["nationwide.eq.true"];
    if (input.tokyoAreaCode) {
      parts.push(`tokyo_area_code.eq.${input.tokyoAreaCode}`);
    }
    if (input.prefectureCode) {
      parts.push(`prefecture_code.eq.${input.prefectureCode}`);
    }
    query = query.or(parts.join(","));
  }

  const { data, error } = await query;
  if (error || !data?.length) {
    // Soft fallback: category filter may be too strict for sparse Kanto seeds
    if (input.category && input.category !== "gacha") {
      return loadLiveGrants({ ...input, category: null });
    }
    return null;
  }
  return (data as DbGrantRow[]).map(mapDbGrantToMock);
}

function localRank(grants: MockGrant[], input: QuestMatchInput): MockGrant[] {
  const now = Date.now();
  const topics = new Set(topicsForCard(input.category));
  return [...grants]
    .map((grant) => {
      let score = 50;
      if (input.category && grant.category === input.category) score += 20;
      if (input.category === "jobs") {
        if (grant.topicKeys?.includes("hiring")) score += 18;
        if (grant.category === "employment") score += 8;
        const blob = `${grant.titleJa}${grant.summaryJa}`;
        if (
          blob.includes("説明会") ||
          blob.includes("フェア") ||
          blob.includes("Fair") ||
          blob.includes("Expo") ||
          blob.includes("박람") ||
          blob.includes("설명회")
        ) {
          score += 12;
        }
      }
      if (input.foreignerFocus && grant.foreignerEligible) score += 15;
      if (
        input.category !== "jobs" &&
        input.readiness < 40 &&
        grant.maxAmountJpy <= 3_000_000
      ) {
        score += 10;
      }
      if (input.readiness >= 70 && grant.maxAmountJpy >= 3_000_000) score += 8;
      if (
        !input.nationwide &&
        input.prefectureCode &&
        grant.prefectureCode === input.prefectureCode
      ) {
        score += 18;
      }
      if (
        !input.nationwide &&
        input.tokyoAreaCode &&
        grant.tokyoAreaCode === input.tokyoAreaCode
      ) {
        score += 22;
      }
      if (topics.size && grant.topicKeys?.some((t) => topics.has(t))) {
        score += 12;
      }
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
  // Jobs are served from the dedicated jobs table via /api/jobs.
  if (input.category === "jobs") {
    return { grants: [] as MockGrant[], mode: "live" as const };
  }
  const live = await loadLiveGrants(input);
  const base =
    live ??
    filterMockGrants({
      category: input.category,
      readiness: input.readiness,
      deadlineFilter: input.deadlineFilter,
      prefectureCode: input.prefectureCode,
    });
  const ranked = localRank(
    base.length
      ? base
      : filterMockGrants({
          category: null,
          readiness: input.readiness,
          deadlineFilter: "ai",
          prefectureCode: input.prefectureCode,
        }),
    input,
  );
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
