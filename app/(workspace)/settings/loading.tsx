import { ArrowLeft, ChevronRight } from "lucide-react";

export default function SettingsLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading Settings"
      className="studyos-settings-root relative pb-12 lg:pb-8"
    >
      {/* Frame-1 Mobile Header/Nav Hide + Smooth Shimmer Keyframes */}
      <style>{`
        @media (max-width: 1023px) {
          body header:not(.studyos-settings-header),
          body nav:not(.studyos-settings-nav),
          body [class*="bottom-0"][class*="fixed"]:not(.studyos-settings-keep) {
            display: none !important;
          }
          body main {
            padding-top: 0.75rem !important;
            padding-bottom: 5.5rem !important;
          }
        }
        @media (min-width: 1024px) {
          .studyos-desktop-settings-shell {
            display: grid;
            grid-template-columns: 272px minmax(0, 1fr);
            gap: 1.5rem;
            align-items: start;
          }
        }
        @keyframes studyosSettingsBootFade {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .studyos-settings-boot-enter {
          animation: studyosSettingsBootFade 0.24s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `}</style>

      {/* Same Ambient Glowing Orbs so Background Never Jumps */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute left-[8%] top-4 h-56 w-56 rounded-full bg-violet-500/20 blur-[95px]" />
        <div className="absolute right-[12%] top-14 h-60 w-60 rounded-full bg-cyan-500/15 blur-[100px]" />
        <div className="absolute left-[36%] top-[48%] h-64 w-72 rounded-full bg-purple-600/20 blur-[110px]" />
      </div>

      {/* =====================================================================
          1. MOBILE LOADING VIEW (< 1024px): Pixel-Matched Header + Glass Rows
         ===================================================================== */}
      <div className="lg:hidden">
        {/* Identical Sticky Settings Header */}
        <header className="studyos-settings-header sticky top-2 z-30 mb-4 flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0b1022]/88 px-3.5 py-2.5 shadow-[0_14px_34px_rgba(0,0,0,0.65)] backdrop-blur-2xl">
          <div className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 text-xs font-semibold text-slate-300">
            <ArrowLeft className="h-4 w-4 text-violet-300" />
            <span>Home</span>
          </div>

          <div className="text-center">
            <p className="text-sm font-bold tracking-tight text-white">
              Settings
            </p>
            <p className="text-[10px] text-slate-400">StudyOS Workspace</p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/10 px-2.5 py-1 text-[10px] font-semibold text-violet-200">
            <span className="h-1.5 w-1.5 animate-ping rounded-full bg-violet-400" />
            Syncing
          </span>
        </header>

        {/* Pixel-Matched Skeleton Groups */}
        <div className="studyos-settings-boot-enter space-y-5">
          {/* Group 1 Skeleton */}
          <div className="space-y-2">
            <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Workspace &amp; Study
            </p>
            <section className="glass-card divide-y divide-white/[0.08] overflow-hidden rounded-3xl">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-3 p-4"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="h-10 w-10 shrink-0 animate-pulse rounded-2xl border border-white/10 bg-white/[0.06]" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="h-3.5 w-32 animate-pulse rounded-lg bg-white/[0.1]" />
                      <div className="h-2.5 w-44 animate-pulse rounded-lg bg-white/[0.05]" />
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <div className="h-5 w-14 animate-pulse rounded-full bg-white/[0.07]" />
                    <ChevronRight className="h-4 w-4 text-slate-600" />
                  </div>
                </div>
              ))}
            </section>
          </div>

          {/* Group 2 Skeleton */}
          <div className="space-y-2">
            <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Security &amp; Data
            </p>
            <section className="glass-card divide-y divide-white/[0.08] overflow-hidden rounded-3xl">
              {[0, 1].map((idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-3 p-4"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="h-10 w-10 shrink-0 animate-pulse rounded-2xl border border-white/10 bg-white/[0.06]" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="h-3.5 w-32 animate-pulse rounded-lg bg-white/[0.1]" />
                      <div className="h-2.5 w-40 animate-pulse rounded-lg bg-white/[0.05]" />
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <div className="h-5 w-14 animate-pulse rounded-full bg-white/[0.07]" />
                    <ChevronRight className="h-4 w-4 text-slate-600" />
                  </div>
                </div>
              ))}
            </section>
          </div>

          {/* Sign Out Button Skeleton */}
          <div className="glass-card h-12 w-full animate-pulse rounded-2xl border-white/[0.08] bg-white/[0.03]" />
        </div>
      </div>

      {/* =====================================================================
          2. DESKTOP LOADING VIEW (>= 1024px): Secondary Sidebar + Panel Skeleton
         ===================================================================== */}
      <div className="studyos-settings-boot-enter hidden lg:block">
        <div className="studyos-desktop-settings-shell">
          {/* Secondary Settings Sidebar Skeleton */}
          <aside className="sticky top-4">
            <div className="glass-card rounded-3xl p-3.5">
              <div className="mb-3 flex items-center justify-between px-2 pt-1">
                <div>
                  <p className="text-base font-bold tracking-tight text-white">
                    Settings
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Workspace &amp; Security
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/10 px-2 py-0.5 text-[10px] font-semibold text-violet-200">
                  <span className="h-1.5 w-1.5 animate-ping rounded-full bg-violet-400" />
                  Syncing
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                {[0, 1, 2, 3, 4].map((idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2.5 rounded-2xl px-3 py-2.5"
                  >
                    <div className="h-8 w-8 shrink-0 animate-pulse rounded-xl bg-white/[0.07]" />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="h-3 w-28 animate-pulse rounded bg-white/[0.09]" />
                      <div className="h-2.5 w-16 animate-pulse rounded bg-white/[0.05]" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </aside>

          {/* Right Content Panel Skeleton */}
          <div className="min-w-0 space-y-5">
            <div className="glass-card flex items-center justify-between gap-4 rounded-3xl px-6 py-4">
              <div className="flex items-center gap-3.5">
                <div className="h-11 w-11 animate-pulse rounded-2xl bg-white/[0.08]" />
                <div className="space-y-2">
                  <div className="h-4 w-40 animate-pulse rounded-lg bg-white/[0.1]" />
                  <div className="h-3 w-56 animate-pulse rounded-lg bg-white/[0.05]" />
                </div>
              </div>
              <div className="h-6 w-20 animate-pulse rounded-full bg-white/[0.07]" />
            </div>

            <div className="glass-card space-y-4 rounded-3xl p-6">
              <div className="h-4 w-36 animate-pulse rounded-lg bg-white/[0.09]" />
              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="h-11 animate-pulse rounded-2xl bg-white/[0.05]" />
                <div className="h-11 animate-pulse rounded-2xl bg-white/[0.05]" />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="h-11 animate-pulse rounded-2xl bg-white/[0.05]" />
                <div className="h-11 animate-pulse rounded-2xl bg-white/[0.05]" />
                <div className="h-11 animate-pulse rounded-2xl bg-white/[0.05]" />
              </div>
              <div className="h-24 animate-pulse rounded-2xl bg-white/[0.05]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
