"use client";

import {
  JobDetail,
  JobFilterBar,
  JobList,
  JobsHeader,
  type JobsLayoutProps,
} from "@/components/jobs/JobParts";
import { useI18n } from "@/hooks/useI18n";

export function DesktopJobs(props: JobsLayoutProps) {
  const { t } = useI18n();
  const { state, onOpen } = props;
  const split = state.jobs.length > 0;
  return (
    <section className="flex min-w-0 flex-col gap-4 pb-20" data-testid="screen-jobs">
      <JobsHeader {...props} />
      <JobFilterBar state={state} columns="grid-cols-1 md:grid-cols-3" />
      <div className={split ? "grid min-w-0 items-start gap-4 lg:grid-cols-2" : "min-w-0"}>
        <JobList state={state} onOpen={onOpen} />
        {split ? (
          <div className="order-first min-w-0 lg:sticky lg:top-6 lg:order-none lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto lg:rounded-2xl">
            {state.selected ? (
              <JobDetail job={state.selected} />
            ) : (
              <p className="hidden rounded-2xl border border-dashed border-black/10 p-8 text-center text-sm text-[var(--muted-ink)] lg:block">
                {t("jobs.selectHint")}
              </p>
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}
