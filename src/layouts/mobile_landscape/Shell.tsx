"use client";

import type { ReactNode } from "react";

interface ShellProps {
  preview?: ReactNode;
  children: ReactNode;
}

/** Landscape shell: ~40% preview / ~60% content. */
export function MobileLandscapeShell({ preview, children }: ShellProps) {
  return (
    <div className="flex min-h-full w-full gap-4 px-4 py-3">
      <aside className="flex w-[40%] shrink-0 flex-col overflow-hidden rounded-2xl bg-white/70 p-3 shadow-[0_10px_28px_rgba(30,41,59,0.06)]">
        {preview}
      </aside>
      <main className="w-[60%] overflow-y-auto">{children}</main>
    </div>
  );
}
