"use client";

import * as React from "react";
import Link from "next/link";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Clock,
  CheckCircle2,
  ListChecks,
  TrendingUp,
  Timer,
} from "lucide-react";
import type { SubjectColor } from "@/types";
import { cn } from "@/lib/utils";
import type { WorkspaceAnalyticsData } from "@/lib/queries/analytics";

export interface AnalyticsDashboardProps {
  data: WorkspaceAnalyticsData;
}

const CHART_HEX_COLORS: Record<SubjectColor | "slate", string> = {
  violet: "#a855f7",
  blue: "#38bdf8",
  emerald: "#34d399",
  amber: "#fbbf24",
  rose: "#f472b6",
  cyan: "#22d3ee",
  slate: "#64748b",
};

const DOT_GLOW_CLASSES: Record<SubjectColor | "slate", string> = {
  violet: "bg-violet-400 shadow-[0_0_8px_#a78bfa]",
  blue: "bg-sky-400 shadow-[0_0_8px_#38bdf8]",
  emerald: "bg-emerald-400 shadow-[0_0_8px_#34d399]",
  amber: "bg-amber-400 shadow-[0_0_8px_#fbbf24]",
  rose: "bg-pink-400 shadow-[0_0_8px_#f472b6]",
  cyan: "bg-cyan-400 shadow-[0_0_8px_#22d3ee]",
  slate: "bg-slate-400",
};

const SUBJECT_BAR_GRADIENTS: Record<SubjectColor, string> = {
  violet:
    "from-violet-400 via-purple-500 to-fuchsia-500 shadow-[0_0_12px_rgba(168,85,247,0.75)]",
  blue: "from-cyan-400 via-sky-500 to-blue-500 shadow-[0_0_12px_rgba(56,189,248,0.7)]",
  emerald:
    "from-emerald-400 via-teal-400 to-cyan-400 shadow-[0_0_12px_rgba(52,211,153,0.7)]",
  amber:
    "from-amber-400 via-orange-400 to-yellow-400 shadow-[0_0_12px_rgba(251,191,36,0.7)]",
  rose: "from-pink-400 via-rose-500 to-fuchsia-500 shadow-[0_0_12px_rgba(244,114,182,0.7)]",
  cyan: "from-cyan-300 via-teal-400 to-violet-500 shadow-[0_0_12px_rgba(34,211,238,0.7)]",
};

interface DonutSlice {
  id: string;
  name: string;
  minutes: number;
  hours: number;
  sharePercent: number;
  colorKey: SubjectColor | "slate";
  hex: string;
}

