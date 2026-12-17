"use client";

import { useLayoutEffect } from "react";
import {
  bindSessionPersistence,
  hydrateAppSession,
  hydrateProfileTraits,
} from "@/store/useAppStore";

/**
 * Hydrates tab-scoped guest/member session before paint, then mirrors
 * nickname / XP / exploration logs into sessionStorage until logout.
 */
export function SessionBootstrap() {
  useLayoutEffect(() => {
    hydrateProfileTraits();
    hydrateAppSession();
    return bindSessionPersistence();
  }, []);

  return null;
}
