export const REPORT_HERO = {
  regularUrl:
    "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1400&q=80",
  avgColor: "#D6C7B2",
  photographerName: "Nastuh Abootalebi",
  photographerUrl: "https://unsplash.com/@nastuh",
  unsplashUrl: "https://unsplash.com/photos/unsplash_office",
};

export function unsplashCreditHref() {
  const params = new URLSearchParams({
    utm_source: "grantdeck_japan",
    utm_medium: "referral",
  });
  return `${REPORT_HERO.photographerUrl}?${params.toString()}`;
}

export function defaultChecklist(lang: "ja" | "en" | "ko") {
  if (lang === "ja") {
    return [
      { id: "c1", label: "応募資格の原文確認", done: false },
      { id: "c2", label: "必要書類・事業計画の下書き", done: false },
      { id: "c3", label: "締切前の提出リマインダー設定", done: false },
    ];
  }
  if (lang === "ko") {
    return [
      { id: "c1", label: "지원 자격 원문 확인", done: false },
      { id: "c2", label: "필요 서류·사업계획 초안", done: false },
      { id: "c3", label: "마감 전 제출 리마인더 설정", done: false },
    ];
  }
  return [
    { id: "c1", label: "Verify original eligibility quotes", done: false },
    { id: "c2", label: "Draft required docs / business plan", done: false },
    { id: "c3", label: "Set deadline submission reminders", done: false },
  ];
}
