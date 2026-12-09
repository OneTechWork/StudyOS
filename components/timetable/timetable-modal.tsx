"use client";

import * as React from "react";
import { AlertCircle, Loader2, Repeat } from "lucide-react";
import type { Subject } from "@/types";
import { DAYS_OF_WEEK, type TimetablePeriod } from "@/lib/constants/timetable";
import { cn } from "@/lib/utils";
import { Modal } from "@/components/ui/modal";

export interface TimetableFormValues {
  subjectId: string;
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
  topic: string;
  room: string;
  applyToAllBatchDays: boolean;
}

export interface TimetableModalProps {
  open: boolean;
  onClose: () => void;
  subjects: Subject[];
  editingPeriod: TimetablePeriod | null;
  siblingDays?: number[];
  defaultDayOfWeek?: number;
  defaultPeriodMinutes?: number;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  onSubmit: (values: TimetableFormValues) => Promise<void> | void;
}

const DAY_PILLS: ReadonlyArray<{
  index: number;
  short: string;
  full: string;
}> = [
  { index: 0, short: "M", full: "Monday" },
  { index: 1, short: "T", full: "Tuesday" },
  { index: 2, short: "W", full: "Wednesday" },
  { index: 3, short: "T", full: "Thursday" },
  { index: 4, short: "F", full: "Friday" },
  { index: 5, short: "S", full: "Saturday" },
  { index: 6, short: "S", full: "Sunday" },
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
    return "Repeats every week • Every Day (Sunday included)";
  }
  if (arraysEqual(sorted, MON_TO_SAT)) {
    return "Repeats every week • Mon – Sat (Sunday excluded)";
  }
  if (sorted.length === 1) {
    const dayName =
      DAYS_OF_WEEK.find((d) => d.value === sorted[0])?.label ?? "Selected day";
    return `Repeats every week on ${dayName}`;
  }
  const names = sorted.map(
    (idx) => DAYS_OF_WEEK.find((d) => d.value === idx)?.shortLabel ?? "",
  );
  return `Repeats every week on ${names.join(", ")}`;
}

function addMinutesToHHMM(startHHMM: string, durationMinutes: number): string {
  const [hStr, mStr] = startHHMM.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return "10:00";

  const clampedDuration = Math.max(15, Math.min(240, durationMinutes));
  const totalMins = Math.min(23 * 60 + 59, h * 60 + m + clampedDuration);
  const outH = Math.floor(totalMins / 60);
  const outM = totalMins % 60;
  return `${String(outH).padStart(2, "0")}:${String(outM).padStart(2, "0")}`;
}

