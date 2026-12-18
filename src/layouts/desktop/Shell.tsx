"use client";

import type { ReactNode } from "react";

interface ShellProps {
  sidebar?: ReactNode;
  children: ReactNode;
}

/**
 * Desktop shell: fixed left sidebar + content.
 * Stacks on narrow viewports so phone-width never squeezes text into a column.
 */
export function DesktopShell({ sidebar, children }: ShellProps) {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-[1160px] min-w-0 flex-col gap-4 px-4 py-4 lg:flex-row lg:gap-6 lg:px-6 lg:py-6">
      <aside className="w-full shrink-0 rounded-2xl bg-white p-4 shadow-[0_10px_28px_rgba(30,41,59,0.06)] lg:sticky lg:top-6 lg:h-[calc(100vh-3rem)] lg:w-56">
        {sidebar}
      </aside>
      <main className="min-w-0 w-full flex-1">{children}</main>
    </div>
  );
}
