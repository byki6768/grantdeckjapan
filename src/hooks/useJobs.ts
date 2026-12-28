"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { hasActiveFilters, jobsQueryString } from "@/lib/jobs/query";
import type { JobFilters, JobListing, JobsResponse } from "@/lib/jobs/types";

const EMPTY_FILTERS: JobFilters = {
  prefecture: null,
  employmentType: null,
  salaryType: null,
  remoteOnly: false,
};

interface Result {
  key: string;
  jobs: JobListing[];
  total: number;
  hasMore: boolean;
  mode: JobsResponse["mode"];
  error: boolean;
}

async function fetchJobs(query: string, signal?: AbortSignal): Promise<JobsResponse> {
  const res = await fetch(`/api/jobs${query ? `?${query}` : ""}`, { signal });
  if (!res.ok) throw new Error("jobs_unavailable");
  const json = (await res.json()) as JobsResponse;
  if (!json.ok || !Array.isArray(json.jobs)) throw new Error("jobs_unavailable");
  return json;
}

export function useJobs() {
  const [filters, setFilters] = useState<JobFilters>(EMPTY_FILTERS);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const query = jobsQueryString(filters, 0);
  const key = `${query}#${attempt}`;
  const keyRef = useRef(key);

  useEffect(() => {
    keyRef.current = key;
    const controller = new AbortController();
    fetchJobs(query, controller.signal)
      .then((json) => {
        setResult({
          key,
          jobs: json.jobs,
          total: json.total,
          hasMore: json.hasMore,
          mode: json.mode,
          error: false,
        });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setResult({ key, jobs: [], total: 0, hasMore: false, mode: "live", error: true });
      });
    return () => controller.abort();
  }, [key, query]);

  const current = result?.key === key ? result : null;
  const jobs = current?.jobs ?? [];

  const updateFilters = useCallback((patch: Partial<JobFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setSelectedId(null);
    setMoreError(false);
  }, []);

  const resetFilters = useCallback(() => updateFilters(EMPTY_FILTERS), [updateFilters]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const loadMore = useCallback(async () => {
    if (!current || !current.hasMore || loadingMore) return;
    setLoadingMore(true);
    setMoreError(false);
    try {
      const json = await fetchJobs(jobsQueryString(filters, current.jobs.length));
      if (keyRef.current !== current.key) return;
      setResult((prev) => {
        if (!prev || prev.key !== current.key) return prev;
        const seen = new Set(prev.jobs.map((job) => job.id));
        return {
          ...prev,
          jobs: [...prev.jobs, ...json.jobs.filter((job) => !seen.has(job.id))],
          total: json.jobs.length ? json.total : prev.total,
          hasMore: json.hasMore,
        };
      });
    } catch {
      if (keyRef.current === current.key) setMoreError(true);
    } finally {
      setLoadingMore(false);
    }
  }, [current, filters, loadingMore]);

  return {
    filters,
    filtered: hasActiveFilters(filters),
    updateFilters,
    resetFilters,
    jobs,
    total: current?.total ?? 0,
    hasMore: current?.hasMore ?? false,
    isMock: current?.mode === "mock",
    loading: !current,
    error: current?.error ?? false,
    loadingMore,
    moreError,
    retry,
    loadMore,
    selected: jobs.find((job) => job.id === selectedId) ?? null,
    select: setSelectedId,
  };
}

export type JobsState = ReturnType<typeof useJobs>;
