"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  CalendarDays,
  Clock,
  MapPin,
  Pencil,
  Trash2,
  BookOpen,
  Loader2,
  Sparkles,
  Repeat,
} from "lucide-react";
import type { Subject, SubjectColor } from "@/types";
import { cn } from "@/lib/utils";
import { DAYS_OF_WEEK, type TimetablePeriod } from "@/lib/constants/timetable";
import {
  createTimetablePeriodAction,
  updateTimetablePeriodAction,
  syncTimetableBatchAction,
  deleteTimetablePeriodsAction,
} from "@/lib/actions/timetable";
import { Modal } from "@/components/ui/modal";
import {
  TimetableModal,
  type TimetableFormValues,
} from "@/components/timetable/timetable-modal";
import { useToast } from "@/components/ui/toast-provider";

export interface TimetableManagerProps {
  subjects: Subject[];
  periods: TimetablePeriod[];
  defaultPeriodMinutes?: number;
}

const DOT_GLOW_CLASSES: Record<SubjectColor, string> = {
  violet: "bg-violet-400 shadow-[0_0_8px_#a78bfa]",
  blue: "bg-sky-400 shadow-[0_0_8px_#38bdf8]",
  emerald: "bg-emerald-400 shadow-[0_0_8px_#34d399]",
  amber: "bg-amber-400 shadow-[0_0_8px_#fbbf24]",
  rose: "bg-pink-400 shadow-[0_0_8px_#f472b6]",
  cyan: "bg-cyan-400 shadow-[0_0_8px_#22d3ee]",
};

const CODE_TEXT_CLASSES: Record<SubjectColor, string> = {
  violet: "text-violet-300",
  blue: "text-sky-300",
  emerald: "text-emerald-300",
  amber: "text-amber-300",
  rose: "text-pink-300",
  cyan: "text-cyan-300",
};

function getTodayDayIndex(): number {
  const jsDay = new Date().getDay(); // 0 = Sunday, 1 = Monday ... 6 = Saturday
  return jsDay === 0 ? 6 : jsDay - 1;
}

function calculateDurationMinutes(startTime: string, endTime: string): number {
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);
  const diff = eh * 60 + em - (sh * 60 + sm);
  return diff > 0 ? diff : 0;
}

function formatDurationLabel(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}

function getBatchSignature(period: TimetablePeriod): string {
  return [
    period.subjectId,
    period.startTime,
    period.endTime,
    period.topic.trim().toLowerCase(),
    period.room.trim().toLowerCase(),
  ].join("|");
}

function getPeriodGroupKey(period: TimetablePeriod): string {
  if (period.batchId) {
    return `batch:${period.batchId}`;
  }
  return `legacy:${getBatchSignature(period)}`;
}

function formatDaysShortLabel(days: number[]): string {
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === 7) return "Every Day";
  if (
    sorted.length === 6 &&
    sorted[0] === 0 &&
    sorted[1] === 1 &&
    sorted[2] === 2 &&
    sorted[3] === 3 &&
    sorted[4] === 4 &&
    sorted[5] === 5
  ) {
    return "Mon – Sat";
  }
  return sorted
    .map((d) => DAYS_OF_WEEK.find((day) => day.value === d)?.shortLabel ?? "")
    .join(", ");
}

