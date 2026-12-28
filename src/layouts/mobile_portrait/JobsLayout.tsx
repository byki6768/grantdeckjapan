"use client";

import {
  BackButton,
  JobDetail,
  JobFilterBar,
  JobList,
  JobsHeader,
  type JobsLayoutProps,
} from "@/components/jobs/JobParts";
import { useI18n } from "@/hooks/useI18n";

export function MobilePortraitJobs(props: JobsLayoutProps) {
  const { t } = useI18n();
  const { state, onOpen, onClose } = props;
  if (state.selected) {
    return (
      <section className="flex min-w-0 flex-col gap-3" data-testid="screen-jobs">
        <BackButton label={t("jobs.backToList")} onClick={onClose} testId="job-detail-back" />
        <JobDetail job={state.selected} />
      </section>
    );
  }
  return (
    <section className="flex min-w-0 flex-col gap-4" data-testid="screen-jobs">
      <JobsHeader {...props} />
      <JobFilterBar state={state} columns="grid-cols-2 [&>label:last-child]:col-span-2" />
      <JobList state={state} onOpen={onOpen} />
    </section>
  );
}
