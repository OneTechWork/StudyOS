"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Check,
  Trash2,
  ListChecks,
  Loader2,
  Sparkles,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast-provider";
import { updateExamSyllabusChecklistAction } from "@/lib/actions/exams";
import type { StudyExam } from "@/lib/constants/exams";
import { cn } from "@/lib/utils";

export interface SyllabusChapterItem {
  id: string;
  title: string;
  done: boolean;
}

export function parseExamSyllabus(rawNotes: string | null | undefined): {
  notes: string;
  chapters: SyllabusChapterItem[];
} {
  if (!rawNotes || rawNotes.trim().length === 0) {
    return { notes: "", chapters: [] };
  }

  try {
    const parsed = JSON.parse(rawNotes);
    if (
      parsed &&
      typeof parsed === "object" &&
      Array.isArray(parsed.chapters)
    ) {
      return {
        notes: typeof parsed.notes === "string" ? parsed.notes : "",
        chapters: parsed.chapters.map(
          (
            c: { id?: string; title?: string; done?: boolean },
            idx: number,
          ) => ({
            id: c.id ?? `ch-${idx}-${Date.now()}`,
            title: String(c.title ?? "").trim(),
            done: Boolean(c.done),
          }),
        ),
      };
    }
  } catch {
    // Legacy plain text notes
  }

  return { notes: rawNotes, chapters: [] };
}

export interface SyllabusChecklistModalProps {
  exam: StudyExam | null;
  onClose: () => void;
}

export function SyllabusChecklistModal({
  exam,
  onClose,
}: SyllabusChecklistModalProps) {
  if (!exam) return null;

  return (
    <SyllabusChecklistModalInner
      key={exam.id}
      exam={exam}
      onClose={onClose}
    />
  );
}

