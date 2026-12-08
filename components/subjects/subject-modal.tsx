"use client";

import * as React from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import type { Subject, SubjectColor } from "@/types";
import { SUBJECT_COLOR_MAP, cn } from "@/lib/utils";
import { Modal } from "@/components/ui/modal";

export interface SubjectFormValues {
  name: string;
  code: string;
  teacher: string;
  color: SubjectColor;
  targetHoursPerWeek: number;
}

export interface SubjectModalProps {
  open: boolean;
  onClose: () => void;
  editingSubject: Subject | null;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  onSubmit: (values: SubjectFormValues) => Promise<void> | void;
}

const COLOR_OPTIONS: SubjectColor[] = [
  "violet",
  "blue",
  "emerald",
  "amber",
  "rose",
  "cyan",
];

export function SubjectModal({
  open,
  onClose,
  editingSubject,
  isSubmitting = false,
  errorMessage = null,
  onSubmit,
}: SubjectModalProps) {
  const [name, setName] = React.useState("");
  const [code, setCode] = React.useState("");
  const [teacher, setTeacher] = React.useState("");
  const [color, setColor] = React.useState<SubjectColor>("violet");
  const [targetHours, setTargetHours] = React.useState("6");
  const [localError, setLocalError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;

    setLocalError(null);
    if (editingSubject) {
      setName(editingSubject.name);
      setCode(editingSubject.code ?? "");
      setTeacher(editingSubject.teacher ?? "");
      setColor(editingSubject.color);
      setTargetHours(String(editingSubject.targetHoursPerWeek));
    } else {
      setName("");
      setCode("");
      setTeacher("");
      setColor("violet");
      setTargetHours("6");
    }
  }, [open, editingSubject]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setLocalError("Please enter a subject name (at least 2 characters).");
      return;
    }

    const parsedHours = Number(targetHours);
    if (Number.isNaN(parsedHours) || parsedHours < 0.5 || parsedHours > 60) {
      setLocalError("Weekly goal hours must be between 0.5 and 60.");
      return;
    }

    setLocalError(null);
    await onSubmit({
      name: trimmedName,
      code: code.trim().toUpperCase(),
      teacher: teacher.trim(),
      color,
      targetHoursPerWeek: Math.round(parsedHours * 10) / 10,
    });
  };

  const activeError = errorMessage || localError;

  return (
    <Modal
      open={open}
      onClose={isSubmitting ? () => {} : onClose}
      title={editingSubject ? "Edit Subject" : "Add New Subject"}
      description="Configure subject details, glowing color tag, and weekly study hour goal."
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
            htmlFor="subject-name"
            className="block text-xs font-medium text-slate-300"
          >
            Subject Name <span className="text-rose-400">*</span>
          </label>
          <input
            id="subject-name"
            type="text"
            required
            disabled={isSubmitting}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Mathematics"
            className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="subject-code"
              className="block text-xs font-medium text-slate-300"
            >
              Course Code
            </label>
            <input
              id="subject-code"
              type="text"
              disabled={isSubmitting}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. MATH-12"
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 font-mono text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="subject-target"
              className="block text-xs font-medium text-slate-300"
            >
              Weekly Goal (Hours)
            </label>
            <input
              id="subject-target"
              type="number"
              min={0.5}
              max={60}
              step={0.5}
              required
              disabled={isSubmitting}
              value={targetHours}
              onChange={(e) => setTargetHours(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 font-mono text-sm text-white backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="subject-teacher"
            className="block text-xs font-medium text-slate-300"
          >
            Teacher / Instructor
          </label>
          <input
            id="subject-teacher"
            type="text"
            disabled={isSubmitting}
            value={teacher}
            onChange={(e) => setTeacher(e.target.value)}
            placeholder="e.g. Mr. R. Verma"
            className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
          />
        </div>

        <div>
          <span className="block text-xs font-medium text-slate-300">
            Color Tag
          </span>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {COLOR_OPTIONS.map((option) => {
              const style = SUBJECT_COLOR_MAP[option];
              const isSelected = color === option;

              return (
                <button
                  key={option}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setColor(option)}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-all cursor-pointer disabled:opacity-60",
                    isSelected
                      ? "border-violet-400/60 bg-gradient-to-r from-violet-500/25 to-purple-600/20 text-white shadow-[0_0_18px_rgba(139,92,246,0.35)]"
                      : "border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-white/20 hover:bg-white/[0.07] hover:text-white",
                  )}
                >
                  <span
                    className={cn(
                      "h-2.5 w-2.5 rounded-full shrink-0",
                      style.dot,
                    )}
                  />
                  <span className="truncate">{style.label}</span>
                </button>
              );
            })}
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
            ) : editingSubject ? (
              "Save Changes"
            ) : (
              "Add Subject"
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
