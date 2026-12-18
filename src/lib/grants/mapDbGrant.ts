import type { TopicKey } from "@/lib/areas/types";
import type { MockGrant, GrantKind } from "@/lib/grants/mockGrants";
import type { WalletCardId } from "@/lib/lobby/walletCards";

export interface DbGrantRow {
  id: string;
  category_key: string;
  grant_kind: string;
  title_ja: string;
  title_en: string | null;
  title_ko: string | null;
  agency_name_ja: string | null;
  agency_name_en: string | null;
  agency_name_ko: string | null;
  max_amount_jpy: number | null;
  foreigner_eligible: boolean;
  application_deadline_at: string | null;
  status: string;
  summary_ja: string | null;
  summary_en: string | null;
  summary_ko: string | null;
  eligibility_quote_ja: string | null;
  deadline_quote_ja: string | null;
  official_portal_url: string | null;
  checklist_template?: unknown;
  prefecture_code?: string | null;
  tokyo_area_code?: string | null;
  nationwide?: boolean | null;
  topic_keys?: string[] | null;
}

const CATEGORIES: WalletCardId[] = [
  "startup",
  "it_dx",
  "foreigner",
  "tokyo_local",
  "contest",
  "employment",
  "jobs",
];

const TOPIC_SET = new Set<TopicKey>([
  "support",
  "investment",
  "hiring",
  "business",
  "subsidy",
  "contest",
]);

export function mapDbGrantToMock(row: DbGrantRow): MockGrant {
  const category = CATEGORIES.includes(row.category_key as WalletCardId)
    ? (row.category_key as WalletCardId)
    : row.category_key === "investment" || row.category_key === "business"
      ? "tokyo_local"
      : "startup";

  const kind: GrantKind =
    row.grant_kind === "contest"
      ? "contest"
      : row.grant_kind === "grant"
        ? "grant"
        : "subsidy";

  const topicKeys = (row.topic_keys ?? []).filter((t): t is TopicKey =>
    TOPIC_SET.has(t as TopicKey),
  );

  return {
    id: row.id,
    category,
    kind,
    titleJa: row.title_ja,
    titleEn: row.title_en || row.title_ja,
    titleKo: row.title_ko || row.title_ja,
    agencyJa: row.agency_name_ja || "—",
    agencyEn: row.agency_name_en || row.agency_name_ja || "—",
    agencyKo: row.agency_name_ko || row.agency_name_ja || "—",
    maxAmountJpy: Number(row.max_amount_jpy ?? 0),
    foreignerEligible: row.foreigner_eligible,
    deadlineAt:
      row.application_deadline_at ||
      new Date(Date.now() + 14 * 86400000).toISOString(),
    budgetExhausted: row.status === "budget_exhausted",
    summaryJa: row.summary_ja || "",
    summaryEn: row.summary_en || row.summary_ja || "",
    summaryKo: row.summary_ko || row.summary_ja || "",
    eligibilityQuoteJa: row.eligibility_quote_ja || "",
    deadlineQuoteJa: row.deadline_quote_ja || "",
    prefectureCode: row.prefecture_code ?? null,
    tokyoAreaCode: row.tokyo_area_code ?? null,
    nationwide: row.nationwide ?? true,
    topicKeys,
  };
}
