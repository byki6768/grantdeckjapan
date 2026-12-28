"use client";

import { useLayoutEffect } from "react";
import {
  bindSessionPersistence,
  completeOAuthRedirect,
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
    const unbind = bindSessionPersistence();
    void completeOAuthRedirect();
    return unbind;
  }, []);

  return null;
}
