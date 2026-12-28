import { getSupabaseAnonServerClient, getSupabaseServiceClient } from "@/lib/supabase/server";
import { MOCK_JOBS } from "./mockJobs";
import { JOBS_MAX_OFFSET, JOBS_PAGE_SIZE, matchesJobFilters } from "./query";
import type { JobFilters, JobListing, JobsResponse } from "./types";

const COLUMNS =
  "id,company_name,title,location_raw,prefecture,city,is_remote,salary_type,salary_min,salary_max,salary_currency,employment_type,description,summary_en,summary_ko,apply_url,valid_through,created_at";

const CACHE_TTL_MS = 5 * 60_000;
const CACHE_LIMIT = 100;
const pageCache = new Map<string, { at: number; value: JobsResponse }>();
function hasMore(offset: number, count: number, total: number): boolean {
  const next = offset + count;
  return count > 0 && next < total && next <= JOBS_MAX_OFFSET;
}

/** Reads collected postings from Supabase only; never contacts job sources. */
export async function loadJobs(filters: JobFilters, offset: number): Promise<JobsResponse> {
  // Prefer the anon client so RLS keeps the result to active postings.
  const client = getSupabaseAnonServerClient() ?? getSupabaseServiceClient();
  if (!client) {
    const all = MOCK_JOBS.filter((job) => matchesJobFilters(job, filters));
    const jobs = all.slice(offset, offset + JOBS_PAGE_SIZE);
    return {
      ok: true,
      mode: "mock",
      jobs,
      total: all.length,
      hasMore: hasMore(offset, jobs.length, all.length),
    };
  }

  const now = Date.now();
  const key = JSON.stringify([filters, offset]);
  const cached = pageCache.get(key);
  if (cached && now - cached.at < CACHE_TTL_MS) return cached.value;

  const notExpired = `valid_through.is.null,valid_through.gt."${new Date(now).toISOString()}"`;
  let query = client
    .from("jobs")
    .select(COLUMNS, { count: "exact" })
    .eq("is_active", true)
    .or(notExpired);
  if (filters.prefecture) query = query.eq("prefecture", filters.prefecture);
  if (filters.employmentType) query = query.eq("employment_type", filters.employmentType);
  if (filters.salaryType) query = query.eq("salary_type", filters.salaryType);
  if (filters.remoteOnly) query = query.eq("is_remote", true);

  const { data, error, count } = await query
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .range(offset, offset + JOBS_PAGE_SIZE - 1);
  // PGRST103: offset is past the end of the result set.
  if (error?.code === "PGRST103") {
    return { ok: true, mode: "live", jobs: [], total: count ?? 0, hasMore: false };
  }
  if (error) throw new Error("jobs_unavailable");

  const jobs = (data ?? []) as JobListing[];
  const total = count ?? jobs.length;
  const value: JobsResponse = {
    ok: true,
    mode: "live",
    jobs,
    total,
    hasMore: hasMore(offset, jobs.length, total),
  };
  if (pageCache.size >= CACHE_LIMIT) pageCache.clear();
  pageCache.set(key, { at: now, value });
  return value;
}
