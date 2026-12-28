"use client";

import { useEffect, useRef } from "react";
import { useI18n } from "@/hooks/useI18n";
import { useJobs } from "@/hooks/useJobs";
import type { ResolvedLayout } from "@/hooks/useResolvedLayoutMode";
import { DesktopJobs } from "@/layouts/desktop/JobsLayout";
import { MobileLandscapeJobs } from "@/layouts/mobile_landscape/JobsLayout";
import { MobilePortraitJobs } from "@/layouts/mobile_portrait/JobsLayout";
import { useAppStore } from "@/store/useAppStore";

export function JobsScreen({ layout }: { layout: ResolvedLayout }) {
  const { t } = useI18n();
  const state = useJobs();
  const setScreen = useAppStore((s) => s.setScreen);
  const laborSide = useAppStore((s) => s.profileTraits.laborSide);
  const listScroll = useRef(0);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  const props = {
    state,
    subtitle: t(laborSide === "hiring" ? "jobs.hiringSubtitle" : "jobs.subtitle"),
    onBack: () => setScreen("eligibilityFlip"),
    onOpen: (id: string) => {
      listScroll.current = window.scrollY;
      state.select(id);
      if (layout !== "desktop") window.scrollTo({ top: 0 });
    },
    onClose: () => {
      state.select(null);
      requestAnimationFrame(() => window.scrollTo({ top: listScroll.current }));
    },
  };

  if (layout === "desktop") return <DesktopJobs {...props} />;
  if (layout === "landscape") return <MobileLandscapeJobs {...props} />;
  return <MobilePortraitJobs {...props} />;
}
