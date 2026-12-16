"use client";

import type { ReactNode } from "react";

interface ShellProps {
  children: ReactNode;
}

/** Default SSR-safe presentation shell (390×780 target). */
export function MobilePortraitShell({ children }: ShellProps) {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-[430px] flex-col px-4 pb-8 pt-4">
      {children}
    </div>
  );
}
