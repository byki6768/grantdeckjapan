"use client";

import type { ReactNode } from "react";

interface ShellProps {
  sidebar?: ReactNode;
  children: ReactNode;
}

/** Desktop shell: fixed left sidebar + content grid. */
export function DesktopShell({ sidebar, children }: ShellProps) {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-[1160px] gap-6 px-6 py-6">
      <aside className="sticky top-6 h-[calc(100vh-3rem)] w-56 shrink-0 rounded-2xl bg-white p-4 shadow-[0_10px_28px_rgba(30,41,59,0.06)]">
        {sidebar}
      </aside>
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
