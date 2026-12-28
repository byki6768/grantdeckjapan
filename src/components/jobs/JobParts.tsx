"use client";

import { motion } from "framer-motion";
import { ArrowLeft, Briefcase, ExternalLink, MapPin, Wallet } from "lucide-react";
import type { ReactNode } from "react";
import { useI18n } from "@/hooks/useI18n";
import type { JobsState } from "@/hooks/useJobs";
import { useMotionPreference } from "@/hooks/useMotionPreference";
import {
  applyHost,
  formatJobDate,
  formatLocation,
  formatSalary,
  jobSummary,
} from "@/lib/jobs/format";
import { JOB_PREFECTURE_ORDER, prefectureLabel } from "@/lib/jobs/prefectures";
import {
  EMPLOYMENT_TYPES,
  SALARY_TYPES,
  safeApplyUrl,
  type EmploymentType,
  type JobListing,
  type SalaryType,
} from "@/lib/jobs/types";
import { paperSpring } from "@/lib/motion/presets";

const surface = "rounded-2xl bg-white shadow-[0_10px_28px_rgba(30,41,59,0.06)]";
const selectClass =
  "min-h-11 w-full min-w-0 rounded-xl border border-black/10 bg-white px-3 text-sm text-[var(--primary-ink)] focus:border-[var(--trust-emerald)] focus:outline-none";

export interface JobsLayoutProps {
  state: JobsState;
  subtitle: string;
  onBack: () => void;
  onOpen: (id: string) => void;
  onClose: () => void;
}

function Chip({ children, tone = "mint" }: { children: ReactNode; tone?: "mint" | "ivory" }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${
        tone === "mint"
          ? "bg-[var(--mint-trust)] text-[var(--trust-emerald)]"
          : "bg-[var(--sunlit-ivory)] text-[var(--primary-ink)]"
      }`}
    >
      {children}
    </span>
  );
}

export function BackButton({
  label,
  onClick,
  testId,
}: {
  label: string;
  onClick: () => void;
  testId: string;
}) {
  return (
    <button
      type="button"
      className="inline-flex min-h-11 items-center gap-1.5 self-start rounded-full px-2 text-sm font-semibold text-[var(--muted-ink)] hover:text-[var(--primary-ink)]"
      data-testid={testId}
      onClick={onClick}
    >
      <ArrowLeft size={16} aria-hidden />
      {label}
    </button>
  );
}

export function JobsHeader({ state, subtitle, onBack }: JobsLayoutProps) {
  const { t } = useI18n();
  return (
    <header className="flex flex-col gap-1">
      <BackButton label={t("jobs.back")} onClick={onBack} testId="jobs-back" />
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-2xl font-semibold text-[var(--primary-ink)]">{t("jobs.title")}</h2>
        {state.isMock ? <Chip tone="ivory">{t("jobs.mock")}</Chip> : null}
      </div>
      <p className="text-sm text-[var(--muted-ink)]">{subtitle}</p>
    </header>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-[var(--muted-ink)]">
      {label}
      {children}
    </label>
  );
}

export function JobFilterBar({ state, columns }: { state: JobsState; columns: string }) {
  const { t, lang } = useI18n();
  const { filters, updateFilters } = state;
  return (
    <div
      className={`${surface} flex flex-col gap-3 p-3`}
      role="group"
      aria-label={t("jobs.filters")}
      data-testid="jobs-filters"
    >
      <div className={`grid gap-2 ${columns}`}>
        <Field label={t("jobs.prefecture")}>
          <select
            className={selectClass}
            data-testid="jobs-filter-prefecture"
            value={filters.prefecture ?? ""}
            onChange={(e) => updateFilters({ prefecture: e.target.value || null })}
          >
            <option value="">{t("jobs.all")}</option>
            {JOB_PREFECTURE_ORDER.map((code) => (
              <option key={code} value={code}>
                {prefectureLabel(code, lang)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("jobs.employment")}>
          <select
            className={selectClass}
            data-testid="jobs-filter-employment"
            value={filters.employmentType ?? ""}
            onChange={(e) =>
              updateFilters({ employmentType: (e.target.value || null) as EmploymentType | null })
            }
          >
            <option value="">{t("jobs.all")}</option>
            {EMPLOYMENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`jobs.employmentType.${type}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("jobs.salary")}>
          <select
            className={selectClass}
            data-testid="jobs-filter-salary"
            value={filters.salaryType ?? ""}
            onChange={(e) =>
              updateFilters({ salaryType: (e.target.value || null) as SalaryType | null })
            }
          >
            <option value="">{t("jobs.all")}</option>
            {SALARY_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`jobs.salaryType.${type}`)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={Boolean(filters.remoteOnly)}
          className={`min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors duration-150 ${
            filters.remoteOnly
              ? "border-[var(--trust-emerald)] bg-[var(--trust-emerald)] text-white"
              : "border-black/10 bg-white text-[var(--primary-ink)]"
          }`}
          data-testid="jobs-filter-remote"
          onClick={() => updateFilters({ remoteOnly: !filters.remoteOnly })}
        >
          {t("jobs.remoteOnly")}
        </button>
        {state.filtered ? (
          <button
            type="button"
            className="min-h-11 rounded-full px-3 text-sm font-semibold text-[var(--trust-emerald)]"
            data-testid="jobs-filter-reset"
            onClick={state.resetFilters}
          >
            {t("jobs.reset")}
          </button>
        ) : null}
      </div>
    </div>
  );
}

