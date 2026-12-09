"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  CheckSquare,
  Check,
  Calendar,
  Pencil,
  Trash2,
  Loader2,
  Filter,
  Clock,
  Sparkles,
  Repeat,
} from "lucide-react";
import type { Subject, SubjectColor, TaskPriority, TaskStatus } from "@/types";
import { cn } from "@/lib/utils";
import {
  isRecurringTaskRow,
  isTaskCompletedOnDate,
  isTaskScheduledOnDay,
  type StudyTask,
} from "@/lib/constants/tasks";
import { getZonedDateParts, isValidTimeZone } from "@/lib/date-utils";
import {
  createTaskAction,
  updateTaskAction,
  toggleTaskStatusAction,
  deleteTaskAction,
} from "@/lib/actions/tasks";
import { Modal } from "@/components/ui/modal";
import { TaskModal, type TaskFormValues } from "@/components/tasks/task-modal";
import { useToast } from "@/components/ui/toast-provider";

export interface TasksManagerProps {
  subjects: Subject[];
  tasks: StudyTask[];
  timeZone?: string;
  initialTodayStr?: string;
  initialTodayMondayIdx?: number;
}

type TasksFilterTab = "all" | "pending" | "permanent" | "completed";

const DOT_GLOW_CLASSES: Record<SubjectColor, string> = {
  violet: "bg-violet-400 shadow-[0_0_8px_#a78bfa]",
  blue: "bg-sky-400 shadow-[0_0_8px_#38bdf8]",
  emerald: "bg-emerald-400 shadow-[0_0_8px_#34d399]",
  amber: "bg-amber-400 shadow-[0_0_8px_#fbbf24]",
  rose: "bg-pink-400 shadow-[0_0_8px_#f472b6]",
  cyan: "bg-cyan-400 shadow-[0_0_8px_#22d3ee]",
};

const SHORT_DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getTodayMondayIndex(): number {
  // JS getDay(): 0=Sun..6=Sat -> StudyOS: 0=Mon..6=Sun
  return (new Date().getDay() + 6) % 7;
}

function isRecurringTask(task: StudyTask): boolean {
  return isRecurringTaskRow(task.repeatDays);
}

function isTaskCompletedForToday(task: StudyTask, todayStr: string): boolean {
  return isTaskCompletedOnDate(task, todayStr);
}

function isTaskScheduledToday(
  task: StudyTask,
  todayMondayIdx: number,
): boolean {
  return isTaskScheduledOnDay(task.repeatDays, todayMondayIdx);
}

function formatRepeatBadge(days: number[]): string {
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
  return sorted.map((idx) => SHORT_DAY_NAMES[idx] ?? "").join(", ");
}

function getNextScheduledDayLabel(
  days: number[],
  todayMondayIdx: number,
): string {
  const sorted = [...days].sort((a, b) => a - b);
  for (let offset = 1; offset <= 7; offset += 1) {
    const candidate = (todayMondayIdx + offset) % 7;
    if (sorted.includes(candidate)) {
      return offset === 1 ? "Tomorrow" : SHORT_DAY_NAMES[candidate];
    }
  }
  return "Next week";
}

function getDueDateMeta(
  dueDate: string | null,
  isCompleted: boolean,
  todayStr: string,
): {
  label: string;
  isOverdue: boolean;
  isDueToday: boolean;
} | null {
  if (!dueDate) return null;

  if (isCompleted) {
    const parsed = new Date(`${dueDate}T00:00:00`);
    return {
      label: parsed.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      isOverdue: false,
      isDueToday: false,
    };
  }

  if (dueDate < todayStr) {
    return {
      label: `Overdue (${dueDate})`,
      isOverdue: true,
      isDueToday: false,
    };
  }
  if (dueDate === todayStr) {
    return { label: "Due Today", isOverdue: false, isDueToday: true };
  }

  const parsed = new Date(`${dueDate}T00:00:00`);
  return {
    label: parsed.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
    isOverdue: false,
    isDueToday: false,
  };
}

