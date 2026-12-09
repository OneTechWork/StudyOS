"use client";

import * as React from "react";
import Link from "next/link";
import {
  Flame,
  Clock,
  CheckSquare,
  GraduationCap,
  CalendarDays,
  Timer,
  ArrowUpRight,
  MapPin,
  Plus,
  Sparkles,
  CheckCircle2,
  Share2,
} from "lucide-react";
import { SUBJECT_COLOR_MAP, cn } from "@/lib/utils";
import type { WorkspaceAnalyticsData } from "@/lib/queries/analytics";
import {
  StudyWaveChart,
  SubjectMixDonut,
  getSubjectHexColor,
  type WavePoint,
  type DonutSegment,
} from "./glass-charts";
import { ShareStudyCardModal } from "./share-study-card-modal";
import { SmartPlanModal } from "./smart-plan-modal";

export interface DashboardOverviewProps {
  data: WorkspaceAnalyticsData;
}

function formatMinutesLabel(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hrs = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem === 0 ? `${hrs}h` : `${hrs}h ${rem}m`;
}

function formatShortDate(dateStr: string): string {
  const parsed = new Date(`${dateStr}T00:00:00`);
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function getHeatmapCellStyle(minutes: number): string {
  if (minutes <= 0) {
    return "border-white/[0.06] bg-white/[0.04] hover:border-white/25";
  }
  if (minutes < 45) {
    return "border-violet-400/35 bg-violet-500/35 hover:border-violet-300";
  }
  if (minutes < 120) {
    return "border-purple-400/55 bg-purple-500/70 shadow-[0_0_8px_rgba(168,85,247,0.45)] hover:border-purple-200";
  }
  return "border-cyan-300/70 bg-gradient-to-br from-cyan-400 to-violet-500 shadow-[0_0_10px_rgba(34,211,238,0.6)] hover:border-white";
}

export function DashboardOverview({ data }: DashboardOverviewProps) {
  const [feedTab, setFeedTab] = React.useState<"classes" | "tasks">("classes");
  const [shareModalOpen, setShareModalOpen] = React.useState(false);
  const [smartPlanOpen, setSmartPlanOpen] = React.useState(false);

  const weeklyLoggedHours =
    Math.round((data.focusedWeekMinutes / 60) * 10) / 10;
  const subjectTrackedMinutesThisWeek = Math.max(
    0,
    data.focusedWeekMinutes - data.generalStudyMinutesThisWeek,
  );
  const subjectTrackedHoursThisWeek =
    Math.round((subjectTrackedMinutesThisWeek / 60) * 10) / 10;
  const generalStudyHoursThisWeek =
    Math.round((data.generalStudyMinutesThisWeek / 60) * 10) / 10;

  const weeklyGoalPercent =
    data.weeklyTargetHours > 0
      ? Math.min(
          100,
          Math.round(
            (subjectTrackedMinutesThisWeek / (data.weeklyTargetHours * 60)) *
              100,
          ),
        )
      : 0;

  const firstName = data.studentName.split(" ")[0] || "Student";

  const waveData: WavePoint[] = React.useMemo(() => {
    if (data.subjectBreakdown.length === 0) {
      return [
        { name: "Mon", loggedHours: 0, targetHours: 1.5 },
        { name: "Tue", loggedHours: 0, targetHours: 2 },
        { name: "Wed", loggedHours: 0, targetHours: 1.5 },
        { name: "Thu", loggedHours: 0, targetHours: 2.5 },
        { name: "Fri", loggedHours: 0, targetHours: 2 },
      ];
    }

    return data.subjectBreakdown.map((subj) => ({
      name: subj.name.length > 10 ? `${subj.name.slice(0, 9)}…` : subj.name,
      loggedHours: subj.loggedHoursThisWeek,
      targetHours: subj.targetHoursPerWeek,
    }));
  }, [data.subjectBreakdown]);

  const donutSegments: DonutSegment[] = React.useMemo(() => {
    const generalHours =
      Math.round((data.generalStudyMinutesThisWeek / 60) * 10) / 10;
    const totalSubjectLogged = data.subjectBreakdown.reduce(
      (acc, s) => acc + s.loggedHoursThisWeek,
      0,
    );
    const totalLogged = totalSubjectLogged + generalHours;

    if (data.subjectBreakdown.length === 0 && generalHours <= 0) {
      return [
        { name: "No Subjects", value: 1, percent: 100, colorHex: "#334155" },
      ];
    }

    const rawSlices: Array<{ name: string; value: number; colorHex: string }> =
      totalLogged > 0
        ? [
            ...data.subjectBreakdown
              .filter((s) => s.loggedHoursThisWeek > 0)
              .map((s) => ({
                name: s.name,
                value: s.loggedHoursThisWeek,
                colorHex: getSubjectHexColor(s.color),
              })),
            ...(generalHours > 0
              ? [
                  {
                    name: "General Study",
                    value: generalHours,
                    colorHex: "#64748b",
                  },
                ]
              : []),
          ].sort((a, b) => b.value - a.value)
        : data.subjectBreakdown
            .map((s) => ({
              name: s.name,
              value: Math.max(0.5, s.targetHoursPerWeek),
              colorHex: getSubjectHexColor(s.color),
            }))
            .sort((a, b) => b.value - a.value);

    const consolidated =
      rawSlices.length > 4
        ? [
            ...rawSlices.slice(0, 4),
            {
              name: "Other",
              value: rawSlices
                .slice(4)
                .reduce((sum, item) => sum + item.value, 0),
              colorHex: "#64748b",
            },
          ]
        : rawSlices;

    const denom = consolidated.reduce((sum, item) => sum + item.value, 0);
    return consolidated.map((item) => ({
      name: item.name,
      value: Math.max(0.1, item.value),
      percent: denom > 0 ? Math.round((item.value / denom) * 100) : 0,
      colorHex: item.colorHex,
    }));
  }, [data.subjectBreakdown, data.generalStudyMinutesThisWeek]);

  const liveHighlight = React.useMemo(() => {
    if (data.upcomingExams.length > 0) {
      const nextExam = data.upcomingExams[0];
      return {
        title: `Next Exam: ${nextExam.title}`,
        subtitle: `${nextExam.subjectName ?? "Subject"} • ${
          nextExam.daysLeft === 0 ? "Today" : `${nextExam.daysLeft}d remaining`
        }`,
        href: "/exams",
      };
    }
    if (data.priorityTasks.length > 0) {
      const topTask = data.priorityTasks[0];
      return {
        title: `Priority: ${topTask.title}`,
        subtitle: `${topTask.subjectName ?? "Task"} • ${topTask.priority.toUpperCase()}`,
        href: "/tasks",
      };
    }
    return {
      title: "Workspace Synced",
      subtitle: `${data.studyStreakDays} day streak • Ready to focus`,
      href: "/focus",
    };
  }, [data.upcomingExams, data.priorityTasks, data.studyStreakDays]);

  return (
    <div className="relative space-y-6">
      {/* Ambient Glowing Light Orbs Directly Behind Glass Cards for True Refraction */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute left-[6%] top-6 h-56 w-56 rounded-full bg-violet-500/20 blur-[95px]" />
        <div className="absolute right-[10%] top-12 h-60 w-60 rounded-full bg-cyan-500/15 blur-[100px]" />
        <div className="absolute left-[32%] top-[44%] h-64 w-72 rounded-full bg-purple-600/20 blur-[110px]" />
        <div className="absolute bottom-6 right-[22%] h-56 w-64 rounded-full bg-fuchsia-500/15 blur-[100px]" />
      </div>

      {/* Top Hero Header + Smart Plan + Share Streak Button */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Welcome back,{" "}
              <span className="bg-gradient-to-r from-white via-violet-200 to-purple-300 bg-clip-text text-transparent">
                {firstName}
              </span>
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.22)]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
              Live
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            {data.className
              ? `${data.className} • Academic performance, schedule & daily priorities`
              : "Here’s what’s happening across your study workspace today."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={liveHighlight.href}
            className="glass-card hidden xl:flex items-center gap-3 rounded-2xl px-3.5 py-2"
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-emerald-400/40 bg-emerald-500/20 text-emerald-300 shadow-[0_0_14px_rgba(52,211,153,0.35)]">
              <CheckCircle2 className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white leading-tight">
                {liveHighlight.title}
              </p>
              <p className="mt-0.5 truncate text-[10px] text-slate-400 leading-tight">
                {liveHighlight.subtitle}
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setSmartPlanOpen(true)}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-cyan-300/40 bg-cyan-500/15 px-4 text-xs font-semibold text-cyan-200 shadow-[0_0_18px_rgba(34,211,238,0.25)] backdrop-blur-xl transition-all hover:border-cyan-300/70 hover:bg-cyan-500/25 hover:text-white cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
            <span>Smart Plan</span>
          </button>

          <button
            type="button"
            onClick={() => setShareModalOpen(true)}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-white/[0.14] bg-white/[0.06] px-4 text-xs font-semibold text-white backdrop-blur-xl transition-all hover:border-violet-400/55 hover:bg-violet-500/20 hover:shadow-[0_0_20px_rgba(139,92,246,0.35)] cursor-pointer"
          >
            <Share2 className="h-3.5 w-3.5 text-cyan-300" />
            <span>Share Progress</span>
          </button>

          <Link
            href="/focus"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 text-xs font-semibold text-white shadow-[0_0_26px_rgba(139,92,246,0.58),inset_0_1px_1px_rgba(255,255,255,0.35)] transition-all hover:scale-[1.02] hover:shadow-[0_0_34px_rgba(167,139,250,0.8)]"
          >
            <Timer className="h-4 w-4" />
            <span>Start Focus</span>
          </Link>
        </div>
      </div>

      {/* Top KPI Row: 4 Frosted Glass Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-medium text-slate-300/90">
                Focused Today
              </span>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
                {formatMinutesLabel(data.focusedTodayMinutes)}
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-300/40 bg-gradient-to-br from-cyan-400/30 to-teal-500/20 text-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.42)]">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-cyan-300">
            {subjectTrackedHoursThisWeek}h / {data.weeklyTargetHours}h subject
            goal ({weeklyGoalPercent}%)
            {generalStudyHoursThisWeek > 0
              ? ` • +${generalStudyHoursThisWeek}h General`
              : ""}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-medium text-slate-300/90">
                Study Streak
              </span>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
                {data.studyStreakDays}{" "}
                <span className="font-sans text-xs font-normal text-slate-400">
                  {data.studyStreakDays === 1 ? "day" : "days"}
                </span>
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-300/45 bg-gradient-to-br from-violet-500/35 to-purple-600/25 text-violet-300 shadow-[0_0_22px_rgba(139,92,246,0.5)]">
              <Flame className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-violet-300">
            Best streak: {data.bestStreakDays}d • {data.totalSessionsCount}{" "}
            sessions
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-medium text-slate-300/90">
                Pending Tasks
              </span>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
                {data.pendingTasksCount}
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-pink-300/40 bg-gradient-to-br from-pink-500/35 to-rose-500/20 text-pink-300 shadow-[0_0_20px_rgba(236,72,153,0.42)]">
              <CheckSquare className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-pink-300">
            {data.overdueTasksCount > 0 ? (
              <span className="text-rose-400">
                {data.overdueTasksCount} overdue deadline
              </span>
            ) : (
              `${data.completedTasksCount} completed total`
            )}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-medium text-slate-300/90">
                Upcoming Exams
              </span>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
                {data.upcomingExamsCount}
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-300/40 bg-gradient-to-br from-emerald-400/30 to-teal-500/20 text-emerald-300 shadow-[0_0_20px_rgba(52,211,153,0.42)]">
              <GraduationCap className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-emerald-300">
            {data.upcomingExamsCount > 0
              ? `Avg readiness: ${data.averageExamReadiness}%`
              : "No exams scheduled"}
          </p>
        </div>
      </div>

      {/* Middle Row: 8-Col Glowing Wave Chart + 4-Col Donut Ring */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="glass-card rounded-2xl p-5 lg:col-span-8">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-white">
                Study Performance
              </h2>
              <p className="text-[11px] text-slate-400">
                Weekly logged hours vs. subject target curve
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-slate-300">
                <span className="h-2 w-2 rounded-full bg-gradient-to-r from-cyan-400 to-fuchsia-500 shadow-[0_0_8px_#a855f7]" />
                Logged
              </span>
              <Link
                href="/analytics"
                className="inline-flex items-center gap-1 rounded-full border border-white/[0.12] bg-white/[0.05] px-3 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:border-violet-400/50 hover:text-white"
              >
                <span>Full Analytics</span>
                <ArrowUpRight className="h-3 w-3 text-violet-300" />
              </Link>
            </div>
          </div>

          <StudyWaveChart data={waveData} />
        </section>

        <section className="glass-card flex flex-col justify-between rounded-2xl p-5 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold tracking-tight text-white">
              Subject Mix
            </h2>
            <Link
              href="/subjects"
              className="text-[11px] font-medium text-violet-300 hover:text-white"
            >
              Manage
            </Link>
          </div>

          <div className="my-2">
            <SubjectMixDonut
              segments={donutSegments}
              centerValue={`${weeklyLoggedHours}h`}
              centerLabel="this week"
            />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-1">
            {donutSegments.map((seg, idx) => (
              <div
                key={`legend-${idx}`}
                className="inline-flex items-center gap-1.5 text-[11px] text-slate-200"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{
                    backgroundColor: seg.colorHex,
                    boxShadow: `0 0 8px ${seg.colorHex}`,
                  }}
                />
                <span className="max-w-[85px] truncate">{seg.name}</span>
                <span className="font-mono text-slate-400">{seg.percent}%</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 90-Day Study Consistency Heatmap */}
      <section className="glass-card rounded-2xl p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold tracking-tight text-white">
                90-Day Study Consistency
              </h2>
              <span className="rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-violet-200">
                {data.activeDaysLast90} / 90 active days
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Every block represents a day of logged focus sessions. Hover any
              square for exact minutes.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] text-slate-400">Less</span>
            <span className="h-3 w-3 rounded-[4px] border border-white/[0.06] bg-white/[0.04]" />
            <span className="h-3 w-3 rounded-[4px] border border-violet-400/35 bg-violet-500/35" />
            <span className="h-3 w-3 rounded-[4px] border border-purple-400/55 bg-purple-500/70" />
            <span className="h-3 w-3 rounded-[4px] border border-cyan-300/70 bg-gradient-to-br from-cyan-400 to-violet-500" />
            <span className="text-[10px] text-slate-400">More</span>

            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              className="ml-2 inline-flex items-center gap-1.5 rounded-full border border-violet-400/40 bg-violet-500/15 px-3 py-1 text-[11px] font-semibold text-violet-200 transition-colors hover:bg-violet-500/25 hover:text-white cursor-pointer"
            >
              <Share2 className="h-3 w-3" />
              <span>Share Card</span>
            </button>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto pb-1">
          <div className="grid min-w-[640px] grid-flow-col grid-rows-6 gap-1.5">
            {data.last90Days.map((day) => (
              <div
                key={day.dateKey}
                title={`${day.fullDateLabel}: ${
                  day.minutes > 0
                    ? `${formatMinutesLabel(day.minutes)} (${day.sessionsCount} ${
                        day.sessionsCount === 1 ? "session" : "sessions"
                      })`
                    : "No study logged"
                }`}
                className={cn(
                  "h-4 w-4 rounded-[5px] border transition-transform duration-150 hover:scale-125",
                  getHeatmapCellStyle(day.minutes),
                )}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Bottom Row: 8-Col Glass Schedule/Tasks Feed + 4-Col Weekly Goal & Exams */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="glass-card rounded-2xl p-5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFeedTab("classes")}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                  feedTab === "classes"
                    ? "border border-violet-400/50 bg-gradient-to-r from-violet-600/85 to-purple-600/75 text-white shadow-[0_0_20px_rgba(139,92,246,0.5)]"
                    : "border border-white/[0.1] bg-white/[0.04] text-slate-300 hover:text-white",
                )}
              >
                Today&apos;s Classes ({data.todaysClasses.length})
              </button>

              <button
                type="button"
                onClick={() => setFeedTab("tasks")}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                  feedTab === "tasks"
                    ? "border border-violet-400/50 bg-gradient-to-r from-violet-600/85 to-purple-600/75 text-white shadow-[0_0_20px_rgba(139,92,246,0.5)]"
                    : "border border-white/[0.1] bg-white/[0.04] text-slate-300 hover:text-white",
                )}
              >
                Priority Tasks ({data.priorityTasks.length})
              </button>
            </div>

            <Link
              href={feedTab === "classes" ? "/timetable" : "/tasks"}
              className="inline-flex items-center gap-1 text-xs font-medium text-violet-300 hover:text-white"
            >
              <span>
                {feedTab === "classes" ? "Full Timetable" : "All Tasks"}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {feedTab === "classes" ? (
            data.todaysClasses.length === 0 ? (
              <div className="py-10 text-center">
                <CalendarDays className="mx-auto h-7 w-7 text-violet-400/80" />
                <p className="mt-2 text-xs text-slate-300">
                  No classes scheduled for today.
                </p>
                <Link
                  href="/timetable"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-violet-400/40 bg-violet-500/15 px-3.5 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Schedule Class Period</span>
                </Link>
              </div>
            ) : (
              <ul className="mt-3 space-y-2">
                {data.todaysClasses.map((cls) => {
                  const style = SUBJECT_COLOR_MAP[cls.subjectColor];
                  const initial = cls.subjectName.charAt(0).toUpperCase();

                  return (
                    <li
                      key={cls.id}
                      className="glass-subcard flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 transition-colors hover:border-violet-400/30"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className={cn(
                            "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-bold",
                            style.badge,
                          )}
                        >
                          {initial}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-white">
                            {cls.subjectName}
                          </p>
                          <p className="mt-0.5 flex items-center gap-2 truncate text-[11px] text-slate-400">
                            <span>{cls.topic || "Scheduled period"}</span>
                            {cls.room && (
                              <span className="inline-flex items-center gap-1 text-slate-500">
                                <MapPin className="h-3 w-3" />
                                {cls.room}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>

                      <span className="shrink-0 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-3 py-1 font-mono text-[11px] font-semibold text-cyan-300 tabular-nums">
                        {cls.startTime} – {cls.endTime}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )
          ) : data.priorityTasks.length === 0 ? (
            <div className="py-10 text-center">
              <Sparkles className="mx-auto h-7 w-7 text-violet-400/80" />
              <p className="mt-2 text-xs text-slate-300">
                All caught up! No pending tasks.
              </p>
              <Link
                href="/tasks"
                className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-violet-400/40 bg-violet-500/15 px-3.5 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Task</span>
              </Link>
            </div>
          ) : (
            <ul className="mt-3 space-y-2">
              {data.priorityTasks.map((task) => {
                const style = task.subjectColor
                  ? SUBJECT_COLOR_MAP[task.subjectColor]
                  : SUBJECT_COLOR_MAP.violet;
                const initial = (task.subjectName || task.title)
                  .charAt(0)
                  .toUpperCase();

                return (
                  <li
                    key={task.id}
                    className="glass-subcard flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 transition-colors hover:border-violet-400/30"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-bold",
                          style.badge,
                        )}
                      >
                        {initial}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-white">
                          {task.title}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-400">
                          {task.subjectName ?? "General"}
                          {task.isRecurring
                            ? " • Routine Today"
                            : task.dueDate
                              ? ` • Due ${formatShortDate(task.dueDate)}`
                              : ""}
                        </p>
                      </div>
                    </div>

                    <span
                      className={cn(
                        "shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                        task.priority === "high"
                          ? "border-rose-400/35 bg-rose-500/15 text-rose-300"
                          : task.priority === "medium"
                            ? "border-amber-400/35 bg-amber-500/15 text-amber-300"
                            : "border-cyan-400/35 bg-cyan-500/15 text-cyan-300",
                      )}
                    >
                      {task.priority}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="glass-card flex flex-col justify-between rounded-2xl p-5 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold tracking-tight text-white">
                Weekly goal
              </h2>
              <span className="font-mono text-xs font-semibold text-violet-300">
                {weeklyGoalPercent}%
              </span>
            </div>

            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-white tabular-nums">
                {subjectTrackedHoursThisWeek}h
              </span>
              <span className="text-xs text-slate-400">
                of {data.weeklyTargetHours}h subject target
              </span>
            </div>

            {generalStudyHoursThisWeek > 0 && (
              <p className="mt-1 text-[11px] text-slate-400">
                +{generalStudyHoursThisWeek}h General Study ({weeklyLoggedHours}
                h total focused)
              </p>
            )}

            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white/[0.08] p-0.5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-violet-500 to-fuchsia-500 shadow-[0_0_16px_rgba(168,85,247,0.8)] transition-all duration-500"
                style={{
                  width: `${weeklyGoalPercent > 0 ? Math.max(4, weeklyGoalPercent) : 0}%`,
                }}
              />
            </div>
          </div>

          <div className="mt-5 border-t border-white/[0.08] pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">
                Exam Countdowns
              </span>
              <Link
                href="/exams"
                className="text-[11px] font-medium text-violet-300 hover:text-white"
              >
                All Exams
              </Link>
            </div>

            {data.upcomingExams.length === 0 ? (
              <p className="mt-3 text-[11px] text-slate-400">
                No upcoming exams scheduled.
              </p>
            ) : (
              <ul className="mt-2.5 space-y-2.5">
                {data.upcomingExams.slice(0, 2).map((exam) => (
                  <li
                    key={exam.id}
                    className="glass-subcard rounded-xl px-3.5 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-white">
                        {exam.title}
                      </p>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold",
                          exam.daysLeft <= 3
                            ? "bg-rose-500/20 text-rose-300"
                            : "bg-violet-500/20 text-violet-300",
                        )}
                      >
                        {exam.daysLeft === 0
                          ? "Today"
                          : `${exam.daysLeft}d left`}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400">
                      <span>{exam.subjectName ?? "Exam"}</span>
                      <span className="font-mono text-slate-300">
                        Readiness {exam.readinessPercent}%
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Shareable Study Proof Card Modal */}
      <ShareStudyCardModal
        open={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        data={data}
      />

      {/* Smart Daily Study Plan Generator Modal */}
      <SmartPlanModal
        open={smartPlanOpen}
        onClose={() => setSmartPlanOpen(false)}
        data={data}
      />
    </div>
  );
}