function JobMeta({ job }: { job: JobListing }) {
  const { t, lang } = useI18n();
  const salary = formatSalary(job, lang);
  return (
    <span className="flex flex-col gap-1 text-sm text-[var(--muted-ink)]">
      <span className="flex items-start gap-1.5">
        <MapPin size={15} className="mt-0.5 shrink-0" aria-hidden />
        <span className="min-w-0 break-words">
          {formatLocation(job, lang) ?? t("jobs.locationUnknown")}
        </span>
      </span>
      <span className="flex items-start gap-1.5">
        <Wallet size={15} className="mt-0.5 shrink-0" aria-hidden />
        <span className="min-w-0 break-words">
          {salary && job.salary_type
            ? `${t(`jobs.salaryType.${job.salary_type}`)} ${salary}`
            : t("jobs.salaryUnknown")}
        </span>
      </span>
    </span>
  );
}

function JobChips({ job }: { job: JobListing }) {
  const { t } = useI18n();
  if (!job.employment_type && !job.is_remote) return null;
  return (
    <span className="flex flex-wrap gap-1.5">
      {job.employment_type ? (
        <Chip tone="ivory">{t(`jobs.employmentType.${job.employment_type}`)}</Chip>
      ) : null}
      {job.is_remote ? <Chip>{t("jobs.remote")}</Chip> : null}
    </span>
  );
}

function JobCard({
  job,
  active,
  onOpen,
}: {
  job: JobListing;
  active: boolean;
  onOpen: () => void;
}) {
  const { reducedMotion } = useMotionPreference();
  return (
    <motion.button
      type="button"
      whileTap={reducedMotion ? undefined : { scale: 0.985 }}
      transition={paperSpring}
      className={`${surface} flex w-full min-w-0 flex-col gap-2 border p-4 text-left transition-colors duration-150 ${
        active ? "border-[var(--trust-emerald)]" : "border-transparent hover:border-[var(--trust-emerald)]/40"
      }`}
      aria-current={active ? "true" : undefined}
      data-testid="job-card"
      onClick={onOpen}
    >
      <span className="text-xs font-semibold text-[var(--stamp-gold)]">{job.company_name}</span>
      <span className="text-base font-semibold break-words text-[var(--primary-ink)]">
        {job.title}
      </span>
      <JobMeta job={job} />
      <JobChips job={job} />
    </motion.button>
  );
}

function Notice({ children, testId }: { children: ReactNode; testId: string }) {
  return (
    <div
      className={`${surface} flex flex-col items-center gap-2 px-4 py-8 text-center text-sm text-[var(--muted-ink)]`}
      data-testid={testId}
      role="status"
    >
      <Briefcase size={22} className="text-[var(--trust-emerald)]" aria-hidden />
      {children}
    </div>
  );
}

const pillButton =
  "min-h-11 rounded-full border border-black/10 bg-white px-5 text-sm font-semibold text-[var(--primary-ink)] disabled:opacity-60";

