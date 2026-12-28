import { isJobPrefecture } from "./prefectures";
import {
  EMPLOYMENT_TYPES,
  SALARY_TYPES,
  type EmploymentType,
  type JobFilters,
  type JobListing,
  type SalaryType,
} from "./types";

export const JOBS_PAGE_SIZE = 20;
export const JOBS_MAX_OFFSET = 1000;

export function parseJobFilters(params: URLSearchParams): JobFilters {
  const prefecture = params.get("prefecture");
  const employment = params.get("employment") as EmploymentType | null;
  const salary = params.get("salary") as SalaryType | null;
  return {
    prefecture: isJobPrefecture(prefecture) ? prefecture : null,
    employmentType: employment && EMPLOYMENT_TYPES.includes(employment) ? employment : null,
    salaryType: salary && SALARY_TYPES.includes(salary) ? salary : null,
    remoteOnly: params.get("remote") === "1",
  };
}

export function parseOffset(value: string | null): number {
  const n = Number.parseInt(value ?? "0", 10);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, JOBS_MAX_OFFSET);
}

export function jobsQueryString(filters: JobFilters, offset: number): string {
  const params = new URLSearchParams();
  if (filters.prefecture) params.set("prefecture", filters.prefecture);
  if (filters.employmentType) params.set("employment", filters.employmentType);
  if (filters.salaryType) params.set("salary", filters.salaryType);
  if (filters.remoteOnly) params.set("remote", "1");
  if (offset > 0) params.set("offset", String(offset));
  return params.toString();
}

export function hasActiveFilters(filters: JobFilters): boolean {
  return Boolean(
    filters.prefecture || filters.employmentType || filters.salaryType || filters.remoteOnly,
  );
}

export function matchesJobFilters(job: JobListing, filters: JobFilters): boolean {
  if (filters.prefecture && job.prefecture !== filters.prefecture) return false;
  if (filters.employmentType && job.employment_type !== filters.employmentType) return false;
  if (filters.salaryType && job.salary_type !== filters.salaryType) return false;
  if (filters.remoteOnly && !job.is_remote) return false;
  return true;
}
