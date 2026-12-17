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

export const WAVE1_CITY_CODES = [
  "Yokohama-shi",
  "Kawasaki-shi",
  "Chiba-shi",
  "Saitama-shi",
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
