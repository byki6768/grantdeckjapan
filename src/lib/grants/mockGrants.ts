import type { PrefectureCode, TopicKey } from "@/lib/areas/types";
import type { WalletCardId } from "@/lib/lobby/walletCards";

export type GrantKind = "subsidy" | "grant" | "contest";

export interface MockGrant {
  id: string;
  category: WalletCardId;
  kind: GrantKind;
  titleJa: string;
  titleEn: string;
  titleKo: string;
  agencyJa: string;
  agencyEn: string;
  agencyKo: string;
  maxAmountJpy: number;
  foreignerEligible: boolean;
  deadlineAt: string;
  budgetExhausted?: boolean;
  summaryJa: string;
  summaryEn: string;
  summaryKo: string;
  eligibilityQuoteJa: string;
  deadlineQuoteJa: string;
  prefectureCode?: string | null;
  tokyoAreaCode?: string | null;
  nationwide?: boolean;
  topicKeys?: TopicKey[];
}

function daysFromNow(days: number, hour = 17, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export const MOCK_GRANTS: MockGrant[] = [
  {
    id: "jgrants-startup-2026",
    category: "startup",
    kind: "subsidy",
    titleJa: "創業補助金（J-Grants）",
    titleEn: "Startup Subsidy (J-Grants)",
    titleKo: "창업 보조금 (J-Grants)",
    agencyJa: "中小企業庁 / J-Grants",
    agencyEn: "SME Agency / J-Grants",
    agencyKo: "중소기업청 / J-Grants",
    maxAmountJpy: 5_000_000,
    foreignerEligible: true,
    deadlineAt: daysFromNow(12, 17, 0),
    summaryJa: "創業後間もない事業者向けの設備・販路開拓支援。",
    summaryEn: "Support for equipment and market development for early founders.",
    summaryKo: "창업 초기 사업자를 위한 설비·판로 개척 지원.",
    eligibilityQuoteJa:
      "「日本国内で創業する個人事業主又は会社」であることが応募要件です。",
    deadlineQuoteJa: "「応募締切：公募終了日の17時まで（必着）」",
  },
  {
    id: "it-dx-adoption",
    category: "it_dx",
    kind: "subsidy",
    titleJa: "IT導入補助金 通常枠",
    titleEn: "IT Introduction Subsidy",
    titleKo: "IT 도입 보조금 일반형",
    agencyJa: "ミラサポplus",
    agencyEn: "Mirasapo Plus",
    agencyKo: "미라사포 플러스",
    maxAmountJpy: 4_500_000,
    foreignerEligible: false,
    deadlineAt: daysFromNow(5, 15, 0),
    summaryJa: "ソフトウェア・クラウド導入費用の一部を補助。",
    summaryEn: "Partial subsidy for software and cloud adoption costs.",
    summaryKo: "소프트웨어·클라우드 도입 비용 일부 보조.",
    eligibilityQuoteJa: "「中小企業・小規模事業者であること」",
    deadlineQuoteJa: "「交付申請の締切は各回の締切日時を参照」",
  },
  {
    id: "jetro-foreigner",
    category: "foreigner",
    kind: "grant",
    titleJa: "JETRO 対日投資・スタートアップ支援",
    titleEn: "JETRO Inbound Startup Support",
    titleKo: "JETRO 대일 투자·스타트업 지원",
    agencyJa: "JETRO",
    agencyEn: "JETRO",
    agencyKo: "JETRO",
    maxAmountJpy: 3_000_000,
    foreignerEligible: true,
    deadlineAt: daysFromNow(40, 12, 0),
    summaryJa: "海外法人・外国人起業家向けの相談・助成メニュー。",
    summaryEn: "Advisory and grant menu for overseas entities and foreign founders.",
    summaryKo: "해외법인·외국인 창업가 대상 상담·조성 메뉴.",
    eligibilityQuoteJa: "「外国籍の起業家又は海外法人の日本進出準備」",
    deadlineQuoteJa: "「随時受付（予算上限に達し次第終了）」",
  },
  {
    id: "shibuya-startup",
    category: "contest",
    kind: "contest",
    titleJa: "Shibuya Startup Support Pitch",
    titleEn: "Shibuya Startup Support Pitch",
    titleKo: "시부야 스타트업 서포트 피치",
    agencyJa: "渋谷区",
    agencyEn: "Shibuya City",
    agencyKo: "시부야구",
    maxAmountJpy: 1_000_000,
    foreignerEligible: true,
    deadlineAt: daysFromNow(21, 18, 30),
    summaryJa: "ピッチ審査型の賞金・伴走支援プログラム。",
    summaryEn: "Pitch-based prize and mentoring program.",
    summaryKo: "피치 심사형 상금·동행 지원 프로그램.",
    eligibilityQuoteJa: "「渋谷区内での事業展開を計画していること」",
    deadlineQuoteJa: "「エントリー締切：当日18:30 JST」",
  },
  {
    id: "tokyo-ward-local",
    category: "tokyo_local",
    kind: "subsidy",
    titleJa: "東京都 創業助成事業",
    titleEn: "Tokyo Metropolitan Startup Grant",
    titleKo: "도쿄도 창업 조성 사업",
    agencyJa: "東京都産業労働局",
    agencyEn: "Tokyo Metropolitan Government",
    agencyKo: "도쿄도 산업노동국",
    maxAmountJpy: 4_000_000,
    foreignerEligible: true,
    deadlineAt: daysFromNow(2, 17, 0),
    summaryJa: "都内創業者向けの家賃・設備費等の助成。",
    summaryEn: "Rent and equipment support for Tokyo founders.",
    summaryKo: "도내 창업자 대상 임대료·설비비 등 조성.",
    eligibilityQuoteJa: "「都内で創業する又は創業後5年未満」",
    deadlineQuoteJa: "「電子申請は締切日17時まで」",
    prefectureCode: "TOKYO",
    nationwide: false,
    topicKeys: ["support", "business", "subsidy"],
  },
  {
    id: "yokohama-startup-support",
    category: "tokyo_local",
    kind: "subsidy",
    titleJa: "横浜市 創業支援・経営相談",
    titleEn: "Yokohama Startup / Business Support",
    titleKo: "요코하마시 창업·경영 지원",
    agencyJa: "横浜市経済局",
    agencyEn: "City of Yokohama",
    agencyKo: "요코하마시 경제국",
    maxAmountJpy: 2_500_000,
    foreignerEligible: true,
    deadlineAt: daysFromNow(35, 17, 0),
    summaryJa: "市内創業・中小企業向けの相談窓口と補助メニュー案内。",
    summaryEn: "Consultation desks and subsidy menus for Yokohama founders/SMEs.",
    summaryKo: "시내 창업·중소기업 상담 창구와 보조 메뉴 안내.",
    eligibilityQuoteJa: "「横浜市内で事業を営む又は営む予定であること」",
    deadlineQuoteJa: "「各メニューの募集期間を公式ページで確認」",
    prefectureCode: "KANAGAWA",
    tokyoAreaCode: "Yokohama-shi",
    nationwide: false,
    topicKeys: ["support", "business"],
  },
  {
    id: "kawasaki-investment",
    category: "tokyo_local",
    kind: "subsidy",
    titleJa: "川崎市 企業誘致・投資支援",
    titleEn: "Kawasaki Investment Attraction Support",
    titleKo: "가와사키시 기업유치·투자 지원",
    agencyJa: "川崎市経済労働局",
    agencyEn: "City of Kawasaki",
    agencyKo: "가와사키시 경제노동국",
    maxAmountJpy: 10_000_000,
    foreignerEligible: true,
    deadlineAt: daysFromNow(60, 17, 0),
    summaryJa: "市内立地・投資を検討する企業向けの支援制度案内。",
    summaryEn: "Support programs for companies considering Kawasaki investment.",
    summaryKo: "시내 입지·투자를 검토하는 기업용 지원 제도 안내.",
    eligibilityQuoteJa: "「川崎市内への投資・拠点設置を計画していること」",
    deadlineQuoteJa: "「通年相談（個別メニューの締切は別途）」",
    prefectureCode: "KANAGAWA",
    tokyoAreaCode: "Kawasaki-shi",
    nationwide: false,
    topicKeys: ["investment", "business"],
  },
  {
    id: "chiba-hiring-support",
    category: "employment",
    kind: "grant",
    titleJa: "千葉市 雇用・人材確保支援",
    titleEn: "Chiba City Hiring / Talent Support",
    titleKo: "치바시 고용·인재 확보 지원",
    agencyJa: "千葉市経済農政局",
    agencyEn: "City of Chiba",
    agencyKo: "치바시 경제농정국",
    maxAmountJpy: 1_500_000,
    foreignerEligible: false,
    deadlineAt: daysFromNow(45, 17, 0),
    summaryJa: "市内事業者の採用・人材育成を後押しする支援情報。",
    summaryEn: "Hiring and talent-development support for Chiba businesses.",
    summaryKo: "시내 사업자의 채용·인재 육성을 돕는 지원 정보.",
    eligibilityQuoteJa: "「千葉市内に事業所を有すること」",
    deadlineQuoteJa: "「各助成金の申請期間を公式案内で確認」",
    prefectureCode: "CHIBA",
    tokyoAreaCode: "Chiba-shi",
    nationwide: false,
    topicKeys: ["hiring", "support"],
  },
  {
    id: "saitama-business-support",
    category: "tokyo_local",
    kind: "subsidy",
    titleJa: "さいたま市 中小企業・創業支援",
    titleEn: "Saitama City SME / Startup Support",
    titleKo: "사이타마시 중소기업·창업 지원",
    agencyJa: "さいたま市経済局",
    agencyEn: "City of Saitama",
    agencyKo: "사이타마시 경제국",
    maxAmountJpy: 3_000_000,
    foreignerEligible: true,
    deadlineAt: daysFromNow(28, 17, 0),
    summaryJa: "市内中小企業・創業者向けの補助・相談メニュー。",
    summaryEn: "Subsidy and consultation menus for Saitama SMEs and founders.",
    summaryKo: "시내 중소기업·창업자용 보조·상담 메뉴.",
    eligibilityQuoteJa: "「さいたま市内で事業を行う中小企業者等」",
    deadlineQuoteJa: "「募集期間は各事業の募集要項を参照」",
    prefectureCode: "SAITAMA",
    tokyoAreaCode: "Saitama-shi",
    nationwide: false,
    topicKeys: ["support", "business", "subsidy"],
  },
  {
    id: "employment-training",
    category: "employment",
    kind: "grant",
    titleJa: "人材開発支援助成金",
    titleEn: "Human Resource Development Grant",
    titleKo: "인재개발지원 조성금",
    agencyJa: "厚生労働省",
    agencyEn: "Ministry of Health, Labour and Welfare",
    agencyKo: "후생노동성",
    maxAmountJpy: 2_000_000,
    foreignerEligible: false,
    deadlineAt: daysFromNow(90, 17, 0),
    budgetExhausted: false,
    summaryJa: "職業訓練・研修費用を要件達成後に支給。",
    summaryEn: "Training costs paid after meeting eligibility requirements.",
    summaryKo: "직업훈련·연수 비용을 요건 충족 후 지급.",
    eligibilityQuoteJa: "「雇用保険適用事業所であること」",
    deadlineQuoteJa: "「通年受付（計画届の提出が必要）」",
  },
  {
    id: "budget-exhausted-sample",
    category: "startup",
    kind: "subsidy",
    titleJa: "小規模事業者持続化補助金（参考）",
    titleEn: "Sustainability Subsidy (Reference)",
    titleKo: "소규모사업자 지속화 보조금 (참고)",
    agencyJa: "商工会議所",
    agencyEn: "Chamber of Commerce",
    agencyKo: "상공회의소",
    maxAmountJpy: 2_000_000,
    foreignerEligible: false,
    deadlineAt: daysFromNow(7, 17, 0),
    budgetExhausted: true,
    summaryJa: "販路開拓を支援する制度。予算上限により早期終了の可能性。",
    summaryEn: "Market development support; may close early when budget is exhausted.",
    summaryKo: "판로 개척 지원 제도. 예산 소진 시 조기 종료 가능.",
    eligibilityQuoteJa: "「小規模事業者であること」",
    deadlineQuoteJa: "「予算上限に達したため受付を終了する場合があります」",
  },
];

export function filterMockGrants(options: {
  category: WalletCardId | null;
  readiness: number;
  deadlineFilter: DeadlineFilter;
  prefectureCode?: PrefectureCode | null;
}): MockGrant[] {
  const { category, readiness, deadlineFilter, prefectureCode } = options;
  const now = Date.now();

  return MOCK_GRANTS.filter((grant) => {
    if (category && category !== "gacha" && grant.category !== category) {
      return false;
    }

    if (
      prefectureCode &&
      grant.prefectureCode &&
      grant.prefectureCode !== prefectureCode &&
      grant.nationwide !== true
    ) {
      return false;
    }

    if (readiness <= 40 && grant.kind === "subsidy" && grant.maxAmountJpy > 3_000_000) {
      return false;
    }

    const deadline = new Date(grant.deadlineAt).getTime();
    const days = (deadline - now) / (1000 * 60 * 60 * 24);

    switch (deadlineFilter) {
      case "d7":
        return days >= 0 && days <= 7;
      case "month":
        return days >= 0 && days <= 31;
      case "quarter":
        return days >= 0 && days <= 92;
      case "always":
        return days > 60;
      case "ai":
      default:
        return true;
    }
  });
}

export type DeadlineFilter = "ai" | "d7" | "month" | "quarter" | "always";

export function formatJpy(amount: number) {
  return new Intl.NumberFormat("ja-JP", {
    style: "currency",
    currency: "JPY",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function approxKrw(amountJpy: number) {
  const krw = Math.round(amountJpy * 9.2);
  return new Intl.NumberFormat("ko-KR", {
    style: "currency",
    currency: "KRW",
    maximumFractionDigits: 0,
  }).format(krw);
}

export function jstDeadlineLabel(iso: string) {
  const date = new Date(iso);
  const now = new Date();
  const diffMs = date.getTime() - now.getTime();
  const dayMs = 1000 * 60 * 60 * 24;
  const dDay = Math.ceil(diffMs / dayMs);
  const jst = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  return `D-${Math.max(0, dDay)} · ${jst} JST`;
}