export function TimetableManager({
  subjects,
  periods,
  defaultPeriodMinutes = 60,
}: TimetableManagerProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const todayIndex = React.useMemo(() => getTodayDayIndex(), []);

  const [selectedDayFilter, setSelectedDayFilter] = React.useState<
    "all" | number
  >("all");

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingPeriod, setEditingPeriod] =
    React.useState<TimetablePeriod | null>(null);
  const [defaultDay, setDefaultDay] = React.useState<number>(todayIndex);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [modalError, setModalError] = React.useState<string | null>(null);

  const [deletingPeriod, setDeletingPeriod] =
    React.useState<TimetablePeriod | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const subjectById = React.useMemo(() => {
    const map = new Map<string, Subject>();
    for (const subject of subjects) {
      map.set(subject.id, subject);
    }
    return map;
  }, [subjects]);

  // Group matching weekly slots by durable batchId (with fallback signature for legacy rows)
  const batchSiblingsMap = React.useMemo(() => {
    const map = new Map<string, TimetablePeriod[]>();
    for (const period of periods) {
      const key = getPeriodGroupKey(period);
      const list = map.get(key) ?? [];
      list.push(period);
      map.set(key, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.dayOfWeek - b.dayOfWeek);
    }
    return map;
  }, [periods]);

  const editingSiblings = React.useMemo(() => {
    if (!editingPeriod) return [];
    return (
      batchSiblingsMap.get(getPeriodGroupKey(editingPeriod)) ?? [editingPeriod]
    );
  }, [editingPeriod, batchSiblingsMap]);

  const deletingSiblings = React.useMemo(() => {
    if (!deletingPeriod) return [];
    return (
      batchSiblingsMap.get(getPeriodGroupKey(deletingPeriod)) ?? [
        deletingPeriod,
      ]
    );
  }, [deletingPeriod, batchSiblingsMap]);

  const totalWeeklyMinutes = periods.reduce(
    (sum, p) => sum + calculateDurationMinutes(p.startTime, p.endTime),
    0,
  );
  const totalWeeklyHours = Math.round((totalWeeklyMinutes / 60) * 10) / 10;
  const todaysClassesCount = periods.filter(
    (p) => p.dayOfWeek === todayIndex,
  ).length;

  const visibleDays =
    selectedDayFilter === "all"
      ? DAYS_OF_WEEK
      : DAYS_OF_WEEK.filter((d) => d.value === selectedDayFilter);

  const handleOpenAdd = (dayIndex?: number) => {
    setEditingPeriod(null);
    setDefaultDay(
      typeof dayIndex === "number"
        ? dayIndex
        : selectedDayFilter === "all"
          ? todayIndex
          : selectedDayFilter,
    );
    setModalError(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (period: TimetablePeriod) => {
    setEditingPeriod(period);
    setDefaultDay(period.dayOfWeek);
    setModalError(null);
    setModalOpen(true);
  };

  const handleSavePeriod = async (values: TimetableFormValues) => {
    if (isSubmitting) return;

    setIsSubmitting(true);
    setModalError(null);

    try {
      const result = editingPeriod
        ? values.applyToAllBatchDays &&
          (editingSiblings.length > 1 || values.daysOfWeek.length > 1)
          ? await syncTimetableBatchAction({
              subjectId: values.subjectId,
              daysOfWeek: values.daysOfWeek,
              startTime: values.startTime,
              endTime: values.endTime,
              topic: values.topic,
              room: values.room,
              existingPeriodIds: editingSiblings.map((s) => s.id),
            })
          : await updateTimetablePeriodAction(editingPeriod.id, {
              subjectId: values.subjectId,
              dayOfWeek: values.daysOfWeek[0] ?? editingPeriod.dayOfWeek,
              daysOfWeek: [values.daysOfWeek[0] ?? editingPeriod.dayOfWeek],
              startTime: values.startTime,
              endTime: values.endTime,
              topic: values.topic,
              room: values.room,
            })
        : await createTimetablePeriodAction({
            subjectId: values.subjectId,
            daysOfWeek: values.daysOfWeek,
            startTime: values.startTime,
            endTime: values.endTime,
            topic: values.topic,
            room: values.room,
          });

      if (!result.success) {
        setModalError(result.error ?? "Unable to save class period.");
        setIsSubmitting(false);
        return;
      }

      const subjectName =
        subjectById.get(values.subjectId)?.name ?? "Class period";
      const daysSummary = formatDaysShortLabel(values.daysOfWeek);

      setModalOpen(false);
      setEditingPeriod(null);
      showToast(
        editingPeriod
          ? `Updated ${subjectName} (${daysSummary}).`
          : `Scheduled ${subjectName} on ${daysSummary} (${values.startTime} – ${values.endTime}).`,
        "success",
      );
      router.refresh();
    } catch {
      setModalError("Network error while saving period. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async (deleteAllBatchDays: boolean) => {
    if (!deletingPeriod || isDeleting) return;

    setIsDeleting(true);

    try {
      const targetIds =
        deleteAllBatchDays && deletingSiblings.length > 1
          ? deletingSiblings.map((s) => s.id)
          : [deletingPeriod.id];

      const result = await deleteTimetablePeriodsAction(targetIds);
      if (!result.success) {
        showToast(result.error ?? "Unable to delete class period.", "error");
      } else {
        showToast(
          targetIds.length > 1
            ? `Removed all ${targetIds.length} weekly slots for this batch.`
            : "Class period removed from your timetable.",
          "success",
        );
        router.refresh();
      }
    } catch {
      showToast(
        "Network error while deleting period. Please try again.",
        "error",
      );
    } finally {
      setIsDeleting(false);
      setDeletingPeriod(null);
    }
  };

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
              Weekly{" "}
              <span className="bg-gradient-to-r from-white via-violet-200 to-purple-300 bg-clip-text text-transparent">
                Timetable
              </span>
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.22)]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
              Auto-Repeats Weekly
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Set your classes &amp; coaching batches once (Mon–Sat or custom
            days) — repeats every week with automatic reminders.
          </p>
        </div>

        {subjects.length > 0 && (
          <button
            type="button"
            onClick={() => handleOpenAdd()}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 text-xs font-semibold text-white shadow-[0_0_26px_rgba(139,92,246,0.58),inset_0_1px_1px_rgba(255,255,255,0.35)] transition-all hover:scale-[1.02] hover:shadow-[0_0_34px_rgba(167,139,250,0.8)] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Class / Batch</span>
          </button>
        )}
      </div>

      {/* Top 3 Frosted Glass KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-300/90">
                Weekly Class Periods
              </p>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
                {periods.length}
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-300/45 bg-gradient-to-br from-violet-500/35 to-purple-600/25 text-violet-300 shadow-[0_0_22px_rgba(139,92,246,0.5)]">
              <CalendarDays className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-violet-300">
            Active every week automatically
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-300/90">
                Scheduled Study Hours
              </p>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
                {totalWeeklyHours}h
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-300/40 bg-gradient-to-br from-cyan-400/30 to-teal-500/20 text-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.42)]">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-cyan-300">
            Total weekly classroom &amp; batch hours
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-300/90">
                Today ({DAYS_OF_WEEK[todayIndex]?.label})
              </p>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
                {todaysClassesCount}{" "}
                <span className="font-sans text-xs font-normal text-slate-400">
                  {todaysClassesCount === 1 ? "class" : "classes"}
                </span>
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-300/40 bg-gradient-to-br from-emerald-400/30 to-teal-500/20 text-emerald-300 shadow-[0_0_20px_rgba(52,211,153,0.42)]">
              <Sparkles className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-emerald-300">
            Active sessions scheduled today
          </p>
        </div>
      </div>

      {/* Guard when student has not created any subjects yet */}
      {subjects.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center rounded-2xl px-6 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-300/45 bg-gradient-to-br from-violet-500/35 to-purple-600/25 text-violet-200 shadow-[0_0_24px_rgba(139,92,246,0.5)]">
            <BookOpen className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-bold text-white">
            Add subjects before building your timetable
          </h2>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
            Every timetable period links to one of your subjects. Create your
            subjects first, then schedule your weekly batches here.
          </p>
          <Link
            href="/subjects"
            className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.55)] transition-all hover:scale-[1.02]"
          >
            <Plus className="h-4 w-4" />
            <span>Go to Subjects</span>
          </Link>
        </div>
      ) : (
        <>
          {/* Frosted Glass Day Filter Pill Bar */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedDayFilter("all")}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                selectedDayFilter === "all"
                  ? "border-violet-400/55 bg-gradient-to-r from-violet-600/85 to-purple-600/75 text-white shadow-[0_0_20px_rgba(139,92,246,0.5)]"
                  : "border-white/[0.09] bg-white/[0.04] text-slate-300 backdrop-blur-md hover:border-violet-400/35 hover:bg-white/[0.07] hover:text-white",
              )}
            >
              <span>All Week</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 font-mono text-[10px]",
                  selectedDayFilter === "all"
                    ? "bg-white/20 text-white"
                    : "bg-white/[0.06] text-slate-400",
                )}
              >
                {periods.length}
              </span>
            </button>

            {DAYS_OF_WEEK.map((day) => {
              const count = periods.filter(
                (p) => p.dayOfWeek === day.value,
              ).length;
              const isSelected = selectedDayFilter === day.value;
              const isToday = day.value === todayIndex;

              return (
                <button
                  key={day.value}
                  type="button"
                  onClick={() => setSelectedDayFilter(day.value)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                    isSelected
                      ? "border-violet-400/55 bg-gradient-to-r from-violet-600/85 to-purple-600/75 text-white shadow-[0_0_20px_rgba(139,92,246,0.5)]"
                      : "border-white/[0.09] bg-white/[0.04] text-slate-300 backdrop-blur-md hover:border-violet-400/35 hover:bg-white/[0.07] hover:text-white",
                  )}
                >
                  <span>{day.shortLabel}</span>
                  {isToday && (
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />
                  )}
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 font-mono text-[10px]",
                      isSelected
                        ? "bg-white/20 text-white"
                        : "bg-white/[0.06] text-slate-400",
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Empty Timetable State or Frosted Weekly Schedule Grid */}
          {periods.length === 0 ? (
            <div className="glass-card flex flex-col items-center justify-center rounded-2xl px-6 py-14 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-300/45 bg-gradient-to-br from-violet-500/35 to-purple-600/25 text-violet-200 shadow-[0_0_24px_rgba(139,92,246,0.5)]">
                <CalendarDays className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-bold text-white">
                No classes scheduled yet
              </h2>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
                Add your coaching batch or study slot once for Mon–Sat and
                StudyOS will repeat it every week with on-time reminders.
              </p>
              <button
                type="button"
                onClick={() => handleOpenAdd()}
                className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.55)] transition-all hover:scale-[1.02] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Add First Class / Batch</span>
              </button>
            </div>
          ) : (
            <div
              className={cn(
                "grid gap-5",
                selectedDayFilter === "all"
                  ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-3"
                  : "grid-cols-1",
              )}
            >
              {visibleDays.map((day) => {
                const dayPeriods = periods.filter(
                  (p) => p.dayOfWeek === day.value,
                );
                const isToday = day.value === todayIndex;

                return (
                  <section
                    key={day.value}
                    className={cn(
                      "glass-card flex flex-col rounded-2xl p-5",
                      isToday &&
                        "border-violet-400/45 shadow-[0_22px_54px_rgba(0,0,0,0.58),0_0_36px_rgba(139,92,246,0.22),inset_0_1px_1px_rgba(255,255,255,0.22)]",
                    )}
                  >
                    {/* Day Card Header */}
                    <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
                      <div className="flex items-center gap-2.5">
                        <h3 className="text-sm font-bold tracking-tight text-white">
                          {day.label}
                        </h3>
                        {isToday && (
                          <span className="rounded-full border border-violet-400/40 bg-violet-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-violet-200 shadow-[0_0_12px_rgba(139,92,246,0.35)]">
                            Today
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleOpenAdd(day.value)}
                        className="inline-flex items-center gap-1 rounded-xl border border-white/[0.1] bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-slate-300 transition-all hover:border-violet-400/50 hover:bg-violet-500/15 hover:text-white hover:shadow-[0_0_14px_rgba(139,92,246,0.3)] cursor-pointer"
                      >
                        <Plus className="h-3 w-3 text-violet-300" />
                        <span>Add</span>
                      </button>
                    </div>

                    {/* Day Periods List */}
                    {dayPeriods.length === 0 ? (
                      <div className="flex flex-1 flex-col items-center justify-center py-9 text-center">
                        <p className="text-xs text-slate-400">
                          No classes scheduled
                        </p>
                      </div>
                    ) : (
                      <ul className="mt-3.5 space-y-2.5">
                        {dayPeriods.map((period) => {
                          const subject = subjectById.get(period.subjectId);
                          const colorKey: SubjectColor =
                            subject?.color ?? "violet";
                          const dotGlow =
                            DOT_GLOW_CLASSES[colorKey] ??
                            DOT_GLOW_CLASSES.violet;
                          const codeText =
                            CODE_TEXT_CLASSES[colorKey] ??
                            CODE_TEXT_CLASSES.violet;
                          const durationMins = calculateDurationMinutes(
                            period.startTime,
                            period.endTime,
                          );
                          const siblings =
                            batchSiblingsMap.get(getBatchSignature(period)) ??
                            [];
                          const isMultiDay = siblings.length > 1;

                          return (
                            <li
                              key={period.id}
                              className="glass-subcard group rounded-xl p-3.5 transition-all hover:border-violet-400/35"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span
                                      className={cn(
                                        "h-2.5 w-2.5 shrink-0 rounded-full",
                                        dotGlow,
                                      )}
                                    />
                                    <p className="truncate text-xs font-semibold text-white">
                                      {subject?.name ?? "Unknown Subject"}
                                    </p>
                                    {subject?.code && (
                                      <span
                                        className={cn(
                                          "shrink-0 rounded-full border border-white/[0.1] bg-white/[0.05] px-2 py-0.5 font-mono text-[10px] font-medium",
                                          codeText,
                                        )}
                                      >
                                        {subject.code}
                                      </span>
                                    )}
                                  </div>

                                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                                    <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-cyan-300">
                                      <Clock className="h-3 w-3" />
                                      {period.startTime} – {period.endTime}
                                    </span>
                                    <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-slate-300">
                                      {formatDurationLabel(durationMins)}
                                    </span>
                                    {isMultiDay && (
                                      <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/35 bg-violet-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-violet-200">
                                        <Repeat className="h-2.5 w-2.5 text-violet-300" />
                                        {formatDaysShortLabel(
                                          siblings.map((s) => s.dayOfWeek),
                                        )}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEdit(period)}
                                    aria-label={`Edit ${subject?.name ?? "class"} period`}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-slate-300 transition-all hover:border-violet-400/50 hover:bg-violet-500/15 hover:text-white cursor-pointer"
                                  >
                                    <Pencil className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeletingPeriod(period)}
                                    aria-label={`Delete ${subject?.name ?? "class"} period`}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-slate-300 transition-all hover:border-rose-400/50 hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>

                              {(period.topic ||
                                period.room ||
                                subject?.teacher) && (
                                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/[0.07] pt-2 text-[11px] text-slate-400">
                                  {period.topic && (
                                    <span className="truncate text-slate-200">
                                      {period.topic}
                                    </span>
                                  )}
                                  {period.room && (
                                    <span className="inline-flex items-center gap-1 text-slate-400">
                                      <MapPin className="h-3 w-3 text-violet-300/80" />
                                      {period.room}
                                    </span>
                                  )}
                                  {!period.room && subject?.teacher && (
                                    <span className="text-slate-400">
                                      {subject.teacher}
                                    </span>
                                  )}
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Add / Edit Timetable Period Modal */}
      <TimetableModal
        open={modalOpen}
        onClose={() => {
          if (!isSubmitting) setModalOpen(false);
        }}
        subjects={subjects}
        editingPeriod={editingPeriod}
        siblingDays={editingSiblings.map((s) => s.dayOfWeek)}
        defaultDayOfWeek={defaultDay}
        defaultPeriodMinutes={defaultPeriodMinutes}
        isSubmitting={isSubmitting}
        errorMessage={modalError}
        onSubmit={handleSavePeriod}
      />

      {/* Delete Confirmation Modal (Single Day vs All Batch Days) */}
      <Modal
        open={Boolean(deletingPeriod)}
        onClose={() => {
          if (!isDeleting) setDeletingPeriod(null);
        }}
        title="Remove Class Period"
        description="Choose whether to remove this slot from one day or the entire weekly batch."
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-slate-300">
            Remove{" "}
            <span className="font-semibold text-white">
              {deletingPeriod
                ? (subjectById.get(deletingPeriod.subjectId)?.name ??
                  "this class")
                : "this class"}
            </span>
            {deletingPeriod && (
              <>
                {" "}
                ({deletingPeriod.startTime} – {deletingPeriod.endTime})
              </>
            )}
            ?
          </p>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => setDeletingPeriod(null)}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={isDeleting}
              onClick={() => handleConfirmDelete(false)}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 text-xs font-semibold text-rose-200 transition-all hover:bg-rose-500/25 disabled:opacity-50 cursor-pointer"
            >
              {isDeleting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                `Only ${
                  deletingPeriod
                    ? (DAYS_OF_WEEK.find(
                        (d) => d.value === deletingPeriod.dayOfWeek,
                      )?.shortLabel ?? "This Day")
                    : "This Day"
                }`
              )}
            </button>

            {deletingSiblings.length > 1 && (
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => handleConfirmDelete(true)}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-rose-400/45 bg-gradient-to-r from-rose-600 to-pink-600 px-3.5 text-xs font-semibold text-white shadow-[0_0_20px_rgba(244,63,94,0.45)] transition-all hover:from-rose-500 hover:to-pink-500 disabled:opacity-50 cursor-pointer"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Removing...</span>
                  </>
                ) : (
                  `All ${deletingSiblings.length} Days`
                )}
              </button>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
