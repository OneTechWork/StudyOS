"use client";

import * as React from "react";
import type { DayOfWeek, Subject, TimetableSlot } from "@/types";
import { DAYS_OF_WEEK } from "@/lib/mock-data";
import { Modal } from "@/components/ui/modal";

export interface PeriodFormValues {
  day: DayOfWeek;
  startTime: string;
  endTime: string;
  subjectId: string;
  topic: string;
  room: string;
}

export interface PeriodModalProps {
  open: boolean;
  onClose: () => void;
  defaultDay: DayOfWeek;
  subjects: Subject[];
  editingSlot: TimetableSlot | null;
  onSubmit: (values: PeriodFormValues) => void;
}

export function PeriodModal({
  open,
  onClose,
  defaultDay,
  subjects,
  editingSlot,
  onSubmit,
}: PeriodModalProps) {
  const [day, setDay] = React.useState<DayOfWeek>(defaultDay);
  const [startTime, setStartTime] = React.useState("09:00");
  const [endTime, setEndTime] = React.useState("10:00");
  const [subjectId, setSubjectId] = React.useState(subjects[0]?.id ?? "");
  const [topic, setTopic] = React.useState("");
  const [room, setRoom] = React.useState("");
  const [timeError, setTimeError] = React.useState("");

  React.useEffect(() => {
    if (!open) return;
    setTimeError("");

    if (editingSlot) {
      setDay(editingSlot.day);
      setStartTime(editingSlot.startTime);
      setEndTime(editingSlot.endTime);
      setSubjectId(editingSlot.subjectId);
      setTopic(editingSlot.topic ?? "");
      setRoom(editingSlot.room ?? "");
    } else {
      setDay(defaultDay);
      setStartTime("09:00");
      setEndTime("10:00");
      setSubjectId(subjects[0]?.id ?? "");
      setTopic("");
      setRoom("");
    }
  }, [open, editingSlot, defaultDay, subjects]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!subjectId) return;

    if (endTime <= startTime) {
      setTimeError("End time must be later than start time.");
      return;
    }

    onSubmit({
      day,
      startTime,
      endTime,
      subjectId,
      topic: topic.trim(),
      room: room.trim(),
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingSlot ? "Edit Timetable Period" : "Add Timetable Period"}
      description="Schedule a class lecture or self-study block."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="period-day"
              className="block text-xs font-medium text-slate-300"
            >
              Day of Week <span className="text-rose-400">*</span>
            </label>
            <select
              id="period-day"
              value={day}
              onChange={(e) => setDay(e.target.value as DayOfWeek)}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none"
            >
              {DAYS_OF_WEEK.map((d) => (
                <option key={d} value={d} className="bg-[#0d1324] text-white">
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="period-subject"
              className="block text-xs font-medium text-slate-300"
            >
              Subject <span className="text-rose-400">*</span>
            </label>
            <select
              id="period-subject"
              required
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none"
            >
              {subjects.map((sub) => (
                <option
                  key={sub.id}
                  value={sub.id}
                  className="bg-[#0d1324] text-white"
                >
                  {sub.name} ({sub.code})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="period-start"
              className="block text-xs font-medium text-slate-300"
            >
              Start Time <span className="text-rose-400">*</span>
            </label>
            <input
              id="period-start"
              type="time"
              required
              value={startTime}
              onChange={(e) => {
                setStartTime(e.target.value);
                setTimeError("");
              }}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 font-mono text-sm text-white backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="period-end"
              className="block text-xs font-medium text-slate-300"
            >
              End Time <span className="text-rose-400">*</span>
            </label>
            <input
              id="period-end"
              type="time"
              required
              value={endTime}
              onChange={(e) => {
                setEndTime(e.target.value);
                setTimeError("");
              }}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 font-mono text-sm text-white backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none"
            />
          </div>
        </div>

        {timeError && (
          <p className="text-xs font-medium text-rose-400" role="alert">
            {timeError}
          </p>
        )}

        <div>
          <label
            htmlFor="period-topic"
            className="block text-xs font-medium text-slate-300"
          >
            Topic / Chapter Focus
          </label>
          <input
            id="period-topic"
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. Differential Equations Practice"
            className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="period-room"
            className="block text-xs font-medium text-slate-300"
          >
            Room / Location
          </label>
          <input
            id="period-room"
            type="text"
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            placeholder="e.g. Room 204 or Home Desk"
            className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 text-xs font-semibold text-white shadow-[0_0_22px_rgba(139,92,246,0.55),inset_0_1px_1px_rgba(255,255,255,0.3)] transition-all hover:scale-[1.02] hover:shadow-[0_0_28px_rgba(167,139,250,0.75)] cursor-pointer"
          >
            {editingSlot ? "Save Changes" : "Add Period"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