export function JobList({ state, onOpen }: { state: JobsState; onOpen: (id: string) => void }) {
  const { t } = useI18n();

  if (state.loading) {
    return (
      <div className="flex flex-col gap-3" role="status" data-testid="jobs-loading">
        <span className="sr-only">{t("jobs.loading")}</span>
        {[0, 1, 2].map((i) => (
          <div key={i} className={`${surface} h-32 animate-pulse motion-reduce:animate-none`} />
        ))}
      </div>
    );
  }
  if (state.error) {
    return (
      <Notice testId="jobs-error">
        <p>{t("jobs.error")}</p>
        <button type="button" className={pillButton} onClick={state.retry}>
          {t("jobs.retry")}
        </button>
      </Notice>
    );
  }
  if (!state.jobs.length) {
    return (
      <Notice testId="jobs-empty">
        {state.filtered ? (
          <>
            <p className="font-semibold text-[var(--primary-ink)]">{t("jobs.noMatch")}</p>
            <button type="button" className={pillButton} onClick={state.resetFilters}>
              {t("jobs.reset")}
            </button>
          </>
        ) : (
          <>
            <p className="font-semibold text-[var(--primary-ink)]">{t("jobs.empty")}</p>
            <p>{t("jobs.emptyHint")}</p>
          </>
        )}
      </Notice>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <p className="text-sm font-semibold text-[var(--muted-ink)]" data-testid="jobs-count">
        {t("jobs.count").replace("{count}", String(state.total))}
      </p>
      <ul className="flex flex-col gap-3">
        {state.jobs.map((job) => (
          <li key={job.id} className="min-w-0">
            <JobCard
              job={job}
              active={state.selected?.id === job.id}
              onOpen={() => onOpen(job.id)}
            />
          </li>
        ))}
      </ul>
      {state.moreError ? (
        <p className="text-center text-sm text-[var(--muted-ink)]" role="alert">
          {t("jobs.error")}
        </p>
      ) : null}
      {state.hasMore ? (
        <button
          type="button"
          className={pillButton}
          data-testid="jobs-more"
          disabled={state.loadingMore}
          onClick={() => void state.loadMore()}
        >
          {state.loadingMore ? t("jobs.loading") : t("jobs.more")}
        </button>
      ) : null}
    </div>
  );
}

export function JobDetail({ job }: { job: JobListing }) {
  const { t, lang } = useI18n();
  const { reducedMotion } = useMotionPreference();
  const applyUrl = safeApplyUrl(job.apply_url);
  const summary = jobSummary(job, lang);
  const salary = formatSalary(job, lang);
  const rows: Array<[string, string]> = [
    [t("jobs.location"), formatLocation(job, lang) ?? t("jobs.locationUnknown")],
    [
      t("jobs.pay"),
      salary && job.salary_type
        ? `${t(`jobs.salaryType.${job.salary_type}`)} ${salary}`
        : t("jobs.salaryUnknown"),
    ],
  ];
  if (job.employment_type) {
    rows.push([t("jobs.employment"), t(`jobs.employmentType.${job.employment_type}`)]);
  }
  if (job.valid_through) rows.push([t("jobs.deadline"), formatJobDate(job.valid_through, lang)]);
  rows.push([t("jobs.listed"), formatJobDate(job.created_at, lang)]);

  return (
    <motion.article
      key={job.id}
      initial={reducedMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={paperSpring}
      className={`${surface} flex min-w-0 flex-col gap-4 p-5`}
      data-testid="job-detail"
    >
      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-[var(--stamp-gold)]">{job.company_name}</p>
        <h3 className="text-xl font-semibold break-words text-[var(--primary-ink)]">{job.title}</h3>
        <JobChips job={job} />
      </div>
      <dl className="divide-y divide-black/5 rounded-xl bg-[var(--canvas)] px-3">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-2.5 text-sm">
            <dt className="text-[var(--muted-ink)]">{label}</dt>
            <dd className="min-w-0 font-medium break-words text-[var(--primary-ink)]">{value}</dd>
          </div>
        ))}
      </dl>
      {summary ? (
        <div className="flex flex-col gap-1.5">
          <h4 className="text-sm font-semibold text-[var(--primary-ink)]">{t("jobs.about")}</h4>
          <p className="text-sm leading-relaxed break-words text-[var(--muted-ink)]">{summary}</p>
        </div>
      ) : null}
      {applyUrl ? (
        <div className="flex flex-col gap-2">
          <a
            href={applyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--trust-emerald)] px-5 text-sm font-semibold text-white"
            data-testid="job-apply"
          >
            {t("jobs.apply")}
            <ExternalLink size={16} aria-hidden />
          </a>
          <p className="text-center text-xs break-words text-[var(--muted-ink)]">
            {t("jobs.applyNote")} ({applyHost(applyUrl)})
          </p>
        </div>
      ) : null}
    </motion.article>
  );
}
