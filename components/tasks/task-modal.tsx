"use client";

import * as React from "react";
import { AlertCircle, Calendar, Loader2, Repeat } from "lucide-react";
import type { Subject, TaskPriority, TaskStatus } from "@/types";
import {
  getMondayIndexFromDateKey,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type StudyTask,
} from "@/lib/constants/tasks";
import { cn } from "@/lib/utils";
import { Modal } from "@/components/ui/modal";

export interface TaskFormValues {
  title: string;
  subjectId: string | null;
  description: string;
  dueDate: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  repeatDays: number[] | null;
}

export interface TaskModalProps {
  open: boolean;
  onClose: () => void;
  subjects: Subject[];
  editingTask: StudyTask | null;
  todayStr?: string;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  onSubmit: (values: TaskFormValues) => Promise<void> | void;
}

type ScheduleMode = "one_time" | "recurring";

const DAY_PILLS: ReadonlyArray<{
  index: number;
  short: string;
  full: string;
}> = [
  { index: 0, short: "M", full: "Mon" },
  { index: 1, short: "T", full: "Tue" },
  { index: 2, short: "W", full: "Wed" },
  { index: 3, short: "T", full: "Thu" },
  { index: 4, short: "F", full: "Fri" },
  { index: 5, short: "S", full: "Sat" },
  { index: 6, short: "S", full: "Sun" },
];

const MON_TO_SAT = [0, 1, 2, 3, 4, 5];
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

function arraysEqual(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((val, idx) => val === b[idx]);
}

function formatRepeatDescription(days: number[]): string {
  if (days.length === 0) return "Select at least one day";
  const sorted = [...days].sort((a, b) => a - b);
  if (arraysEqual(sorted, EVERY_DAY)) {
    return "Repeats every day (Sunday included)";
  }
  if (arraysEqual(sorted, MON_TO_SAT)) {
    return "Repeats Mon – Sat (Sunday excluded)";
  }
  const names = sorted.map(
    (idx) => DAY_PILLS.find((d) => d.index === idx)?.full ?? "",
  );
  return `Repeats every ${names.join(", ")}`;
}

export function TaskModal(props: TaskModalProps) {
  if (!props.open) return null;

  return (
    <TaskModalInner
      key={props.editingTask ? `edit:${props.editingTask.id}` : "__new__"}
      {...props}
    />
  );
}

