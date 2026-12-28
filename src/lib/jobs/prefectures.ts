/** All 47 prefectures, keyed by the codes written by bots/jobs-bot. */
const ROWS: Array<[string, string, string]> = [
  ["HOKKAIDO", "北海道", "홋카이도"],
  ["AOMORI", "青森県", "아오모리현"],
  ["IWATE", "岩手県", "이와테현"],
  ["MIYAGI", "宮城県", "미야기현"],
  ["AKITA", "秋田県", "아키타현"],
  ["YAMAGATA", "山形県", "야마가타현"],
  ["FUKUSHIMA", "福島県", "후쿠시마현"],
  ["IBARAKI", "茨城県", "이바라키현"],
  ["TOCHIGI", "栃木県", "도치기현"],
  ["GUNMA", "群馬県", "군마현"],
  ["SAITAMA", "埼玉県", "사이타마현"],
  ["CHIBA", "千葉県", "치바현"],
  ["TOKYO", "東京都", "도쿄도"],
  ["KANAGAWA", "神奈川県", "가나가와현"],
  ["NIIGATA", "新潟県", "니가타현"],
  ["TOYAMA", "富山県", "도야마현"],
  ["ISHIKAWA", "石川県", "이시카와현"],
  ["FUKUI", "福井県", "후쿠이현"],
  ["YAMANASHI", "山梨県", "야마나시현"],
  ["NAGANO", "長野県", "나가노현"],
  ["GIFU", "岐阜県", "기후현"],
  ["SHIZUOKA", "静岡県", "시즈오카현"],
  ["AICHI", "愛知県", "아이치현"],
  ["MIE", "三重県", "미에현"],
  ["SHIGA", "滋賀県", "시가현"],
  ["KYOTO", "京都府", "교토부"],
  ["OSAKA", "大阪府", "오사카부"],
  ["HYOGO", "兵庫県", "효고현"],
  ["NARA", "奈良県", "나라현"],
  ["WAKAYAMA", "和歌山県", "와카야마현"],
  ["TOTTORI", "鳥取県", "돗토리현"],
  ["SHIMANE", "島根県", "시마네현"],
  ["OKAYAMA", "岡山県", "오카야마현"],
  ["HIROSHIMA", "広島県", "히로시마현"],
  ["YAMAGUCHI", "山口県", "야마구치현"],
  ["TOKUSHIMA", "徳島県", "도쿠시마현"],
  ["KAGAWA", "香川県", "가가와현"],
  ["EHIME", "愛媛県", "에히메현"],
  ["KOCHI", "高知県", "고치현"],
  ["FUKUOKA", "福岡県", "후쿠오카현"],
  ["SAGA", "佐賀県", "사가현"],
  ["NAGASAKI", "長崎県", "나가사키현"],
  ["KUMAMOTO", "熊本県", "구마모토현"],
  ["OITA", "大分県", "오이타현"],
  ["MIYAZAKI", "宮崎県", "미야자키현"],
  ["KAGOSHIMA", "鹿児島県", "가고시마현"],
  ["OKINAWA", "沖縄県", "오키나와현"],
];

export const JOB_PREFECTURES: Record<string, { ja: string; en: string; ko: string }> =
  Object.fromEntries(
    ROWS.map(([code, ja, ko]) => [
      code,
      { ja, en: code.charAt(0) + code.slice(1).toLowerCase(), ko },
    ]),
  );

export const JOB_PREFECTURE_ORDER = ROWS.map(([code]) => code);

export function isJobPrefecture(code: string | null | undefined): code is string {
  return Boolean(code && Object.hasOwn(JOB_PREFECTURES, code));
}

export function prefectureLabel(code: string, lang: "ja" | "en" | "ko"): string {
  return JOB_PREFECTURES[code]?.[lang] ?? code;
}
