export type WalletCardId =
  | "gacha"
  | "jobs"
  | "startup"
  | "it_dx"
  | "foreigner"
  | "contest"
  | "employment"
  /** Legacy DB / seed category — not shown in the lobby wallet. */
  | "tokyo_local";

export interface WalletCardDef {
  id: WalletCardId;
  order: number;
  titleKey: string;
  subtitleJa: string;
  subtitleEn: string;
  subtitleKo: string;
  gradientFrom: string;
  gradientTo: string;
  seal: string;
  isGacha?: boolean;
}

/** Visible lobby order: AI info → jobs → grant paths. */
export const DEFAULT_CARD_ORDER: WalletCardId[] = [
  "gacha",
  "jobs",
  "startup",
  "it_dx",
  "foreigner",
  "contest",
  "employment",
];

export const WALLET_CARDS: Record<
  Exclude<WalletCardId, "tokyo_local">,
  WalletCardDef
> = {
  gacha: {
    id: "gacha",
    order: 1,
    titleKey: "lobby.card01",
    subtitleJa: "AIが見つける支援情報",
    subtitleEn: "AI-curated support intel",
    subtitleKo: "AI가 찾아주는 지원 정보",
    gradientFrom: "#1E3A8A",
    gradientTo: "#0F172A",
    seal: "AI FIND",
    isGacha: true,
  },
  jobs: {
    id: "jobs",
    order: 2,
    titleKey: "lobby.cardJobs",
    subtitleJa: "企業・公務・インターン・アルバイト",
    subtitleEn: "Firms, public, intern, part-time",
    subtitleKo: "기업·공무·인턴·아르바이트",
    gradientFrom: "#0F766E",
    gradientTo: "#115E59",
    seal: "JOBS",
  },
  startup: {
    id: "startup",
    order: 3,
    titleKey: "lobby.card02",
    subtitleJa: "創業補助金",
    subtitleEn: "Startup subsidies",
    subtitleKo: "창업 보조금",
    gradientFrom: "#0D9488",
    gradientTo: "#0F766E",
    seal: "STARTUP",
  },
  it_dx: {
    id: "it_dx",
    order: 4,
    titleKey: "lobby.card03",
    subtitleJa: "IT導入補助金",
    subtitleEn: "IT / DX subsidies",
    subtitleKo: "IT 도입 보조금",
    gradientFrom: "#2563EB",
    gradientTo: "#1D4ED8",
    seal: "IT / DX",
  },
  foreigner: {
    id: "foreigner",
    order: 5,
    titleKey: "lobby.card04",
    subtitleJa: "JETRO / 渋谷",
    subtitleEn: "JETRO / Shibuya",
    subtitleKo: "JETRO / 시부야",
    gradientFrom: "#D97706",
    gradientTo: "#B45309",
    seal: "GLOBAL",
  },
  contest: {
    id: "contest",
    order: 6,
    titleKey: "lobby.card06",
    subtitleJa: "公募・ピッチ",
    subtitleEn: "Contests & pitch",
    subtitleKo: "공모·피치",
    gradientFrom: "#E11D48",
    gradientTo: "#BE123C",
    seal: "PITCH",
  },
  employment: {
    id: "employment",
    order: 7,
    titleKey: "lobby.card07",
    subtitleJa: "雇用・人材助成金",
    subtitleEn: "Hiring / training grants",
    subtitleKo: "고용·인재 조성금",
    gradientFrom: "#059669",
    gradientTo: "#047857",
    seal: "HR GRANT",
  },
};

export function getWalletCard(id: WalletCardId): WalletCardDef | null {
  if (id === "tokyo_local") return null;
  return WALLET_CARDS[id];
}

/** Drop removed cards, insert any new defaults, keep a stable lobby set. */
export function sanitizeCardOrder(order: WalletCardId[]): WalletCardId[] {
  const allowed = new Set(DEFAULT_CARD_ORDER);
  const kept = order.filter((id) => allowed.has(id));
  const missing = DEFAULT_CARD_ORDER.filter((id) => !kept.includes(id));
  if (!kept.length) return [...DEFAULT_CARD_ORDER];
  const merged = [...kept];
  for (const id of missing) {
    const at = DEFAULT_CARD_ORDER.indexOf(id);
    merged.splice(Math.min(at, merged.length), 0, id);
  }
  return merged;
}

export const GACHA_POOL: WalletCardId[] = DEFAULT_CARD_ORDER.filter(
  (id) => id !== "gacha",
);