export function AnalyticsDashboard({ data }: AnalyticsDashboardProps) {
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const weeklyStudyHours = Math.round((data.focusedWeekMinutes / 60) * 10) / 10;
  const dailyStudyAverage =
    Math.round((data.focusedWeekMinutes / 60 / 7) * 10) / 10;
  const dailyTargetHours =
    data.dailyGoalHours > 0
      ? Math.round(data.dailyGoalHours * 10) / 10
      : data.weeklyTargetHours > 0 ? Math.round((data.weeklyTargetHours / 7) * 10) / 10 : 5.0;

  const totalTasks = data.pendingTasksCount + data.completedTasksCount;
  const taskCompletionRate =
    totalTasks > 0
      ? Math.round((data.completedTasksCount / totalTasks) * 100)
      : 0;

  // Build Subject-Wise Distribution Donut Data
  const { donutSlices, hasLoggedDistribution } = React.useMemo(() => {
    const items: Array<{
      id: string;
      name: string;
      minutes: number;
      colorKey: SubjectColor | "slate";
    }> = data.subjectBreakdown.map((subj) => ({
      id: subj.id,
      name: subj.name,
      minutes: subj.loggedMinutesThisWeek,
      colorKey: subj.color,
    }));

    if (data.generalStudyMinutesThisWeek > 0) {
      items.push({
        id: "general",
        name: "General Study",
        minutes: data.generalStudyMinutesThisWeek,
        colorKey: "slate",
      });
    }

    const totalMinutes = items.reduce((sum, item) => sum + item.minutes, 0);

    const slices: DonutSlice[] = items.map((item) => ({
      id: item.id,
      name: item.name,
      minutes: item.minutes,
      hours: Math.round((item.minutes / 60) * 10) / 10,
      sharePercent:
        totalMinutes > 0 ? Math.round((item.minutes / totalMinutes) * 100) : 0,
      colorKey: item.colorKey,
      hex: CHART_HEX_COLORS[item.colorKey],
    }));

    return {
      donutSlices: slices,
      hasLoggedDistribution: totalMinutes > 0,
    };
  }, [data.subjectBreakdown, data.generalStudyMinutesThisWeek]);

  const activePieData = hasLoggedDistribution
    ? donutSlices.filter((s) => s.minutes > 0)
    : [
        {
          id: "empty",
          name: "No sessions",
          minutes: 1,
          hex: "rgba(255,255,255,0.08)",
        },
      ];

  const chartMaxY = Math.max(
    Math.ceil(dailyTargetHours + 1),
    ...data.currentWeekDays.map((d) => Math.ceil(d.hours + 0.5)),
  );

  return (
    <div className="relative space-y-6">
      {/* Ambient Glowing Light Orbs Behind Glass Cards */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute left-[8%] top-4 h-56 w-56 rounded-full bg-violet-500/20 blur-[95px]" />
        <div className="absolute right-[12%] top-14 h-60 w-60 rounded-full bg-cyan-500/15 blur-[100px]" />
        <div className="absolute left-[36%] top-[48%] h-64 w-72 rounded-full bg-purple-600/20 blur-[110px]" />
        <div className="absolute bottom-4 right-[20%] h-56 w-64 rounded-full bg-fuchsia-500/15 blur-[100px]" />
      </div>

      {/* Hero Header matching Glass Dashboard */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Progress{" "}
              <span className="bg-gradient-to-r from-white via-violet-200 to-purple-300 bg-clip-text text-transparent">
                Analytics
              </span>
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.22)]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
              Live
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Weekly study consistency, subject time allocation, and task
            completion metrics.
          </p>
        </div>

        <Link
          href="/focus"
          className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 text-xs font-semibold text-white shadow-[0_0_26px_rgba(139,92,246,0.58),inset_0_1px_1px_rgba(255,255,255,0.35)] transition-all hover:scale-[1.02] hover:shadow-[0_0_34px_rgba(167,139,250,0.8)]"
        >
          <Timer className="h-4 w-4" />
          <span>Start Focus</span>
        </Link>
      </div>

      {/* Row 1: 4 Frosted Glass KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-medium text-slate-300/90">
                Weekly Study Hours
              </span>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
                {weeklyStudyHours.toFixed(1)}h
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-300/45 bg-gradient-to-br from-violet-500/35 to-purple-600/25 text-violet-300 shadow-[0_0_22px_rgba(139,92,246,0.5)]">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-violet-300">
            Across 7 days (Current week)
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-medium text-slate-300/90">
                Completed Sessions
              </span>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
                {data.weeklySessionsCount}
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-300/40 bg-gradient-to-br from-emerald-400/30 to-teal-500/20 text-emerald-300 shadow-[0_0_20px_rgba(52,211,153,0.42)]">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-emerald-300">
            Pomodoro &amp; deep work blocks
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-medium text-slate-300/90">
                Task Completion Rate
              </span>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
                {taskCompletionRate}%
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-300/40 bg-gradient-to-br from-cyan-400/30 to-teal-500/20 text-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.42)]">
              <ListChecks className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-cyan-300">
            {data.completedTasksCount} of {totalTasks} tasks done
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-medium text-slate-300/90">
                Daily Study Average
              </span>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
                {dailyStudyAverage.toFixed(1)}h
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-pink-300/40 bg-gradient-to-br from-pink-500/35 to-amber-500/20 text-pink-300 shadow-[0_0_20px_rgba(236,72,153,0.42)]">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-pink-300">
            Target: {dailyTargetHours.toFixed(1)}h / day
          </p>
        </div>
      </div>

      {/* Row 2: Weekly Study Hours (Mon-Sun Glowing Bar Chart) + Subject-Wise Distribution (Donut Chart) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 7 Cols: Weekly Study Hours Bar Chart */}
        <section className="glass-card flex flex-col justify-between rounded-2xl p-5 lg:col-span-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-white">
                Weekly Study Hours
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Daily logged hours vs. {dailyTargetHours.toFixed(1)}h daily goal
                (Mon–Sun)
              </p>
            </div>
            <span className="rounded-full border border-violet-400/35 bg-violet-500/15 px-3 py-1 font-mono text-xs font-semibold text-violet-200 tabular-nums shadow-[0_0_16px_rgba(139,92,246,0.28)]">
              {weeklyStudyHours.toFixed(1)}h total
            </span>
          </div>

          <div className="mt-5 h-60 w-full">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.currentWeekDays}
                  margin={{ top: 10, right: 8, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="analyticsBarGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor="#22d3ee" />
                      <stop offset="50%" stopColor="#a855f7" />
                      <stop offset="100%" stopColor="#7c3aed" />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(255,255,255,0.06)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="dayLabel"
                    tick={{ fill: "#94a3b8", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, chartMaxY]}
                    unit="h"
                    tick={{ fill: "#64748b", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(139, 92, 246, 0.1)" }}
                    contentStyle={{
                      backgroundColor: "rgba(12, 18, 34, 0.92)",
                      borderColor: "rgba(167, 139, 250, 0.4)",
                      borderRadius: "12px",
                      fontSize: "12px",
                      color: "#f8fafc",
                      boxShadow:
                        "0 14px 32px rgba(0,0,0,0.65), 0 0 20px rgba(139,92,246,0.25)",
                    }}
                    formatter={(value: unknown) => [
                      `${Number(value ?? 0).toFixed(1)} hrs`,
                      "Study Hours",
                    ]}
                  />
                  <ReferenceLine
                    y={dailyTargetHours}
                    stroke="rgba(56, 189, 248, 0.55)"
                    strokeDasharray="4 4"
                  />
                  <Bar
                    dataKey="hours"
                    fill="url(#analyticsBarGradient)"
                    radius={[8, 8, 2, 2]}
                    maxBarSize={36}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full animate-pulse rounded-2xl bg-white/[0.04]" />
            )}
          </div>

          {/* Chart Footer Legend */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3 text-[11px] text-slate-300">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-r from-cyan-400 to-purple-500 shadow-[0_0_8px_#a855f7]" />
                <span>Logged Hours</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 border-t border-dashed border-cyan-400/70" />
                <span>Daily Target ({dailyTargetHours.toFixed(1)}h)</span>
              </span>
            </div>
            <span className="text-slate-400">Live PostgreSQL dataset</span>
          </div>
        </section>

        {/* Right 5 Cols: Subject-Wise Distribution Donut Chart */}
        <section className="glass-card flex flex-col justify-between rounded-2xl p-5 lg:col-span-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-white">
                Subject-Wise Distribution
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Share of weekly study hours by subject
              </p>
            </div>
            <span className="rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
              Live
            </span>
          </div>

          <div className="relative my-3 h-44 w-full">
            {mounted ? (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={activePieData}
                      dataKey="minutes"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={74}
                      paddingAngle={hasLoggedDistribution ? 4 : 0}
                      cornerRadius={8}
                      stroke="none"
                    >
                      {activePieData.map((entry) => (
                        <Cell key={entry.id} fill={entry.hex} />
                      ))}
                    </Pie>
                    {hasLoggedDistribution && (
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "rgba(12, 18, 34, 0.92)",
                          borderColor: "rgba(167, 139, 250, 0.4)",
                          borderRadius: "12px",
                          fontSize: "12px",
                          color: "#f8fafc",
                        }}
                        formatter={(value: unknown) => {
                          const mins = Number(value ?? 0);
                          const hrs = Math.round((mins / 60) * 10) / 10;
                          return [`${hrs}h (${mins}m)`, "Logged"];
                        }}
                      />
                    )}
                  </PieChart>
                </ResponsiveContainer>

                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-mono text-lg font-bold tracking-tight text-white tabular-nums">
                    {weeklyStudyHours.toFixed(1)}h
                  </span>
                  <span className="text-[10px] font-medium text-slate-400">
                    logged
                  </span>
                </div>
              </>
            ) : (
              <div className="h-full w-full animate-pulse rounded-2xl bg-white/[0.04]" />
            )}
          </div>

          {/* Subject Legend Rows */}
          {donutSlices.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-400">
              Add subjects and log focus sessions to view subject distribution.
            </p>
          ) : (
            <ul className="space-y-2 border-t border-white/[0.08] pt-3">
              {donutSlices.map((slice) => {
                const dotGlow =
                  DOT_GLOW_CLASSES[slice.colorKey] ?? DOT_GLOW_CLASSES.violet;
                return (
                  <li
                    key={slice.id}
                    className="flex items-center justify-between text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={cn(
                          "h-2.5 w-2.5 shrink-0 rounded-full",
                          dotGlow,
                        )}
                      />
                      <span className="truncate font-semibold text-white">
                        {slice.name}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-3 font-mono text-[11px] tabular-nums">
                      <span className="text-slate-300">{slice.hours}h</span>
                      <span className="w-8 text-right text-slate-400">
                        {slice.sharePercent}%
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Row 3: Daily Progress Breakdown + Task Completion Statistics */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 7 Cols: Daily Progress Breakdown (Mon - Sun) */}
        <section className="glass-card rounded-2xl p-5 lg:col-span-7">
          <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3.5">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-white">
                Daily Progress Breakdown
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Day-by-day study hours, completed sessions, and goal attainment
              </p>
            </div>
            <span className="rounded-full border border-white/[0.1] bg-white/[0.05] px-3 py-1 font-mono text-[11px] text-slate-300">
              Mon – Sun
            </span>
          </div>

          <div className="mt-3.5 divide-y divide-white/[0.06]">
            {data.currentWeekDays.map((day) => {
              const goalPct =
                dailyTargetHours > 0
                  ? Math.min(
                      100,
                      Math.round((day.hours / dailyTargetHours) * 100),
                    )
                  : 0;

              return (
                <div
                  key={day.dateKey}
                  className="flex items-center gap-4 py-3 text-xs"
                >
                  <span className="w-9 shrink-0 font-semibold text-white">
                    {day.dayLabel}
                  </span>

                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/[0.08] p-0.5">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-violet-500 to-fuchsia-500 shadow-[0_0_12px_rgba(168,85,247,0.75)] transition-all duration-500"
                      style={{
                        width: `${goalPct > 0 ? Math.max(4, goalPct) : 0}%`,
                      }}
                    />
                  </div>

                  <span className="w-20 shrink-0 text-right font-mono text-[11px] text-slate-400 tabular-nums">
                    {day.sessionsCount}{" "}
                    {day.sessionsCount === 1 ? "session" : "sessions"}
                  </span>

                  <span className="w-11 shrink-0 text-right font-mono font-semibold text-white tabular-nums">
                    {day.hours.toFixed(1)}h
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right 5 Cols: Task Completion Statistics & Subject Adherence */}
        <section className="glass-card flex flex-col justify-between rounded-2xl p-5 lg:col-span-5">
          <div>
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3.5">
              <div>
                <h2 className="text-sm font-bold tracking-tight text-white">
                  Task Completion Statistics
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Homework status &amp; subject target adherence
                </p>
              </div>
              <span className="rounded-full border border-white/[0.1] bg-white/[0.05] px-2.5 py-0.5 text-[10px] font-semibold text-slate-300">
                Summary
              </span>
            </div>

            {/* Overall Assignment Progress Box */}
            <div className="glass-subcard mt-4 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">
                  Overall Assignment Progress
                </span>
                <span className="font-mono text-slate-300 tabular-nums">
                  {data.completedTasksCount}/{totalTasks} ({taskCompletionRate}
                  %)
                </span>
              </div>

              <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-white/[0.08] p-0.5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 shadow-[0_0_14px_rgba(52,211,153,0.75)] transition-all duration-500"
                  style={{
                    width: `${
                      taskCompletionRate > 0
                        ? Math.max(4, taskCompletionRate)
                        : 0
                    }%`,
                  }}
                />
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/[0.08] pt-3 text-[11px]">
                <div>
                  <span className="text-slate-400">Completed: </span>
                  <span className="font-mono font-semibold text-emerald-300">
                    {data.completedTasksCount}
                  </span>
                </div>
                <div className="text-center">
                  <span className="text-slate-400">Pending: </span>
                  <span className="font-mono font-semibold text-white">
                    {data.pendingTasksCount}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400">High Priority: </span>
                  <span className="font-mono font-semibold text-amber-300">
                    {data.highPriorityPendingCount}/{data.pendingTasksCount}
                  </span>
                </div>
              </div>
            </div>

            {/* Subject Weekly Target Adherence */}
            {data.subjectBreakdown.length > 0 && (
              <div className="mt-4 space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Weekly Subject Goal Adherence
                </p>
                {data.subjectBreakdown.map((subj) => {
                  const dotGlow =
                    DOT_GLOW_CLASSES[subj.color] ?? DOT_GLOW_CLASSES.violet;
                  const barGradient =
                    SUBJECT_BAR_GRADIENTS[subj.color] ??
                    SUBJECT_BAR_GRADIENTS.violet;

                  return (
                    <div key={subj.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-2 font-medium text-white">
                          <span
                            className={cn("h-2 w-2 rounded-full", dotGlow)}
                          />
                          {subj.name}
                        </span>
                        <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                          {subj.loggedHoursThisWeek}h /{" "}
                          {subj.targetHoursPerWeek}h ({subj.completionPercent}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08] p-0.5">
                        <div
                          className={cn(
                            "h-full rounded-full bg-gradient-to-r transition-all duration-500",
                            barGradient,
                          )}
                          style={{
                            width: `${
                              subj.completionPercent > 0
                                ? Math.max(4, subj.completionPercent)
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
