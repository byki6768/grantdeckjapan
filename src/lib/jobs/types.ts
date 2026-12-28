/** Models for the GrantDeck-owned jobs pipeline tables. */

export type JobSourceType = "greenhouse" | "lever" | "json_ld";
export type SalaryType = "annual" | "monthly" | "daily" | "hourly";
export type EmploymentType =
  | "full_time"
  | "contract"
  | "part_time"
  | "intern"
  | "other";
export type JobCrawlStatus = "success" | "failed" | "skipped" | "not_modified";

export interface JobCrawlSource {
  id: string;
  company_name: string;
  source_type: JobSourceType;
  target_identifier: string;
  is_active: boolean;
  assume_japan: boolean;
  crawl_interval_hours: number;
  last_crawled_at: string | null;
  next_crawl_at: string;
  etag: string | null;
  last_modified: string | null;
  fail_count_day: number;
  fail_window_start: string | null;
  paused_reason: string | null;
  crawl_cursor: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface Job {
  id: string;
  source_id: string | null;
  source_type: JobSourceType;
  external_id: string;
  canonical_url: string;
  company_name: string;
  title: string;
  location_raw: string | null;
  prefecture: string | null;
  city: string | null;
  is_remote: boolean;
  salary_type: SalaryType | null;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string;
  employment_type: EmploymentType | null;
  description: string | null;
  summary_en: string | null;
  summary_ko: string | null;
  apply_url: string;
  valid_through: string | null;
  is_active: boolean;
  content_hash: string | null;
  last_seen_at: string;
  created_at: string;
  updated_at: string;
}

export interface JobCrawlLog {
  id: string;
  source_id: string | null;
  status: JobCrawlStatus;
  jobs_found: number;
  jobs_upserted: number;
  jobs_deactivated: number;
  request_count: number;
  duration_ms: number | null;
  error_message: string | null;
  executed_at: string;
}

/** Fields exposed to the app. */
export type JobListing = Pick<
  Job,
  | "id"
  | "company_name"
  | "title"
  | "location_raw"
  | "prefecture"
  | "city"
  | "is_remote"
  | "salary_type"
  | "salary_min"
  | "salary_max"
  | "salary_currency"
  | "employment_type"
  | "description"
  | "summary_en"
  | "summary_ko"
  | "apply_url"
  | "valid_through"
  | "created_at"
>;

export interface JobsResponse {
  ok: boolean;
  mode: "live" | "mock";
  jobs: JobListing[];
  total: number;
  hasMore: boolean;
}

export const EMPLOYMENT_TYPES: EmploymentType[] = [
  "full_time",
  "contract",
  "part_time",
  "intern",
  "other",
];

export const SALARY_TYPES: SalaryType[] = ["annual", "monthly", "daily", "hourly"];

export interface JobFilters {
  prefecture?: string | null;
  employmentType?: EmploymentType | null;
  salaryType?: SalaryType | null;
  remoteOnly?: boolean;
}

/** Redirect-only apply link: only https URLs are ever opened. */
export function safeApplyUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}
