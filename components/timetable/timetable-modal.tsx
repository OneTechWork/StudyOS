"use client";

import * as React from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import type { Subject } from "@/types";
import { DAYS_OF_WEEK, type TimetablePeriod } from "@/lib/constants/timetable";
import { Modal } from "@/components/ui/modal";

export interface TimetableFormValues {
  subjectId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  topic: string;
  room: string;
}

export interface TimetableModalProps {
  open: boolean;
  onClose: () => void;
  subjects: Subject[];
  editingPeriod: TimetablePeriod | null;
  defaultDayOfWeek?: number;
  defaultPeriodMinutes?: number;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  onSubmit: (values: TimetableFormValues) => Promise<void> | void;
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
  defaultDayOfWeek = 0,
  defaultPeriodMinutes = 60,
  isSubmitting = false,
  errorMessage = null,
  onSubmit,
}: TimetableModalProps) {
  const [subjectId, setSubjectId] = React.useState("");
  const [dayOfWeek, setDayOfWeek] = React.useState<number>(defaultDayOfWeek);
  const [startTime, setStartTime] = React.useState("09:00");
  const [endTime, setEndTime] = React.useState("10:00");
  const [topic, setTopic] = React.useState("");
  const [room, setRoom] = React.useState("");
  const [localError, setLocalError] = React.useState<string | null>(null);
  const endTimeCustomizedRef = React.useRef(false);

  React.useEffect(() => {
    if (!open) return;

    setLocalError(null);
    if (editingPeriod) {
      endTimeCustomizedRef.current = true;
      setSubjectId(editingPeriod.subjectId);
      setDayOfWeek(editingPeriod.dayOfWeek);
      setStartTime(editingPeriod.startTime);
      setEndTime(editingPeriod.endTime);
      setTopic(editingPeriod.topic ?? "");
      setRoom(editingPeriod.room ?? "");
    } else {
      endTimeCustomizedRef.current = false;
      setSubjectId(subjects[0]?.id ?? "");
      setDayOfWeek(defaultDayOfWeek);
      const initialStart = "09:00";
      setStartTime(initialStart);
      setEndTime(addMinutesToHHMM(initialStart, defaultPeriodMinutes));
      setTopic("");
      setRoom("");
    }
  }, [open, editingPeriod, defaultDayOfWeek, defaultPeriodMinutes, subjects]);

  const handleStartTimeChange = (nextStart: string) => {
    setStartTime(nextStart);
    if (!editingPeriod && !endTimeCustomizedRef.current && nextStart) {
      setEndTime(addMinutesToHHMM(nextStart, defaultPeriodMinutes));
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    if (!subjectId) {
      setLocalError("Please select a subject.");
      return;
    }

    if (!startTime || !endTime || endTime <= startTime) {
      setLocalError("End time must be later than start time.");
      return;
    }

    setLocalError(null);
    await onSubmit({
      subjectId,
      dayOfWeek,
      startTime,
      endTime,
      topic: topic.trim(),
      room: room.trim(),
    });
  };

  const activeError = errorMessage || localError;

  return (
    <Modal
      open={open}
      onClose={isSubmitting ? () => {} : onClose}
      title={editingPeriod ? "Edit Class Period" : "Add Class Period"}
      description="Schedule a subject slot on your weekly frosted timetable."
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="tt-subject"
              className="block text-xs font-medium text-slate-300"
            >
              Subject <span className="text-rose-400">*</span>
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

          <div>
            <label
              htmlFor="tt-day"
              className="block text-xs font-medium text-slate-300"
            >
              Day of Week <span className="text-rose-400">*</span>
            </label>
            <select
              id="tt-day"
              required
              disabled={isSubmitting}
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(Number(e.target.value))}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
            >
              {DAYS_OF_WEEK.map((day) => (
                <option
                  key={day.value}
                  value={day.value}
                  className="bg-[#0d1324] text-white"
                >
                  {day.label}
                </option>
              ))}
            </select>
          </div>
        </div>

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
              Topic / Focus <span className="text-slate-500">(Optional)</span>
            </label>
            <input
              id="tt-topic"
              type="text"
              disabled={isSubmitting}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Calculus & Limits"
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
              placeholder="e.g. Room 204"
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
            ) : (
              "Add Period"
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