const PRIORITY_PILL_MAP: Record<
  TaskPriority,
  { label: string; className: string }
> = {
  high: {
    label: "High",
    className:
      "border-rose-400/40 bg-rose-500/15 text-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.22)]",
  },
  medium: {
    label: "Medium",
    className:
      "border-amber-400/40 bg-amber-500/15 text-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.2)]",
  },
  low: {
    label: "Low",
    className:
      "border-cyan-400/40 bg-cyan-500/15 text-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.2)]",
  },
};

export function TasksManager({
  subjects,
  tasks,
  timeZone,
  initialTodayStr,
  initialTodayMondayIdx,
}: TasksManagerProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const resolveCurrentDay = React.useCallback((): {
    todayStr: string;
    todayMondayIdx: number;
  } => {
    if (isValidTimeZone(timeZone)) {
      const parts = getZonedDateParts(new Date(), timeZone);
      return {
        todayStr: parts.dateKey,
        todayMondayIdx: parts.mondayIndex,
      };
    }
    return {
      todayStr: getTodayDateString(),
      todayMondayIdx: getTodayMondayIndex(),
    };
  }, [timeZone]);

  const [dayState, setDayState] = React.useState<{
    todayStr: string;
    todayMondayIdx: number;
  }>(() => {
    if (initialTodayStr && typeof initialTodayMondayIdx === "number") {
      return {
        todayStr: initialTodayStr,
        todayMondayIdx: initialTodayMondayIdx,
      };
    }
    return resolveCurrentDay();
  });

  const { todayStr, todayMondayIdx } = dayState;

  React.useEffect(() => {
    const syncDateIfRolledOver = () => {
      const latest = resolveCurrentDay();
      setDayState((prev) => {
        if (
          prev.todayStr === latest.todayStr &&
          prev.todayMondayIdx === latest.todayMondayIdx
        ) {
          return prev;
        }
        router.refresh();
        return latest;
      });
    };

    const handleVisibility = () => {
      if (!document.hidden) {
        syncDateIfRolledOver();
      }
    };

    const intervalId = window.setInterval(syncDateIfRolledOver, 30_000);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [resolveCurrentDay, router]);

  // Filters
  const [statusFilter, setStatusFilter] = React.useState<TasksFilterTab>("all");
  const [priorityFilter, setPriorityFilter] = React.useState<
    "all" | TaskPriority
  >("all");
  const [subjectFilter, setSubjectFilter] = React.useState<string>("all");

  // Modal & Mutation State
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingTask, setEditingTask] = React.useState<StudyTask | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [modalError, setModalError] = React.useState<string | null>(null);

  const [togglingTaskId, setTogglingTaskId] = React.useState<string | null>(
    null,
  );
  const [deletingTask, setDeletingTask] = React.useState<StudyTask | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = React.useState(false);

  const subjectById = React.useMemo(() => {
    const map = new Map<string, Subject>();
    for (const subject of subjects) {
      map.set(subject.id, subject);
    }
    return map;
  }, [subjects]);

  const pendingTodayCount = tasks.filter(
    (t) =>
      !isTaskCompletedForToday(t, todayStr) &&
      isTaskScheduledToday(t, todayMondayIdx),
  ).length;

  const permanentCount = tasks.filter((t) => isRecurringTask(t)).length;

  const doneRecurringTodayCount = tasks.filter(
    (t) => isRecurringTask(t) && t.lastCompletedDate === todayStr,
  ).length;

  const oneTimeCompletedCount = tasks.filter(
    (t) => !isRecurringTask(t) && t.status === "completed",
  ).length;

  const completedCount = doneRecurringTodayCount + oneTimeCompletedCount;

  const dueOrRoutineTodayCount = tasks.filter((t) => {
    if (isTaskCompletedForToday(t, todayStr)) return false;
    if (isRecurringTask(t)) return isTaskScheduledToday(t, todayMondayIdx);
    return t.dueDate !== null && t.dueDate <= todayStr;
  }).length;

  const filteredTasks = React.useMemo(() => {
    return tasks.filter((task) => {
      const doneToday = isTaskCompletedForToday(task, todayStr);
      const recurring = isRecurringTask(task);
      const scheduledToday = isTaskScheduledToday(task, todayMondayIdx);

      if (statusFilter === "pending" && (doneToday || !scheduledToday)) {
        return false;
      }
      if (statusFilter === "permanent" && !recurring) {
        return false;
      }
      if (statusFilter === "completed" && !doneToday) {
        return false;
      }

      if (priorityFilter !== "all" && task.priority !== priorityFilter) {
        return false;
      }
      if (subjectFilter === "general" && task.subjectId !== null) {
        return false;
      }
      if (
        subjectFilter !== "all" &&
        subjectFilter !== "general" &&
        task.subjectId !== subjectFilter
      ) {
        return false;
      }
      return true;
    });
  }, [
    tasks,
    statusFilter,
    priorityFilter,
    subjectFilter,
    todayStr,
    todayMondayIdx,
  ]);

  const handleOpenAdd = () => {
    setEditingTask(null);
    setModalError(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (task: StudyTask) => {
    setEditingTask(task);
    setModalError(null);
    setModalOpen(true);
  };

  const handleSaveTask = async (values: TaskFormValues) => {
    if (isSubmitting) return;

    setIsSubmitting(true);
    setModalError(null);

    try {
      const payload = { ...values, clientDate: todayStr };
      const result = editingTask
        ? await updateTaskAction(editingTask.id, payload)
        : await createTaskAction(payload);

      if (!result.success) {
        setModalError(result.error ?? "Unable to save task.");
        setIsSubmitting(false);
        return;
      }

      setModalOpen(false);
      setEditingTask(null);
      showToast(
        editingTask
          ? `Updated "${values.title}".`
          : values.repeatDays && values.repeatDays.length > 0
            ? `Added permanent homework "${values.title}".`
            : `Added "${values.title}" to your tasks.`,
        "success",
      );
      router.refresh();
    } catch {
      setModalError("Network error while saving task. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (task: StudyTask) => {
    if (togglingTaskId) return;

    const currentlyDone = isTaskCompletedForToday(task, todayStr);
    const nextStatus: TaskStatus = currentlyDone ? "pending" : "completed";
    setTogglingTaskId(task.id);

    try {
      const result = await toggleTaskStatusAction(
        task.id,
        nextStatus,
        todayStr,
      );
      if (!result.success) {
        showToast(result.error ?? "Unable to update task status.", "error");
      } else {
        router.refresh();
      }
    } catch {
      showToast("Network error while updating status.", "error");
    } finally {
      setTogglingTaskId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTask || isDeleting) return;

    setIsDeleting(true);

    try {
      const result = await deleteTaskAction(deletingTask.id);
      if (!result.success) {
        showToast(result.error ?? "Unable to delete task.", "error");
      } else {
        showToast(`Deleted "${deletingTask.title}".`, "success");
        router.refresh();
      }
    } catch {
      showToast("Network error while deleting task.", "error");
    } finally {
      setIsDeleting(false);
      setDeletingTask(null);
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
              Homework &amp;{" "}
              <span className="bg-gradient-to-r from-white via-violet-200 to-purple-300 bg-clip-text text-transparent">
                Tasks
              </span>
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.22)]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
              Synced
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Manage one-time deadlines and auto-resetting daily/weekly homework.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 text-xs font-semibold text-white shadow-[0_0_26px_rgba(139,92,246,0.58),inset_0_1px_1px_rgba(255,255,255,0.35)] transition-all hover:scale-[1.02] hover:shadow-[0_0_34px_rgba(167,139,250,0.8)] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Add Homework / Task</span>
        </button>
      </div>

      {/* Top 3 Frosted Glass KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-300/90">
                Pending Today
              </p>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
                {pendingTodayCount}
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-300/45 bg-gradient-to-br from-violet-500/35 to-purple-600/25 text-violet-300 shadow-[0_0_22px_rgba(139,92,246,0.5)]">
              <CheckSquare className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-violet-300">
            {permanentCount > 0
              ? `Includes ${permanentCount} permanent routine${permanentCount > 1 ? "s" : ""}`
              : "Active homework & study items"}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-300/90">
                Today&apos;s Focus Queue
              </p>
              <p
                className={cn(
                  "mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums sm:text-3xl",
                  dueOrRoutineTodayCount > 0 ? "text-amber-300" : "text-white",
                )}
              >
                {dueOrRoutineTodayCount}
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-pink-300/40 bg-gradient-to-br from-pink-500/35 to-amber-500/20 text-pink-300 shadow-[0_0_20px_rgba(236,72,153,0.42)]">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-pink-300">
            {dueOrRoutineTodayCount > 0
              ? "Due deadlines & today's routines"
              : "All today's targets clear"}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-300/90">Completed</p>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-emerald-300 tabular-nums sm:text-3xl">
                {completedCount}
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-300/40 bg-gradient-to-br from-emerald-400/30 to-teal-500/20 text-emerald-300 shadow-[0_0_20px_rgba(52,211,153,0.42)]">
              <Sparkles className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-emerald-300">
            {doneRecurringTodayCount > 0 && oneTimeCompletedCount > 0
              ? `${doneRecurringTodayCount} routine${doneRecurringTodayCount === 1 ? "" : "s"} today • ${oneTimeCompletedCount} one-time`
              : doneRecurringTodayCount > 0
                ? `${doneRecurringTodayCount} routine${doneRecurringTodayCount === 1 ? "" : "s"} checked off today`
                : oneTimeCompletedCount > 0
                  ? `${oneTimeCompletedCount} one-time task${oneTimeCompletedCount === 1 ? "" : "s"} finished`
                  : "One-time & today's routines done"}
          </p>
        </div>
      </div>

      {/* Frosted Glass Filter Bar */}
      {tasks.length > 0 && (
        <div className="glass-card flex flex-col gap-3 rounded-2xl p-3.5 sm:flex-row sm:items-center sm:justify-between">
          {/* Status Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: "All", count: tasks.length },
                { id: "pending", label: "Pending", count: pendingTodayCount },
                {
                  id: "permanent",
                  label: "Permanent",
                  count: permanentCount,
                },
                { id: "completed", label: "Completed", count: completedCount },
              ] as const
            ).map((tab) => {
              const isActive = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                    isActive
                      ? "border-violet-400/55 bg-gradient-to-r from-violet-600/85 to-purple-600/75 text-white shadow-[0_0_18px_rgba(139,92,246,0.48)]"
                      : "border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-violet-400/35 hover:bg-white/[0.07] hover:text-white",
                  )}
                >
                  {tab.id === "permanent" && (
                    <Repeat className="h-3 w-3 text-cyan-300" />
                  )}
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 font-mono text-[10px]",
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-white/[0.06] text-slate-400",
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Priority & Subject Glass Select Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <Filter className="hidden h-3.5 w-3.5 text-violet-300/80 sm:block" />
            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) =>
                setPriorityFilter(e.target.value as "all" | TaskPriority)
              }
              className="h-8 rounded-xl border border-white/[0.1] bg-white/[0.05] px-3 text-xs text-white backdrop-blur-md transition-colors focus:border-violet-400/60 focus:outline-none"
            >
              <option value="all" className="bg-[#0d1324] text-white">
                All Priorities
              </option>
              <option value="high" className="bg-[#0d1324] text-white">
                High Priority
              </option>
              <option value="medium" className="bg-[#0d1324] text-white">
                Medium Priority
              </option>
              <option value="low" className="bg-[#0d1324] text-white">
                Low Priority
              </option>
            </select>

            <select
              aria-label="Filter by subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="h-8 rounded-xl border border-white/[0.1] bg-white/[0.05] px-3 text-xs text-white backdrop-blur-md transition-colors focus:border-violet-400/60 focus:outline-none"
            >
              <option value="all" className="bg-[#0d1324] text-white">
                All Subjects
              </option>
              <option value="general" className="bg-[#0d1324] text-white">
                General / No Subject
              </option>
              {subjects.map((subject) => (
                <option
                  key={subject.id}
                  value={subject.id}
                  className="bg-[#0d1324] text-white"
                >
                  {subject.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Frosted Task List or Empty State */}
      {tasks.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center rounded-2xl px-6 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-300/45 bg-gradient-to-br from-violet-500/35 to-purple-600/25 text-violet-200 shadow-[0_0_24px_rgba(139,92,246,0.5)]">
            <CheckSquare className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-bold text-white">
            No homework or tasks yet
          </h2>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
            Add one-time assignments or set permanent daily/weekly homework
            routines that auto-reset every day.
          </p>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.55)] transition-all hover:scale-[1.02] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add First Homework</span>
          </button>
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-violet-300/40 bg-violet-500/20 text-violet-200">
            <Filter className="h-5 w-5" />
          </div>
          <h2 className="mt-3.5 text-sm font-bold text-white">
            No tasks match current filters
          </h2>
          <p className="mt-1 max-w-md text-xs text-slate-400">
            Try resetting your status, priority, or subject filters to view all
            tasks.
          </p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter("all");
              setPriorityFilter("all");
              setSubjectFilter("all");
            }}
            className="mt-4 inline-flex h-9 items-center justify-center rounded-xl border border-violet-400/40 bg-violet-500/15 px-4 text-xs font-semibold text-violet-200 transition-colors hover:bg-violet-500/25 cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="glass-card space-y-2.5 rounded-2xl p-4">
          {filteredTasks.map((task) => {
            const subject = task.subjectId
              ? subjectById.get(task.subjectId)
              : undefined;
            const dotGlow = subject
              ? (DOT_GLOW_CLASSES[subject.color] ?? DOT_GLOW_CLASSES.violet)
              : null;
            const priorityMeta = PRIORITY_PILL_MAP[task.priority];
            const recurring = isRecurringTask(task);
            const isCompleted = isTaskCompletedForToday(task, todayStr);
            const scheduledToday = isTaskScheduledToday(task, todayMondayIdx);
            const dueMeta = !recurring
              ? getDueDateMeta(task.dueDate, isCompleted, todayStr)
              : null;
            const isToggling = togglingTaskId === task.id;

            return (
              <div
                key={task.id}
                className={cn(
                  "glass-subcard group flex items-start justify-between gap-3 rounded-xl px-4 py-3.5 transition-all hover:border-violet-400/35",
                  isCompleted && "opacity-65",
                  recurring && !scheduledToday && !isCompleted && "opacity-75",
                )}
              >
                {/* Left: Glowing Checkbox + Task Details */}
                <div className="flex min-w-0 flex-1 items-start gap-3.5">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isCompleted}
                    aria-label={`Mark "${task.title}" as ${
                      isCompleted ? "pending" : "completed"
                    }`}
                    disabled={isToggling}
                    onClick={() => handleToggleStatus(task)}
                    className={cn(
                      "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all cursor-pointer disabled:opacity-50",
                      isCompleted
                        ? "border-emerald-300/60 bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 shadow-[0_0_14px_rgba(52,211,153,0.55)]"
                        : "border-white/20 bg-white/[0.04] hover:border-violet-400 hover:bg-violet-500/15 hover:shadow-[0_0_12px_rgba(139,92,246,0.35)]",
                    )}
                  >
                    {isToggling ? (
                      <Loader2 className="h-3 w-3 animate-spin text-violet-300" />
                    ) : isCompleted ? (
                      <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                    ) : null}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={cn(
                          "text-sm font-semibold text-white",
                          isCompleted && "line-through text-slate-400",
                        )}
                      >
                        {task.title}
                      </p>

                      {recurring && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.2)]">
                          <Repeat className="h-2.5 w-2.5 text-cyan-300" />
                          <span>{formatRepeatBadge(task.repeatDays!)}</span>
                        </span>
                      )}

                      <span
                        className={cn(
                          "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase",
                          priorityMeta.className,
                        )}
                      >
                        {priorityMeta.label}
                      </span>

                      {subject && dotGlow && (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.05] px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
                          <span
                            className={cn("h-2 w-2 rounded-full", dotGlow)}
                          />
                          <span>{subject.name}</span>
                        </span>
                      )}
                    </div>

                    {task.description && (
                      <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                        {task.description}
                      </p>
                    )}

                    {recurring ? (
                      <div className="mt-2 flex items-center gap-1.5 text-[11px]">
                        <Repeat
                          className={cn(
                            "h-3 w-3",
                            isCompleted
                              ? "text-emerald-400"
                              : scheduledToday
                                ? "text-cyan-300"
                                : "text-slate-400",
                          )}
                        />
                        <span
                          className={cn(
                            "font-medium",
                            isCompleted
                              ? "text-emerald-300"
                              : scheduledToday
                                ? "text-cyan-200/90"
                                : "text-slate-400",
                          )}
                        >
                          {isCompleted
                            ? `Done today • Resets ${getNextScheduledDayLabel(task.repeatDays!, todayMondayIdx)}`
                            : scheduledToday
                              ? "Scheduled today • Auto-resets after completion"
                              : `Off today • Next scheduled: ${getNextScheduledDayLabel(task.repeatDays!, todayMondayIdx)}`}
                        </span>
                      </div>
                    ) : (
                      dueMeta && (
                        <div className="mt-2 flex items-center gap-1.5 text-[11px]">
                          <Calendar
                            className={cn(
                              "h-3 w-3",
                              dueMeta.isOverdue
                                ? "text-rose-400"
                                : dueMeta.isDueToday
                                  ? "text-amber-300"
                                  : "text-cyan-300/80",
                            )}
                          />
                          <span
                            className={cn(
                              "font-mono",
                              dueMeta.isOverdue
                                ? "font-semibold text-rose-400"
                                : dueMeta.isDueToday
                                  ? "font-semibold text-amber-300"
                                  : "text-slate-300",
                            )}
                          >
                            {dueMeta.label}
                          </span>
                        </div>
                      )
                    )}
                  </div>
                </div>

                {/* Right: Glass Edit & Delete Actions */}
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(task)}
                    aria-label={`Edit "${task.title}"`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-slate-300 transition-all hover:border-violet-400/50 hover:bg-violet-500/15 hover:text-white hover:shadow-[0_0_14px_rgba(139,92,246,0.3)] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingTask(task)}
                    aria-label={`Delete "${task.title}"`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-slate-300 transition-all hover:border-rose-400/50 hover:bg-rose-500/15 hover:text-rose-300 hover:shadow-[0_0_14px_rgba(244,63,94,0.3)] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Task Modal */}
      <TaskModal
        open={modalOpen}
        onClose={() => {
          if (!isSubmitting) setModalOpen(false);
        }}
        subjects={subjects}
        editingTask={editingTask}
        todayStr={todayStr}
        isSubmitting={isSubmitting}
        errorMessage={modalError}
        onSubmit={handleSaveTask}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deletingTask)}
        onClose={() => {
          if (!isDeleting) setDeletingTask(null);
        }}
        title="Delete Task"
        description="This permanently removes the task from your account."
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-slate-300">
            Are you sure you want to delete{" "}
            <span className="font-semibold text-white">
              {deletingTask?.title}
            </span>
            ?
          </p>

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => setDeletingTask(null)}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-rose-400/45 bg-gradient-to-r from-rose-600 to-pink-600 px-4 text-xs font-semibold text-white shadow-[0_0_20px_rgba(244,63,94,0.45)] transition-all hover:from-rose-500 hover:to-pink-500 disabled:opacity-50 cursor-pointer"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Deleting...</span>
                </>
              ) : (
                "Delete Task"
              )}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
