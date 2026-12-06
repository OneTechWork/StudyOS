"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, BookOpen, Loader2, Clock, Sparkles } from "lucide-react";
import type { Subject } from "@/types";
import {
  createSubjectAction,
  updateSubjectAction,
  deleteSubjectAction,
} from "@/lib/actions/subjects";
import { Modal } from "@/components/ui/modal";
import { SubjectCard } from "@/components/subjects/subject-card";
import {
  SubjectModal,
  type SubjectFormValues,
} from "@/components/subjects/subject-modal";
import { useToast } from "@/components/ui/toast-provider";

export interface SubjectsManagerProps {
  subjects: Subject[];
}

export function SubjectsManager({ subjects }: SubjectsManagerProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingSubject, setEditingSubject] = React.useState<Subject | null>(
    null,
  );
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [modalError, setModalError] = React.useState<string | null>(null);

  const [deletingSubject, setDeletingSubject] = React.useState<Subject | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = React.useState(false);

  const totalWeeklyTarget = subjects.reduce(
    (sum, item) => sum + item.targetHoursPerWeek,
    0,
  );
  const totalLoggedThisWeek =
    Math.round(
      subjects.reduce((sum, item) => sum + item.completedHoursThisWeek, 0) * 10,
    ) / 10;

  const overallCompletionPercent =
    totalWeeklyTarget > 0
      ? Math.min(
          100,
          Math.round((totalLoggedThisWeek / totalWeeklyTarget) * 100),
        )
      : 0;

  const handleOpenAdd = () => {
    setEditingSubject(null);
    setModalError(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (subject: Subject) => {
    setEditingSubject(subject);
    setModalError(null);
    setModalOpen(true);
  };

  const handleRequestDelete = (subjectId: string) => {
    const target = subjects.find((s) => s.id === subjectId) ?? null;
    setDeletingSubject(target);
  };

  const handleConfirmDelete = async () => {
    if (!deletingSubject || isDeleting) return;

    setIsDeleting(true);

    try {
      const result = await deleteSubjectAction(deletingSubject.id);
      if (!result.success) {
        showToast(result.error ?? "Failed to delete subject.", "error");
      } else {
        showToast(
          `"${deletingSubject.name}" was removed from your subjects.`,
          "success",
        );
        router.refresh();
      }
    } catch {
      showToast(
        "Network error while deleting subject. Please try again.",
        "error",
      );
    } finally {
      setIsDeleting(false);
      setDeletingSubject(null);
    }
  };

  const handleSaveSubject = async (values: SubjectFormValues) => {
    if (isSubmitting) return;

    setIsSubmitting(true);
    setModalError(null);

    try {
      const result = editingSubject
        ? await updateSubjectAction(editingSubject.id, values)
        : await createSubjectAction(values);

      if (!result.success) {
        setModalError(result.error ?? "Unable to save subject.");
        setIsSubmitting(false);
        return;
      }

      setModalOpen(false);
      setEditingSubject(null);
      showToast(
        editingSubject
          ? `Updated "${values.name}".`
          : `Added "${values.name}" to your subjects.`,
        "success",
      );
      router.refresh();
    } catch {
      setModalError("Network error while saving subject. Please try again.");
    } finally {
      setIsSubmitting(false);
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
              Enrolled{" "}
              <span className="bg-gradient-to-r from-white via-violet-200 to-purple-300 bg-clip-text text-transparent">
                Subjects
              </span>
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.22)]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
              Synced
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Manage enrolled courses, weekly study hour goals, and glowing color
            tags.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 text-xs font-semibold text-white shadow-[0_0_26px_rgba(139,92,246,0.58),inset_0_1px_1px_rgba(255,255,255,0.35)] transition-all hover:scale-[1.02] hover:shadow-[0_0_34px_rgba(167,139,250,0.8)] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Add Subject</span>
        </button>
      </div>

      {/* Top 3 Frosted Glass KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-300/90">
                Active Subjects
              </p>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
                {subjects.length}
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-300/45 bg-gradient-to-br from-violet-500/35 to-purple-600/25 text-violet-300 shadow-[0_0_22px_rgba(139,92,246,0.5)]">
              <BookOpen className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-violet-300">
            Color-coded curriculum modules
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-300/90">
                Weekly Target Allocation
              </p>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
                {totalWeeklyTarget}h
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-300/40 bg-gradient-to-br from-cyan-400/30 to-teal-500/20 text-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.42)]">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-cyan-300">
            Combined weekly study commitment
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-300/90">
                Logged This Week
              </p>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
                {totalLoggedThisWeek}h
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-300/40 bg-gradient-to-br from-emerald-400/30 to-teal-500/20 text-emerald-300 shadow-[0_0_20px_rgba(52,211,153,0.42)]">
              <Sparkles className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-emerald-300">
            {overallCompletionPercent}% of weekly goal achieved
          </p>
        </div>
      </div>

      {/* Subjects Grid or Frosted Empty State */}
      {subjects.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center rounded-2xl px-6 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-300/45 bg-gradient-to-br from-violet-500/35 to-purple-600/25 text-violet-200 shadow-[0_0_24px_rgba(139,92,246,0.5)]">
            <BookOpen className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-bold text-white">
            No subjects configured yet
          </h2>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
            Add your school subjects with color tags and weekly study targets to
            organize your timetable, tasks, and analytics.
          </p>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.55)] transition-all hover:scale-[1.02] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add First Subject</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {subjects.map((subject) => (
            <SubjectCard
              key={subject.id}
              subject={subject}
              onEdit={handleOpenEdit}
              onDelete={handleRequestDelete}
            />
          ))}
        </div>
      )}

      {/* Add / Edit Subject Modal */}
      <SubjectModal
        open={modalOpen}
        onClose={() => {
          if (!isSubmitting) setModalOpen(false);
        }}
        editingSubject={editingSubject}
        isSubmitting={isSubmitting}
        errorMessage={modalError}
        onSubmit={handleSaveSubject}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deletingSubject)}
        onClose={() => {
          if (!isDeleting) setDeletingSubject(null);
        }}
        title="Delete Subject"
        description="This action permanently removes the subject from your account."
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-slate-300">
            Are you sure you want to delete{" "}
            <span className="font-semibold text-white">
              {deletingSubject?.name}
            </span>
            ? Any timetable periods assigned to this subject will also be
            removed, while linked tasks and exams will be kept without a subject
            tag.
          </p>

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => setDeletingSubject(null)}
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
                "Delete Subject"
              )}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
