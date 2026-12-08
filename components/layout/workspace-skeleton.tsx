import * as React from "react";

export interface WorkspacePageSkeletonProps {
  kpiCount?: 3 | 4;
  bodyVariant?: "split" | "grid2" | "grid3" | "list";
  cardCount?: number;
}

export function WorkspacePageSkeleton({
  kpiCount = 3,
  bodyVariant = "split",
  cardCount = 3,
}: WorkspacePageSkeletonProps) {
  const kpis = Array.from({ length: kpiCount }, (_, idx) => idx);
  const cards = Array.from({ length: cardCount }, (_, idx) => idx);

  return (
    <div
      aria-busy="true"
      aria-label="Loading workspace section"
      className="relative space-y-6"
    >
      {/* Subtle Ambient Orbs matching Midnight Aurora theme */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute left-[8%] top-4 h-52 w-52 rounded-full bg-violet-500/15 blur-[95px]" />
        <div className="absolute right-[10%] top-12 h-56 w-56 rounded-full bg-cyan-500/12 blur-[100px]" />
      </div>

      {/* Header Skeleton */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-2.5">
          <div className="h-7 w-48 animate-pulse rounded-xl bg-white/[0.08]" />
          <div className="h-4 w-72 max-w-full animate-pulse rounded-lg bg-white/[0.05]" />
        </div>
        <div className="h-10 w-36 animate-pulse rounded-2xl border border-white/[0.1] bg-white/[0.06]" />
      </div>

      {/* KPI Row */}
      <div
        className={
          kpiCount === 4
            ? "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
            : "grid grid-cols-1 gap-4 sm:grid-cols-3"
        }
      >
        {kpis.map((item) => (
          <div
            key={item}
            className="glass-card h-28 animate-pulse rounded-2xl p-5"
          >
            <div className="h-3.5 w-24 rounded bg-white/[0.08]" />
            <div className="mt-4 h-7 w-20 rounded-lg bg-white/[0.1]" />
          </div>
        ))}
      </div>

      {/* Main Content Skeleton */}
      {bodyVariant === "split" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="glass-card h-80 animate-pulse rounded-2xl lg:col-span-7" />
          <div className="glass-card h-80 animate-pulse rounded-2xl lg:col-span-5" />
        </div>
      )}

      {bodyVariant === "grid2" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {cards.map((item) => (
            <div
              key={item}
              className="glass-card h-56 animate-pulse rounded-2xl"
            />
          ))}
        </div>
      )}

      {bodyVariant === "grid3" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {cards.map((item) => (
            <div
              key={item}
              className="glass-card h-48 animate-pulse rounded-2xl"
            />
          ))}
        </div>
      )}

      {bodyVariant === "list" && (
        <div className="space-y-2.5">
          {cards.map((item) => (
            <div
              key={item}
              className="glass-card h-18 animate-pulse rounded-2xl"
            />
          ))}
        </div>
      )}
    </div>
  );
}
