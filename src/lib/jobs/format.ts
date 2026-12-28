import { prefectureLabel } from "./prefectures";
import type { JobListing } from "./types";

type Lang = "ja" | "en" | "ko";

const LOCALES: Record<Lang, string> = { ja: "ja-JP", en: "en-US", ko: "ko-KR" };

function money(value: number, currency: string, lang: Lang): string {
  try {
    return new Intl.NumberFormat(LOCALES[lang], {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `${value.toLocaleString(LOCALES[lang])} ${currency}`;
  }
}

export function formatSalary(job: JobListing, lang: Lang): string | null {
  const { salary_min: min, salary_max: max, salary_currency: currency } = job;
  if (!job.salary_type || (min == null && max == null)) return null;
  const sep = lang === "ja" ? "〜" : " – ";
  if (min != null && max != null) {
    return min === max
      ? money(min, currency, lang)
      : `${money(min, currency, lang)}${sep}${money(max, currency, lang)}`;
  }
  if (min != null) return `${money(min, currency, lang)}${lang === "ja" ? "〜" : "+"}`;
  return `${sep.trim()}${money(max!, currency, lang)}`;
}

export function formatLocation(job: JobListing, lang: Lang): string | null {
  if (job.prefecture) {
    const pref = prefectureLabel(job.prefecture, lang);
    return job.city ? `${pref} ${job.city}` : pref;
  }
  return job.location_raw;
}

export function jobSummary(job: JobListing, lang: Lang): string | null {
  if (lang === "en" && job.summary_en) return job.summary_en;
  if (lang === "ko" && job.summary_ko) return job.summary_ko;
  return job.description;
}

export function formatJobDate(value: string, lang: Lang): string {
  return new Intl.DateTimeFormat(LOCALES[lang], {
    dateStyle: "medium",
    timeZone: "Asia/Tokyo",
  }).format(new Date(value));
}

export function applyHost(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}
