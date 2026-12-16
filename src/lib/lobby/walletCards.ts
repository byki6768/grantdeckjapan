export type WalletCardId =
  | "gacha"
  | "startup"
  | "it_dx"
  | "foreigner"
  | "tokyo_local"
  | "contest"
  | "employment";

export interface WalletCardDef {
  id: WalletCardId;
  order: number;
  titleKey: string;
  subtitleJa: string;
  gradientFrom: string;
  gradientTo: string;
  seal: string;
  isGacha?: boolean;
}

export const DEFAULT_CARD_ORDER: WalletCardId[] = [
  "gacha",
  "startup",
  "it_dx",
  "foreigner",
  "tokyo_local",
  "contest",
  "employment",
];

export const WALLET_CARDS: Record<WalletCardId, WalletCardDef> = {
  gacha: {
    id: "gacha",
    order: 1,
    titleKey: "lobby.card01",
    subtitleJa: "AI隠し公募",
    gradientFrom: "#1E3A8A",
    gradientTo: "#0F172A",
    seal: "ROULETTE",
    isGacha: true,
  },
  startup: {
    id: "startup",
    order: 2,
    titleKey: "lobby.card02",
    subtitleJa: "創業補助金",
    gradientFrom: "#0D9488",
    gradientTo: "#0F766E",
    seal: "STARTUP",
  },
  it_dx: {
    id: "it_dx",
    order: 3,
    titleKey: "lobby.card03",
    subtitleJa: "IT導入補助金",
    gradientFrom: "#2563EB",
    gradientTo: "#1D4ED8",
    seal: "IT / DX",
  },
  foreigner: {
    id: "foreigner",
    order: 4,
    titleKey: "lobby.card04",
    subtitleJa: "JETRO / 渋谷",
    gradientFrom: "#D97706",
    gradientTo: "#B45309",
    seal: "GLOBAL",
  },
  tokyo_local: {
    id: "tokyo_local",
    order: 5,
    titleKey: "lobby.card05",
    subtitleJa: "東京49地域",
    gradientFrom: "#4F46E5",
    gradientTo: "#3730A3",
    seal: "TOKYO 49",
  },
  contest: {
    id: "contest",
    order: 6,
    titleKey: "lobby.card06",
    subtitleJa: "公募・ピッチ",
    gradientFrom: "#E11D48",
    gradientTo: "#BE123C",
    seal: "PITCH",
  },
  employment: {
    id: "employment",
    order: 7,
    titleKey: "lobby.card07",
    subtitleJa: "雇用・人材助成金",
    gradientFrom: "#059669",
    gradientTo: "#047857",
    seal: "HR GRANT",
  },
};

export const GACHA_POOL: WalletCardId[] = DEFAULT_CARD_ORDER.filter(
  (id) => id !== "gacha",
);
