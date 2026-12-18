"use client";

import { useEffect, useState } from "react";
import { useAppStore, type LayoutMode } from "@/store/useAppStore";

export type ResolvedLayout = "portrait" | "landscape" | "desktop";

/** Below this width, always use portrait chrome (phone / narrow PWA). */
export const PORTRAIT_FORCE_MAX_WIDTH = 700;
/** Desktop shell needs real desktop width. */
export const DESKTOP_MIN_WIDTH = 1100;

export function detectLayout(width: number, height: number): ResolvedLayout {
  if (width >= DESKTOP_MIN_WIDTH) return "desktop";
  if (width >= PORTRAIT_FORCE_MAX_WIDTH && width > height) return "landscape";
  return "portrait";
}

/**
 * Resolve preferred layout against the live viewport.
 * Manual landscape/desktop never wins on a phone-width portrait screen.
 */
export function clampLayoutToViewport(
  preferred: LayoutMode,
  width: number,
  height: number,
): ResolvedLayout {
  const auto = detectLayout(width, height);

  if (width < PORTRAIT_FORCE_MAX_WIDTH) return "portrait";

  if (preferred === "auto") return auto;

  if (preferred === "desktop") {
    if (width >= DESKTOP_MIN_WIDTH) return "desktop";
    return width > height ? "landscape" : "portrait";
  }

  if (preferred === "landscape") {
    if (width >= PORTRAIT_FORCE_MAX_WIDTH && width > height) return "landscape";
    return "portrait";
  }

  return "portrait";
}

function readViewport() {
  if (typeof window === "undefined") {
    return { width: 390, height: 780 };
  }
  const vv = window.visualViewport;
  return {
    width: Math.round(vv?.width ?? window.innerWidth),
    height: Math.round(vv?.height ?? window.innerHeight),
  };
}

export function useResolvedLayoutMode(): ResolvedLayout {
  const layoutMode = useAppStore((s) => s.layoutMode);
  const [resolved, setResolved] = useState<ResolvedLayout>("portrait");

  useEffect(() => {
    const sync = () => {
      const { width, height } = readViewport();
      setResolved(clampLayoutToViewport(layoutMode, width, height));
    };

    sync();
    window.addEventListener("resize", sync);
    window.addEventListener("orientationchange", sync);
    window.visualViewport?.addEventListener("resize", sync);
    window.visualViewport?.addEventListener("scroll", sync);
    return () => {
      window.removeEventListener("resize", sync);
      window.removeEventListener("orientationchange", sync);
      window.visualViewport?.removeEventListener("resize", sync);
      window.visualViewport?.removeEventListener("scroll", sync);
    };
  }, [layoutMode]);

  return resolved;
}

export function layoutModeLabel(mode: LayoutMode) {
  return mode;
}

/** Modes that actually fit the current viewport (for the layout cycle FAB). */
export function layoutModesForViewport(
  width: number,
  height: number,
): LayoutMode[] {
  if (width < PORTRAIT_FORCE_MAX_WIDTH) return ["auto", "portrait"];
  if (width < DESKTOP_MIN_WIDTH) {
    return width > height
      ? ["auto", "portrait", "landscape"]
      : ["auto", "portrait"];
  }
  return ["auto", "portrait", "landscape", "desktop"];
}