function SyllabusChecklistModalInner({
  exam,
  onClose,
}: {
  exam: StudyExam;
  onClose: () => void;
}) {
  const router = useRouter();
  const { showToast } = useToast();

  const [initialParsed] = React.useState(() =>
    parseExamSyllabus(exam.syllabusNotes),
  );
  const [chapters, setChapters] = React.useState<SyllabusChapterItem[]>(
    () => initialParsed.chapters,
  );
  const [baseNotes] = React.useState(() => initialParsed.notes);
  const [newChapterInput, setNewChapterInput] = React.useState("");
  const [hadInitialChapters] = React.useState(
    () => initialParsed.chapters.length > 0,
  );
  const [isSaving, setIsSaving] = React.useState(false);

  const completedCount = chapters.filter((c) => c.done).length;
  const computedReadiness =
    chapters.length > 0
      ? Math.round((completedCount / chapters.length) * 100)
      : hadInitialChapters
        ? 0
        : exam.readinessPercent;

  const handleAddChapters = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = newChapterInput.trim();
    if (!raw) return;

    // Support adding multiple chapters separated by commas or newlines
    const parts = raw
      .split(/[\n,]+/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0);

    if (parts.length === 0) return;

    const added: SyllabusChapterItem[] = parts.map((title, idx) => ({
      id: `ch-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      title: title.slice(0, 120),
      done: false,
    }));

    setChapters((prev) => [...prev, ...added]);
    setNewChapterInput("");
  };

  const handleToggleChapter = (id: string) => {
    setChapters((prev) =>
      prev.map((c) => (c.id === id ? { ...c, done: !c.done } : c)),
    );
  };

  const handleRemoveChapter = (id: string) => {
    setChapters((prev) => prev.filter((c) => c.id !== id));
  };

  const handleSaveChecklist = async () => {
    if (isSaving) return;

    setIsSaving(true);
    try {
      const res = await updateExamSyllabusChecklistAction(exam.id, {
        notes: baseNotes,
        chapters,
        readinessPercent: computedReadiness,
      });

      if (!res.success) {
        showToast(res.error ?? "Unable to save syllabus checklist.", "error");
        setIsSaving(false);
        return;
      }

      showToast(
        chapters.length > 0
          ? `Saved ${completedCount}/${chapters.length} chapters (${computedReadiness}% readiness).`
          : hadInitialChapters
            ? "All chapters removed — readiness reset to 0%."
            : "Syllabus checklist updated.",
        "success",
      );
      router.refresh();
      onClose();
    } catch {
      showToast("Network error while saving checklist.", "error");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={() => {
        if (!isSaving) onClose();
      }}
      title={`${exam.title} — Syllabus Chapters`}
      description="Tick off completed chapters to automatically update your exam readiness percentage."
    >
      <div className="space-y-4">
        {/* Live Auto-Updating Readiness Preview Bar */}
        <div className="rounded-2xl border border-violet-400/25 bg-white/[0.04] p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-200">
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
              <span>Auto-Calculated Readiness</span>
            </span>
            <span className="font-mono font-bold text-white">
              {computedReadiness}%{" "}
              <span className="font-sans text-[11px] font-normal text-slate-400">
                ({completedCount}/{chapters.length} chapters)
              </span>
            </span>
          </div>

          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/[0.08] p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-violet-500 to-fuchsia-500 shadow-[0_0_14px_rgba(168,85,247,0.75)] transition-all duration-300"
              style={{
                width: `${computedReadiness > 0 ? Math.max(5, computedReadiness) : 0}%`,
              }}
            />
          </div>
        </div>

        {/* Add Chapter Input (Supports comma-separated bulk add) */}
        <form onSubmit={handleAddChapters} className="flex items-center gap-2">
          <input
            type="text"
            value={newChapterInput}
            onChange={(e) => setNewChapterInput(e.target.value)}
            placeholder="Add chapter (or paste comma-separated list)..."
            className="h-9 flex-1 rounded-xl border border-white/[0.12] bg-white/[0.05] px-3.5 text-xs text-white placeholder:text-slate-500 focus:border-violet-400/60 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!newChapterInput.trim()}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-violet-300/45 bg-violet-600/80 px-3.5 text-xs font-semibold text-white transition-all hover:bg-violet-500 disabled:opacity-40 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add</span>
          </button>
        </form>

        {/* Chapter Checklist Items */}
        {chapters.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/[0.1] bg-white/[0.02] px-4 py-8 text-center">
            <ListChecks className="mx-auto h-6 w-6 text-violet-300/80" />
            <p className="mt-2 text-xs font-medium text-slate-300">
              No chapters added yet
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Tip: Type multiple chapters separated by commas (e.g.{" "}
              <span className="text-slate-300">
                Electrostatics, Optics, Modern Physics
              </span>
              ) and hit Add.
            </p>
          </div>
        ) : (
          <ul className="max-h-[250px] space-y-2 overflow-y-auto pr-1">
            {chapters.map((chapter) => (
              <li
                key={chapter.id}
                className={cn(
                  "flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 transition-all",
                  chapter.done
                    ? "border-emerald-400/25 bg-emerald-500/[0.07]"
                    : "border-white/[0.08] bg-white/[0.04] hover:border-violet-400/35",
                )}
              >
                <button
                  type="button"
                  onClick={() => handleToggleChapter(chapter.id)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                >
                  <span
                    className={cn(
                      "flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition-all",
                      chapter.done
                        ? "border-emerald-300/60 bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 shadow-[0_0_10px_rgba(52,211,153,0.5)]"
                        : "border-white/25 bg-white/[0.04]",
                    )}
                  >
                    {chapter.done && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>

                  <span
                    className={cn(
                      "truncate text-xs font-medium",
                      chapter.done
                        ? "line-through text-slate-400"
                        : "text-white",
                    )}
                  >
                    {chapter.title}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRemoveChapter(chapter.id)}
                  aria-label={`Remove ${chapter.title}`}
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {/* Footer Save */}
        <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-3.5">
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="inline-flex h-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 text-xs font-medium text-slate-300 hover:bg-white/[0.08] hover:text-white cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => void handleSaveChecklist()}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 text-xs font-semibold text-white shadow-[0_0_20px_rgba(139,92,246,0.5)] transition-all hover:scale-[1.02] disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <span>Save Progress</span>
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
}
