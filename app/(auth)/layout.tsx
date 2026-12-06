import * as React from "react";
import Link from "next/link";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col justify-between bg-canvas px-4 py-6 text-primary sm:px-6">
      {/* Minimal Brand Top Bar */}
      <div className="mx-auto flex w-full max-w-[780px] items-center justify-between">
        <Link
          href="/login"
          className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-white shadow-xs">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-4 w-4"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
              <path d="M9 7h6" />
              <path d="M9 11h4" />
            </svg>
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-semibold tracking-tight text-primary leading-none">
              StudyOS
            </span>
            <span className="mt-1 text-[11px] font-medium text-muted leading-none">
              Smart Study Manager
            </span>
          </div>
        </Link>

        <span className="rounded-md border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-secondary">
          Student Portal
        </span>
      </div>

      {/* Centered Diagonal Curtain Auth Card */}
      <div className="mx-auto my-6 flex w-full max-w-[780px] justify-center">
        {children}
      </div>

      {/* Subtle Footer */}
      <footer className="mx-auto w-full max-w-[780px] text-center text-xs text-muted">
        StudyOS Academic Workspace • Secured with Supabase Auth &amp; RLS
      </footer>
    </div>
  );
}