function TaskModalInner({
  open,
  onClose,
  subjects,
  editingTask,
  todayStr,
  isSubmitting = false,
  errorMessage = null,
  onSubmit,
}: TaskModalProps) {
  const initialHasRepeat = Boolean(
    editingTask &&
      Array.isArray(editingTask.repeatDays) &&
      editingTask.repeatDays.length > 0,
  );
  const initialStatus: TaskStatus = editingTask
    ? initialHasRepeat
      ? editingTask.lastCompletedDate &&
        todayStr &&
        editingTask.lastCompletedDate === todayStr
        ? "completed"
        : "pending"
      : editingTask.status
    : "pending";

  const [title, setTitle] = React.useState(editingTask?.title ?? "");
  const [subjectId, setSubjectId] = React.useState<string>(
    editingTask ? (editingTask.subjectId ?? "") : (subjects[0]?.id ?? ""),
  );
  const [scheduleMode, setScheduleMode] = React.useState<ScheduleMode>(
    initialHasRepeat ? "recurring" : "one_time",
  );
  const [dueDate, setDueDate] = React.useState<string>(
    editingTask?.dueDate ?? "",
  );
  const [repeatDays, setRepeatDays] = React.useState<number[]>(() =>
    initialHasRepeat
      ? [...(editingTask?.repeatDays ?? MON_TO_SAT)].sort((a, b) => a - b)
      : MON_TO_SAT,
  );
  const [priority, setPriority] = React.useState<TaskPriority>(
    editingTask?.priority ?? "medium",
  );
  const [status, setStatus] = React.useState<TaskStatus>(initialStatus);
  const [description, setDescription] = React.useState(
    editingTask?.description ?? "",
  );
  const [localError, setLocalError] = React.useState<string | null>(null);

  const effectiveTodayMondayIdx = React.useMemo(() => {
    if (todayStr) return getMondayIndexFromDateKey(todayStr);
    return (new Date().getDay() + 6) % 7;
  }, [todayStr]);

  const isScheduledTodayInModal =
    scheduleMode !== "recurring" || repeatDays.includes(effectiveTodayMondayIdx);

  const toggleDay = (dayIndex: number) => {
    setRepeatDays((prev) => {
      if (prev.includes(dayIndex)) {
        return prev.filter((d) => d !== dayIndex);
      }
      return [...prev, dayIndex].sort((a, b) => a - b);
    });
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 2) {
      setLocalError("Please enter a task title (at least 2 characters).");
      return;
    }

    if (scheduleMode === "recurring" && repeatDays.length === 0) {
      setLocalError(
        "Please select at least one day of the week for permanent homework.",
      );
      return;
    }

    setLocalError(null);
    await onSubmit({
      title: trimmedTitle,
      subjectId: subjectId.length > 0 ? subjectId : null,
      description: description.trim(),
      dueDate:
        scheduleMode === "one_time" && dueDate.length > 0 ? dueDate : null,
      priority,
      status: isScheduledTodayInModal ? status : "pending",
      repeatDays:
        scheduleMode === "recurring"
          ? [...repeatDays].sort((a, b) => a - b)
          : null,
    });
  };

  const activeError = errorMessage || localError;
  const sortedRepeat = [...repeatDays].sort((a, b) => a - b);
  const isMonToSat = arraysEqual(sortedRepeat, MON_TO_SAT);
  const isEveryDay = arraysEqual(sortedRepeat, EVERY_DAY);
  const isCustom = !isMonToSat && !isEveryDay;

  return (
    <Modal
      open={open}
      onClose={isSubmitting ? () => {} : onClose}
      title={editingTask ? "Edit Homework / Task" : "Add Homework / Task"}
      description="Create one-time deadlines or permanent daily/weekly homework routines."
    >
      {activeError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-400/35 bg-rose-500/15 p-3 text-xs text-rose-200 backdrop-blur-md"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <p className="leading-relaxed">{activeError}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="task-title"
            className="block text-xs font-medium text-slate-300"
          >
            Task / Homework Title <span className="text-rose-400">*</span>
          </label>
          <input
            id="task-title"
            type="text"
            required
            disabled={isSubmitting}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Solve 10 Physics Numericals daily"
            className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
          />
        </div>

        {/* Subject + Schedule Type Segmented Switch */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="task-subject"
              className="block text-xs font-medium text-slate-300"
            >
              Subject <span className="text-slate-500">(Optional)</span>
            </label>
            <select
              id="task-subject"
              disabled={isSubmitting}
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
            >
              <option value="" className="bg-[#0d1324] text-white">
                General / No Subject
              </option>
              {subjects.map((subject) => (
                <option
                  key={subject.id}
                  value={subject.id}
                  className="bg-[#0d1324] text-white"
                >
                  {subject.name}
                  {subject.code ? ` (${subject.code})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-300">
              Schedule Type
            </span>
            <div className="mt-1.5 grid h-10 grid-cols-2 gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.03] p-1">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setScheduleMode("one_time")}
                className={cn(
                  "inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                  scheduleMode === "one_time"
                    ? "bg-gradient-to-r from-violet-600/85 to-purple-600/75 text-white shadow-[0_0_14px_rgba(139,92,246,0.45)]"
                    : "text-slate-400 hover:text-white",
                )}
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>One-Time</span>
              </button>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setScheduleMode("recurring");
                  if (
                    editingTask &&
                    (!editingTask.repeatDays ||
                      editingTask.repeatDays.length === 0)
                  ) {
                    setStatus("pending");
                  }
                }}
                className={cn(
                  "inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                  scheduleMode === "recurring"
                    ? "bg-gradient-to-r from-cyan-500/80 to-violet-600/80 text-white shadow-[0_0_14px_rgba(34,211,238,0.4)]"
                    : "text-slate-400 hover:text-white",
                )}
              >
                <Repeat className="h-3.5 w-3.5" />
                <span>Permanent</span>
              </button>
            </div>
          </div>
        </div>

        {/* Conditional: Due Date OR Alarm-Style Repeat Schedule */}
        {scheduleMode === "one_time" ? (
          <div>
            <label
              htmlFor="task-due-date"
              className="block text-xs font-medium text-slate-300"
            >
              Due Date <span className="text-slate-500">(Optional)</span>
            </label>
            <input
              id="task-due-date"
              type="date"
              disabled={isSubmitting}
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 font-mono text-sm text-white backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
            />
          </div>
        ) : (
          <div className="space-y-3 rounded-2xl border border-cyan-400/25 bg-gradient-to-br from-cyan-500/[0.07] via-violet-500/[0.06] to-transparent p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-200">
                <Repeat className="h-3.5 w-3.5 text-cyan-300" />
                <span>Repeat Days (Auto-Resets Daily)</span>
              </span>
            </div>

            {/* 3 Alarm-Style Preset Chips */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setRepeatDays(MON_TO_SAT)}
                className={cn(
                  "h-8 rounded-xl border px-2 text-[11px] font-semibold transition-all cursor-pointer",
                  isMonToSat
                    ? "border-violet-400/60 bg-violet-500/25 text-white shadow-[0_0_14px_rgba(139,92,246,0.35)]"
                    : "border-white/[0.08] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07] hover:text-white",
                )}
              >
                Mon – Sat
              </button>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setRepeatDays(EVERY_DAY)}
                className={cn(
                  "h-8 rounded-xl border px-2 text-[11px] font-semibold transition-all cursor-pointer",
                  isEveryDay
                    ? "border-cyan-400/60 bg-cyan-500/25 text-white shadow-[0_0_14px_rgba(34,211,238,0.35)]"
                    : "border-white/[0.08] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07] hover:text-white",
                )}
              >
                Every Day
              </button>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  if (!isCustom) setRepeatDays([3, 5]); // Thu & Sat default example
                }}
                className={cn(
                  "h-8 rounded-xl border px-2 text-[11px] font-semibold transition-all cursor-pointer",
                  isCustom
                    ? "border-fuchsia-400/60 bg-fuchsia-500/25 text-white shadow-[0_0_14px_rgba(217,70,239,0.35)]"
                    : "border-white/[0.08] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07] hover:text-white",
                )}
              >
                Custom
              </button>
            </div>

            {/* 7 Circular Day Pills (M T W T F S S) */}
            <div className="grid grid-cols-7 gap-1.5 pt-0.5">
              {DAY_PILLS.map((day) => {
                const isSelected = repeatDays.includes(day.index);
                const isSunday = day.index === 6;
                return (
                  <button
                    key={day.index}
                    type="button"
                    disabled={isSubmitting}
                    aria-pressed={isSelected}
                    aria-label={day.full}
                    title={day.full}
                    onClick={() => toggleDay(day.index)}
                    className={cn(
                      "flex h-9 w-full items-center justify-center rounded-full border font-mono text-xs font-bold transition-all cursor-pointer",
                      isSelected
                        ? "border-violet-300/70 bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-[0_0_16px_rgba(139,92,246,0.55)]"
                        : isSunday
                          ? "border-rose-400/20 bg-rose-500/[0.05] text-rose-300/75 hover:border-rose-400/45 hover:text-white"
                          : "border-white/[0.1] bg-white/[0.04] text-slate-400 hover:border-white/25 hover:text-white",
                    )}
                  >
                    {day.short}
                  </button>
                );
              })}
            </div>

            <p className="text-[11px] font-medium text-cyan-200/90">
              {formatRepeatDescription(repeatDays)}
            </p>
          </div>
        )}

        <div
          className={cn(
            "grid gap-4",
            editingTask ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1",
          )}
        >
          <div>
            <span className="block text-xs font-medium text-slate-300">
              Priority Level
            </span>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {TASK_PRIORITIES.map((option) => {
                const isSelected = priority === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setPriority(option.value)}
                    className={cn(
                      "h-9 rounded-xl border px-2.5 text-xs font-semibold transition-all cursor-pointer disabled:opacity-60",
                      isSelected
                        ? "border-violet-400/60 bg-gradient-to-r from-violet-500/25 to-purple-600/20 text-white shadow-[0_0_18px_rgba(139,92,246,0.35)]"
                        : "border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-white/20 hover:bg-white/[0.07] hover:text-white",
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {editingTask && (
            <div>
              <span className="block text-xs font-medium text-slate-300">
                {scheduleMode === "recurring" ? "Today's Status" : "Status"}
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                {TASK_STATUSES.map((option) => {
                  const isDisabledCompleted =
                    option.value === "completed" && !isScheduledTodayInModal;
                  const isSelected =
                    (isScheduledTodayInModal ? status : "pending") ===
                    option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      disabled={isSubmitting || isDisabledCompleted}
                      onClick={() => setStatus(option.value)}
                      className={cn(
                        "h-9 rounded-xl border px-2.5 text-xs font-semibold transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed",
                        isSelected
                          ? "border-violet-400/60 bg-gradient-to-r from-violet-500/25 to-purple-600/20 text-white shadow-[0_0_18px_rgba(139,92,246,0.35)]"
                          : "border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-white/20 hover:bg-white/[0.07] hover:text-white",
                      )}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
              {scheduleMode === "recurring" && !isScheduledTodayInModal && (
                <p className="mt-1 text-[10.5px] text-slate-400">
                  Off-day today — completion unlocks on scheduled days.
                </p>
              )}
            </div>
          )}
        </div>

        <div>
          <label
            htmlFor="task-description"
            className="block text-xs font-medium text-slate-300"
          >
            Notes / Instructions{" "}
            <span className="text-slate-500">(Optional)</span>
          </label>
          <textarea
            id="task-description"
            rows={3}
            disabled={isSubmitting}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Page numbers, syllabus topics, or submission details..."
            className="mt-1.5 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="inline-flex h-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 text-xs font-semibold text-white shadow-[0_0_22px_rgba(139,92,246,0.55),inset_0_1px_1px_rgba(255,255,255,0.3)] transition-all hover:scale-[1.02] hover:shadow-[0_0_28px_rgba(167,139,250,0.75)] disabled:opacity-60 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : editingTask ? (
              "Save Changes"
            ) : scheduleMode === "recurring" ? (
              "Add Permanent Homework"
            ) : (
              "Add Task"
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
