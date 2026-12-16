"use client";

import { useEffect, useState } from "react";
import { useAppStore, type LayoutMode } from "@/store/useAppStore";

export type ResolvedLayout = "portrait" | "landscape" | "desktop";

function detectLayout(width: number, height: number): ResolvedLayout {
  if (width >= 1100) return "desktop";
  if (width >= 700 && width > height) return "landscape";
  return "portrait";
}

export function useResolvedLayoutMode(): ResolvedLayout {
  const layoutMode = useAppStore((s) => s.layoutMode);
  const [resolved, setResolved] = useState<ResolvedLayout>("portrait");

  useEffect(() => {
    const sync = () => {
      if (layoutMode !== "auto") {
        setResolved(layoutMode as ResolvedLayout);
        return;
      }
      setResolved(detectLayout(window.innerWidth, window.innerHeight));
    };

    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, [layoutMode]);

  return resolved;
}

export function layoutModeLabel(mode: LayoutMode) {
  return mode;
}