export function TimetableModal({
  open,
  onClose,
  subjects,
  editingPeriod,
  siblingDays,
  defaultDayOfWeek = 0,
  defaultPeriodMinutes = 60,
  isSubmitting = false,
  errorMessage = null,
  onSubmit,
}: TimetableModalProps) {
  const [subjectId, setSubjectId] = React.useState("");
  const [daysOfWeek, setDaysOfWeek] = React.useState<number[]>(MON_TO_SAT);
  const [applyToAllBatchDays, setApplyToAllBatchDays] = React.useState(true);
  const [startTime, setStartTime] = React.useState("09:00");
  const [endTime, setEndTime] = React.useState("10:00");
  const [topic, setTopic] = React.useState("");
  const [room, setRoom] = React.useState("");
  const [localError, setLocalError] = React.useState<string | null>(null);
  const endTimeCustomizedRef = React.useRef(false);

  const hasMultiDayBatch = Boolean(
    editingPeriod && siblingDays && siblingDays.length > 1,
  );

  React.useEffect(() => {
    if (!open) return;

    setLocalError(null);
    if (editingPeriod) {
      endTimeCustomizedRef.current = true;
      setSubjectId(editingPeriod.subjectId);
      const initialDays =
        siblingDays && siblingDays.length > 0
          ? [...siblingDays].sort((a, b) => a - b)
          : [editingPeriod.dayOfWeek];
      setDaysOfWeek(initialDays);
      setApplyToAllBatchDays(true);
      setStartTime(editingPeriod.startTime);
      setEndTime(editingPeriod.endTime);
      setTopic(editingPeriod.topic ?? "");
      setRoom(editingPeriod.room ?? "");
    } else {
      endTimeCustomizedRef.current = false;
      setSubjectId(subjects[0]?.id ?? "");
      // Default to Mon-Sat (excluding Sunday) unless user clicked "+ Add" directly on Sunday
      setDaysOfWeek(defaultDayOfWeek === 6 ? [6] : MON_TO_SAT);
      setApplyToAllBatchDays(true);
      const initialStart = "09:00";
      setStartTime(initialStart);
      setEndTime(addMinutesToHHMM(initialStart, defaultPeriodMinutes));
      setTopic("");
      setRoom("");
    }
  }, [
    open,
    editingPeriod,
    siblingDays,
    defaultDayOfWeek,
    defaultPeriodMinutes,
    subjects,
  ]);

  const handleStartTimeChange = (nextStart: string) => {
    setStartTime(nextStart);
    if (!editingPeriod && !endTimeCustomizedRef.current && nextStart) {
      setEndTime(addMinutesToHHMM(nextStart, defaultPeriodMinutes));
    }
  };

  const toggleDay = (dayIndex: number) => {
    setDaysOfWeek((prev) => {
      if (prev.includes(dayIndex)) {
        return prev.filter((d) => d !== dayIndex);
      }
      return [...prev, dayIndex].sort((a, b) => a - b);
    });
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    if (!subjectId) {
      setLocalError("Please select a subject.");
      return;
    }

    const effectiveDays =
      editingPeriod && !applyToAllBatchDays
        ? [editingPeriod.dayOfWeek]
        : [...daysOfWeek].sort((a, b) => a - b);

    if (effectiveDays.length === 0) {
      setLocalError("Please select at least one day of the week.");
      return;
    }

    if (!startTime || !endTime || endTime <= startTime) {
      setLocalError("End time must be later than start time.");
      return;
    }

    setLocalError(null);
    await onSubmit({
      subjectId,
      daysOfWeek: effectiveDays,
      startTime,
      endTime,
      topic: topic.trim(),
      room: room.trim(),
      applyToAllBatchDays: editingPeriod ? applyToAllBatchDays : true,
    });
  };

  const activeError = errorMessage || localError;
  const sortedDays = [...daysOfWeek].sort((a, b) => a - b);
  const isMonToSat = arraysEqual(sortedDays, MON_TO_SAT);
  const isEveryDay = arraysEqual(sortedDays, EVERY_DAY);
  const isSingleDefaultDay = arraysEqual(sortedDays, [defaultDayOfWeek]);

  const editingDayLabel = editingPeriod
    ? (DAYS_OF_WEEK.find((d) => d.value === editingPeriod.dayOfWeek)?.label ??
      "this day")
    : "";

  return (
    <Modal
      open={open}
      onClose={isSubmitting ? () => {} : onClose}
      title={editingPeriod ? "Edit Class / Batch" : "Add Class / Batch"}
      description="Set once — repeats every week automatically with on-time class reminders."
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
            htmlFor="tt-subject"
            className="block text-xs font-medium text-slate-300"
          >
            Subject / Batch <span className="text-rose-400">*</span>
          </label>
          <select
            id="tt-subject"
            required
            disabled={isSubmitting}
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
          >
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

        {/* Multi-Day Batch Scope Toggle (Only when editing a multi-day batch) */}
        {hasMultiDayBatch && (
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.03] p-1">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setApplyToAllBatchDays(true)}
              className={cn(
                "h-8 rounded-lg px-2 text-xs font-semibold transition-all cursor-pointer",
                applyToAllBatchDays
                  ? "bg-gradient-to-r from-cyan-500/80 to-violet-600/80 text-white shadow-[0_0_14px_rgba(34,211,238,0.35)]"
                  : "text-slate-400 hover:text-white",
              )}
            >
              All Batch Days ({siblingDays?.length})
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setApplyToAllBatchDays(false)}
              className={cn(
                "h-8 rounded-lg px-2 text-xs font-semibold transition-all cursor-pointer",
                !applyToAllBatchDays
                  ? "bg-gradient-to-r from-violet-600/85 to-purple-600/75 text-white shadow-[0_0_14px_rgba(139,92,246,0.45)]"
                  : "text-slate-400 hover:text-white",
              )}
            >
              Only {editingDayLabel}
            </button>
          </div>
        )}

        {/* Alarm-Style Weekly Repeat Days Selector */}
        {(!editingPeriod || applyToAllBatchDays) && (
          <div className="space-y-3 rounded-2xl border border-cyan-400/25 bg-gradient-to-br from-cyan-500/[0.07] via-violet-500/[0.06] to-transparent p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-200">
                <Repeat className="h-3.5 w-3.5 text-cyan-300" />
                <span>Repeat Days (Weekly Auto-Notify)</span>
              </span>
              <span className="font-mono text-[10px] font-semibold text-slate-400">
                {sortedDays.length}d/wk
              </span>
            </div>

            {/* 3 Quick Preset Chips */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setDaysOfWeek(MON_TO_SAT)}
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
                onClick={() => setDaysOfWeek(EVERY_DAY)}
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
                onClick={() => setDaysOfWeek([defaultDayOfWeek])}
                className={cn(
                  "h-8 rounded-xl border px-2 text-[11px] font-semibold transition-all cursor-pointer",
                  isSingleDefaultDay && !isMonToSat && !isEveryDay
                    ? "border-fuchsia-400/60 bg-fuchsia-500/25 text-white shadow-[0_0_14px_rgba(217,70,239,0.35)]"
                    : "border-white/[0.08] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07] hover:text-white",
                )}
              >
                Only{" "}
                {
                  DAYS_OF_WEEK.find((d) => d.value === defaultDayOfWeek)
                    ?.shortLabel
                }
              </button>
            </div>

            {/* 7 Circular Day Pills (M T W T F S S) */}
            <div className="grid grid-cols-7 gap-1.5 pt-0.5">
              {DAY_PILLS.map((day) => {
                const isSelected = daysOfWeek.includes(day.index);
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
              {formatRepeatDescription(daysOfWeek)}
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="tt-start"
              className="block text-xs font-medium text-slate-300"
            >
              Start Time <span className="text-rose-400">*</span>
            </label>
            <input
              id="tt-start"
              type="time"
              required
              disabled={isSubmitting}
              value={startTime}
              onChange={(e) => handleStartTimeChange(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 font-mono text-sm text-white backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="tt-end"
              className="block text-xs font-medium text-slate-300"
            >
              End Time <span className="text-rose-400">*</span>
            </label>
            <input
              id="tt-end"
              type="time"
              required
              disabled={isSubmitting}
              value={endTime}
              onChange={(e) => {
                endTimeCustomizedRef.current = true;
                setEndTime(e.target.value);
              }}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 font-mono text-sm text-white backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="tt-topic"
              className="block text-xs font-medium text-slate-300"
            >
              Batch / Topic <span className="text-slate-500">(Optional)</span>
            </label>
            <input
              id="tt-topic"
              type="text"
              disabled={isSubmitting}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Evening Physics Batch"
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="tt-room"
              className="block text-xs font-medium text-slate-300"
            >
              Room / Location <span className="text-slate-500">(Optional)</span>
            </label>
            <input
              id="tt-room"
              type="text"
              disabled={isSubmitting}
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              placeholder="e.g. Coaching Hall 2"
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
            />
          </div>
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
            ) : editingPeriod ? (
              "Save Changes"
            ) : sortedDays.length > 1 ? (
              `Add to ${sortedDays.length} Days`
            ) : (
              "Add Period"
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
