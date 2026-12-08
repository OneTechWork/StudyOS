"use client";

import * as React from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import type { Subject } from "@/types";
import type { StudyExam } from "@/lib/constants/exams";
import { addDaysToDateKey, getDateKeyInTimeZone } from "@/lib/date-utils";
import { Modal } from "@/components/ui/modal";

export interface ExamFormValues {
  title: string;
  subjectId: string | null;
  examDate: string;
  startTime: string | null;
  room: string;
  syllabusNotes: string;
  readinessPercent: number;
}

export interface ExamModalProps {
  open: boolean;
  onClose: () => void;
  subjects: Subject[];
  editingExam: StudyExam | null;
  hasSyncedChapters?: boolean;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  onSubmit: (values: ExamFormValues) => Promise<void> | void;
}

function getDefaultNextWeekDate(): string {
  return addDaysToDateKey(getDateKeyInTimeZone(new Date()), 7);
}

export function ExamModal({
  open,
  onClose,
  subjects,
  editingExam,
  hasSyncedChapters = false,
  isSubmitting = false,
  errorMessage = null,
  onSubmit,
}: ExamModalProps) {
  const [title, setTitle] = React.useState("");
  const [subjectId, setSubjectId] = React.useState("");
  const [examDate, setExamDate] = React.useState("");
  const [startTime, setStartTime] = React.useState("");
  const [room, setRoom] = React.useState("");
  const [readinessPercent, setReadinessPercent] = React.useState(0);
  const [syllabusNotes, setSyllabusNotes] = React.useState("");
  const [localError, setLocalError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;

    setLocalError(null);
    if (editingExam) {
      setTitle(editingExam.title);
      setSubjectId(editingExam.subjectId ?? "");
      setExamDate(editingExam.examDate);
      setStartTime(editingExam.startTime ?? "");
      setRoom(editingExam.room ?? "");
      setReadinessPercent(editingExam.readinessPercent);
      setSyllabusNotes(editingExam.syllabusNotes ?? "");
    } else {
      setTitle("");
      setSubjectId(subjects[0]?.id ?? "");
      setExamDate(getDefaultNextWeekDate());
      setStartTime("09:00");
      setRoom("");
      setReadinessPercent(20);
      setSyllabusNotes("");
    }
  }, [open, editingExam, subjects]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 2) {
      setLocalError("Please enter an exam title (at least 2 characters).");
      return;
    }

    if (!examDate) {
      setLocalError("Please choose the exam date.");
      return;
    }

    setLocalError(null);
    await onSubmit({
      title: trimmedTitle,
      subjectId: subjectId.length > 0 ? subjectId : null,
      examDate,
      startTime: startTime.trim().length > 0 ? startTime.trim() : null,
      room: room.trim(),
      syllabusNotes: syllabusNotes.trim(),
      readinessPercent,
    });
  };

  const activeError = errorMessage || localError;

  return (
    <Modal
      open={open}
      onClose={isSubmitting ? () => {} : onClose}
      title={editingExam ? "Edit Exam" : "Schedule New Exam"}
      description="Add exam date, venue, syllabus chapters, and preparation progress."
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
            htmlFor="exam-title"
            className="block text-xs font-medium text-slate-300"
          >
            Exam Title <span className="text-rose-400">*</span>
          </label>
          <input
            id="exam-title"
            type="text"
            required
            disabled={isSubmitting}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Mid-Term Physics Theory Exam"
            className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="exam-subject"
              className="block text-xs font-medium text-slate-300"
            >
              Subject <span className="text-slate-500">(Optional)</span>
            </label>
            <select
              id="exam-subject"
              disabled={isSubmitting}
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
            >
              <option value="" className="bg-[#0d1324] text-white">
                General / Combined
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
            <label
              htmlFor="exam-date"
              className="block text-xs font-medium text-slate-300"
            >
              Exam Date <span className="text-rose-400">*</span>
            </label>
            <input
              id="exam-date"
              type="date"
              required
              disabled={isSubmitting}
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 font-mono text-sm text-white backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="exam-time"
              className="block text-xs font-medium text-slate-300"
            >
              Start Time <span className="text-slate-500">(Optional)</span>
            </label>
            <input
              id="exam-time"
              type="time"
              disabled={isSubmitting}
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 font-mono text-sm text-white backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="exam-room"
              className="block text-xs font-medium text-slate-300"
            >
              Room / Exam Hall{" "}
              <span className="text-slate-500">(Optional)</span>
            </label>
            <input
              id="exam-room"
              type="text"
              disabled={isSubmitting}
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              placeholder="e.g. Hall B • Seat 14"
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>

        <div className="glass-subcard rounded-xl p-3.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="exam-readiness"
              className="text-xs font-medium text-slate-300"
            >
              Syllabus Readiness{" "}
              {hasSyncedChapters && (
                <span className="ml-1 text-[10px] text-cyan-300">
                  (Auto-synced from chapters)
                </span>
              )}
            </label>
            <span className="font-mono text-xs font-bold text-violet-300 tabular-nums">
              {readinessPercent}%
            </span>
          </div>
          <input
            id="exam-readiness"
            type="range"
            min={0}
            max={100}
            step={5}
            disabled={isSubmitting || hasSyncedChapters}
            value={readinessPercent}
            onChange={(e) => setReadinessPercent(Number(e.target.value))}
            className="mt-2.5 h-2 w-full cursor-pointer appearance-none rounded-lg bg-white/[0.1] accent-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
          />
          {hasSyncedChapters && (
            <p className="mt-1.5 text-[11px] text-slate-400">
              Update chapter checkboxes in the exam&apos;s Chapters checklist to
              change readiness.
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="exam-syllabus"
            className="block text-xs font-medium text-slate-300"
          >
            Syllabus &amp; Revision Notes{" "}
            <span className="text-slate-500">(Optional)</span>
          </label>
          <textarea
            id="exam-syllabus"
            rows={3}
            disabled={isSubmitting}
            value={syllabusNotes}
            onChange={(e) => setSyllabusNotes(e.target.value)}
            placeholder="Chapters 1–6, derivations, past-year paper sets..."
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
            ) : editingExam ? (
              "Save Changes"
            ) : (
              "Schedule Exam"
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
