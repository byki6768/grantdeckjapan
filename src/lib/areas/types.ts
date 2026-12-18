/** Wave-1 Kanto prefectures. Shared hub table remains `tokyo_areas`. */
export type PrefectureCode = "TOKYO" | "KANAGAWA" | "CHIBA" | "SAITAMA";

export type TopicKey =
  | "support"
  | "investment"
  | "hiring"
  | "business"
  | "subsidy"
  | "contest";

export const WAVE1_PREFECTURES: PrefectureCode[] = [
  "TOKYO",
  "KANAGAWA",
  "CHIBA",
  "SAITAMA",
];

/** @deprecated Wave-1 allowlist — Phase-2 uses all picker_visible Kanto cities from hub. */
export const WAVE1_CITY_CODES = [
  "Yokohama-shi",
  "Kawasaki-shi",
  "Chiba-shi",
  "Saitama-shi",
] as const;

/** Priority Wave-2 city codes for gap-fill crawl sources (subset of picker_visible). */
export const WAVE2_PRIORITY_CITY_CODES = [
  "Sagamihara-shi",
  "Yokosuka-shi",
  "Fujisawa-shi",
  "Funabashi-shi",
  "Matsudo-shi",
  "Kashiwa-shi",
  "Ichikawa-shi",
  "Kawaguchi-shi",
  "Kawagoe-shi",
  "Tokorozawa-shi",
  "Koshigaya-shi",
] as const;

export interface AreaRow {
  code: string;
  prefectureCode: PrefectureCode;
  areaType: string;
  nameJa: string;
  nameEn: string;
  nameKo: string;
  pickerVisible: boolean;
}

export const PREFECTURE_LABELS: Record<
  PrefectureCode,
  { ja: string; en: string; ko: string }
> = {
  TOKYO: { ja: "東京都", en: "Tokyo", ko: "도쿄도" },
  KANAGAWA: { ja: "神奈川県", en: "Kanagawa", ko: "가나가와현" },
  CHIBA: { ja: "千葉県", en: "Chiba", ko: "치바현" },
  SAITAMA: { ja: "埼玉県", en: "Saitama", ko: "사이타마현" },
};
