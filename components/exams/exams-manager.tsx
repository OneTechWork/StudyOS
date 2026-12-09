"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  GraduationCap,
  Calendar,
  Clock,
  MapPin,
  Pencil,
  Trash2,
  Minus,
  Loader2,
  Sparkles,
  BookOpen,
  ListChecks,
} from "lucide-react";
import type { Subject, SubjectColor } from "@/types";
import { cn } from "@/lib/utils";
import type { StudyExam } from "@/lib/constants/exams";
import {
  createExamAction,
  updateExamAction,
  updateExamReadinessAction,
  deleteExamAction,
} from "@/lib/actions/exams";
import { Modal } from "@/components/ui/modal";
import { ExamModal, type ExamFormValues } from "@/components/exams/exam-modal";
import {
  SyllabusChecklistModal,
  parseExamSyllabus,
} from "@/components/exams/syllabus-checklist-modal";
import { useToast } from "@/components/ui/toast-provider";

export interface ExamsManagerProps {
  subjects: Subject[];
  exams: StudyExam[];
  examAlertDays?: number;
}

const DOT_GLOW_CLASSES: Record<SubjectColor, string> = {
  violet: "bg-violet-400 shadow-[0_0_8px_#a78bfa]",
  blue: "bg-sky-400 shadow-[0_0_8px_#38bdf8]",
  emerald: "bg-emerald-400 shadow-[0_0_8px_#34d399]",
  amber: "bg-amber-400 shadow-[0_0_8px_#fbbf24]",
  rose: "bg-pink-400 shadow-[0_0_8px_#f472b6]",
  cyan: "bg-cyan-400 shadow-[0_0_8px_#22d3ee]",
};

function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getDaysDifference(examDate: string, todayStr: string): number {
  const examMs = new Date(`${examDate}T00:00:00`).getTime();
  const todayMs = new Date(`${todayStr}T00:00:00`).getTime();
  return Math.round((examMs - todayMs) / (1000 * 60 * 60 * 24));
}

function formatExamDateLabel(examDate: string): string {
  const parsed = new Date(`${examDate}T00:00:00`);
  return parsed.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getCountdownPill(daysLeft: number, alertDays = 7): {
  label: string;
  className: string;
  boxBorder: string;
  numberColor: string;
} {
  if (daysLeft < 0) {
    return {
      label: "Completed",
      className: "border-white/[0.1] bg-white/[0.05] text-slate-400",
      boxBorder: "border-white/[0.08] bg-white/[0.03]",
      numberColor: "text-slate-400",
    };
  }
  if (daysLeft === 0) {
    return {
      label: "Exam Today",
      className:
        "border-rose-400/45 bg-rose-500/20 text-rose-200 shadow-[0_0_14px_rgba(244,63,94,0.3)]",
      boxBorder: "border-rose-400/40 bg-rose-500/10",
      numberColor: "text-rose-300",
    };
  }
  if (daysLeft === 1) {
    return {
      label: "Tomorrow",
      className:
        "border-rose-400/45 bg-rose-500/20 text-rose-200 shadow-[0_0_14px_rgba(244,63,94,0.3)]",
      boxBorder: "border-rose-400/40 bg-rose-500/10",
      numberColor: "text-rose-300",
    };
  }
  if (daysLeft <= alertDays) {
    return {
      label: `In ${daysLeft} days`,
      className:
        "border-amber-400/40 bg-amber-500/15 text-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.22)]",
      boxBorder: "border-amber-400/35 bg-amber-500/10",
      numberColor: "text-amber-300",
    };
  }
  return {
    label: `In ${daysLeft} days`,
    className:
      "border-violet-400/40 bg-violet-500/15 text-violet-200 shadow-[0_0_14px_rgba(139,92,246,0.25)]",
    boxBorder: "border-violet-400/30 bg-violet-500/10",
    numberColor: "text-violet-200",
  };
}

export function ExamsManager({ subjects, exams, examAlertDays = 7 }: ExamsManagerProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const todayStr = React.useMemo(() => getTodayDateString(), []);

  const [timeFilter, setTimeFilter] = React.useState<
    "all" | "upcoming" | "past"
  >("all");
  const [subjectFilter, setSubjectFilter] = React.useState<string>("all");

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingExam, setEditingExam] = React.useState<StudyExam | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [editingHasChapters, setEditingHasChapters] = React.useState(false);
  const [modalError, setModalError] = React.useState<string | null>(null);

  const [checklistExam, setChecklistExam] = React.useState<StudyExam | null>(
    null,
  );

  const [updatingReadinessId, setUpdatingReadinessId] = React.useState<
    string | null
  >(null);
  const [deletingExam, setDeletingExam] = React.useState<StudyExam | null>(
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

  const upcomingExams = React.useMemo(
    () => exams.filter((e) => e.examDate >= todayStr),
    [exams, todayStr],
  );
  const pastExams = React.useMemo(
    () => exams.filter((e) => e.examDate < todayStr),
    [exams, todayStr],
  );

  const nextExamDays =
    upcomingExams.length > 0
      ? getDaysDifference(upcomingExams[0].examDate, todayStr)
      : null;

  const averageReadiness =
    upcomingExams.length > 0
      ? Math.round(
          upcomingExams.reduce((sum, e) => sum + e.readinessPercent, 0) /
            upcomingExams.length,
        )
      : 0;

  const filteredExams = React.useMemo(() => {
    return exams.filter((exam) => {
      if (timeFilter === "upcoming" && exam.examDate < todayStr) return false;
      if (timeFilter === "past" && exam.examDate >= todayStr) return false;
      if (subjectFilter === "general" && exam.subjectId !== null) return false;
      if (
        subjectFilter !== "all" &&
        subjectFilter !== "general" &&
        exam.subjectId !== subjectFilter
      ) {
        return false;
      }
      return true;
    });
  }, [exams, timeFilter, subjectFilter, todayStr]);

  const handleOpenAdd = () => {
    setEditingExam(null);
    setEditingHasChapters(false);
    setModalError(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (exam: StudyExam) => {
    const parsed = parseExamSyllabus(exam.syllabusNotes);
    setEditingHasChapters(parsed.chapters.length > 0);
    setEditingExam({
      ...exam,
      syllabusNotes: parsed.notes,
    });
    setModalError(null);
    setModalOpen(true);
  };

  const handleSaveExam = async (values: ExamFormValues) => {
    if (isSubmitting) return;

    setIsSubmitting(true);
    setModalError(null);

    try {
      const result = editingExam
        ? await updateExamAction(editingExam.id, values)
        : await createExamAction(values);

      if (!result.success) {
        setModalError(result.error ?? "Unable to save exam.");
        setIsSubmitting(false);
        return;
      }

      setModalOpen(false);
      setEditingExam(null);
    setEditingHasChapters(false);
      showToast(
        editingExam
          ? `Updated "${values.title}".`
          : `Scheduled "${values.title}" for ${formatExamDateLabel(values.examDate)}.`,
        "success",
      );
      router.refresh();
    } catch {
      setModalError("Network error while saving exam. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdjustReadiness = async (exam: StudyExam, delta: number) => {
    if (updatingReadinessId) return;

    const nextValue = Math.max(0, Math.min(100, exam.readinessPercent + delta));
    if (nextValue === exam.readinessPercent) return;

    setUpdatingReadinessId(exam.id);

    try {
      const result = await updateExamReadinessAction(exam.id, nextValue);
      if (!result.success) {
        showToast(result.error ?? "Unable to update readiness.", "error");
      } else {
        router.refresh();
      }
    } catch {
      showToast("Network error while updating readiness.", "error");
    } finally {
      setUpdatingReadinessId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingExam || isDeleting) return;

    setIsDeleting(true);

    try {
      const result = await deleteExamAction(deletingExam.id);
      if (!result.success) {
        showToast(result.error ?? "Unable to delete exam.", "error");
      } else {
        showToast(`Removed "${deletingExam.title}".`, "success");
        router.refresh();
      }
    } catch {
      showToast("Network error while deleting exam.", "error");
    } finally {
      setIsDeleting(false);
      setDeletingExam(null);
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
              Exams &amp;{" "}
              <span className="bg-gradient-to-r from-white via-violet-200 to-purple-300 bg-clip-text text-transparent">
                Countdowns
              </span>
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.22)]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
              Synced
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Track upcoming test dates, syllabus chapters, and exam hall details.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 text-xs font-semibold text-white shadow-[0_0_26px_rgba(139,92,246,0.58),inset_0_1px_1px_rgba(255,255,255,0.35)] transition-all hover:scale-[1.02] hover:shadow-[0_0_34px_rgba(167,139,250,0.8)] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Schedule Exam</span>
        </button>
      </div>

      {/* Top 3 Frosted Glass KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-300/90">
                Upcoming Exams
              </p>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
                {upcomingExams.length}
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-300/45 bg-gradient-to-br from-violet-500/35 to-purple-600/25 text-violet-300 shadow-[0_0_22px_rgba(139,92,246,0.5)]">
              <GraduationCap className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-violet-300">
            Scheduled tests &amp; evaluations
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-300/90">
                Next Exam Countdown
              </p>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
                {nextExamDays === null
                  ? "—"
                  : nextExamDays === 0
                    ? "Today"
                    : nextExamDays === 1
                      ? "1 day"
                      : `${nextExamDays} days`}
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-pink-300/40 bg-gradient-to-br from-pink-500/35 to-amber-500/20 text-pink-300 shadow-[0_0_20px_rgba(236,72,153,0.42)]">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-pink-300">
            {upcomingExams[0]?.title
              ? `Next: ${upcomingExams[0].title}`
              : "No upcoming exams"}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-300/90">
                Average Readiness
              </p>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-emerald-300 tabular-nums sm:text-3xl">
                {averageReadiness}%
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-300/40 bg-gradient-to-br from-emerald-400/30 to-teal-500/20 text-emerald-300 shadow-[0_0_20px_rgba(52,211,153,0.42)]">
              <Sparkles className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-emerald-300">
            {upcomingExams.length > 0
              ? "Across upcoming exams • chapter-synced"
              : pastExams.length > 0
                ? "No upcoming exams • past exams archived"
                : "Auto-synced from chapter checklists"}
          </p>
        </div>
      </div>

      {/* Frosted Filter Bar */}
      {exams.length > 0 && (
        <div className="glass-card flex flex-col gap-3 rounded-2xl p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: "All Exams", count: exams.length },
                {
                  id: "upcoming",
                  label: "Upcoming",
                  count: upcomingExams.length,
                },
                { id: "past", label: "Past", count: pastExams.length },
              ] as const
            ).map((tab) => {
              const isActive = timeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTimeFilter(tab.id)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                    isActive
                      ? "border-violet-400/55 bg-gradient-to-r from-violet-600/85 to-purple-600/75 text-white shadow-[0_0_18px_rgba(139,92,246,0.48)]"
                      : "border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-violet-400/35 hover:bg-white/[0.07] hover:text-white",
                  )}
                >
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

          <select
            aria-label="Filter exams by subject"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="h-8 rounded-xl border border-white/[0.1] bg-white/[0.05] px-3 text-xs text-white backdrop-blur-md transition-colors focus:border-violet-400/60 focus:outline-none"
          >
            <option value="all" className="bg-[#0d1324] text-white">
              All Subjects
            </option>
            <option value="general" className="bg-[#0d1324] text-white">
              General / Combined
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
      )}

      {/* Exams Grid or Frosted Empty State */}
      {exams.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center rounded-2xl px-6 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-300/45 bg-gradient-to-br from-violet-500/35 to-purple-600/25 text-violet-200 shadow-[0_0_24px_rgba(139,92,246,0.5)]">
            <GraduationCap className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-bold text-white">
            No exams scheduled yet
          </h2>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
            Add your upcoming tests, mid-terms, and board exams to track live
            countdowns and chapter-by-chapter syllabus readiness.
          </p>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.55)] transition-all hover:scale-[1.02] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Schedule First Exam</span>
          </button>
        </div>
      ) : filteredExams.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-violet-300/40 bg-violet-500/20 text-violet-200">
            <GraduationCap className="h-5 w-5" />
          </div>
          <h2 className="mt-3.5 text-sm font-bold text-white">
            No exams match current filters
          </h2>
          <p className="mt-1 max-w-md text-xs text-slate-400">
            Reset your timeline or subject filters to view all scheduled exams.
          </p>
          <button
            type="button"
            onClick={() => {
              setTimeFilter("all");
              setSubjectFilter("all");
            }}
            className="mt-4 inline-flex h-9 items-center justify-center rounded-xl border border-violet-400/40 bg-violet-500/15 px-4 text-xs font-semibold text-violet-200 transition-colors hover:bg-violet-500/25 cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {filteredExams.map((exam) => {
            const subject = exam.subjectId
              ? subjectById.get(exam.subjectId)
              : undefined;
            const dotGlow = subject
              ? (DOT_GLOW_CLASSES[subject.color] ?? DOT_GLOW_CLASSES.violet)
              : null;
            const daysLeft = getDaysDifference(exam.examDate, todayStr);
            const countdown = getCountdownPill(daysLeft, examAlertDays);
            const isUpdatingThis = updatingReadinessId === exam.id;

            const parsedSyllabus = parseExamSyllabus(exam.syllabusNotes);
            const hasChapters = parsedSyllabus.chapters.length > 0;
            const completedChaptersCount = parsedSyllabus.chapters.filter(
              (c) => c.done,
            ).length;

            const readinessBarGradient =
              exam.readinessPercent >= 80
                ? "from-emerald-400 via-teal-400 to-cyan-400 shadow-[0_0_14px_rgba(52,211,153,0.7)]"
                : exam.readinessPercent >= 40
                  ? "from-cyan-400 via-violet-500 to-fuchsia-500 shadow-[0_0_14px_rgba(168,85,247,0.75)]"
                  : "from-amber-400 via-orange-500 to-pink-500 shadow-[0_0_14px_rgba(251,191,36,0.65)]";

            return (
              <article
                key={exam.id}
                className={cn(
                  "glass-card flex flex-col justify-between rounded-2xl p-5",
                  daysLeft >= 0 &&
                    daysLeft <= examAlertDays &&
                    "border-amber-400/45 shadow-[0_22px_54px_rgba(0,0,0,0.58),0_0_34px_rgba(245,158,11,0.18)]",
                  daysLeft < 0 && "opacity-75",
                )}
              >
                <div>
                  {/* Top Row: Subject Pill + Countdown Badge + Chapters/Edit/Delete */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {subject && dotGlow ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.05] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                          <span
                            className={cn("h-2 w-2 rounded-full", dotGlow)}
                          />
                          <span>{subject.name}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full border border-white/[0.1] bg-white/[0.05] px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                          General
                        </span>
                      )}

                      <span
                        className={cn(
                          "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-wide",
                          countdown.className,
                        )}
                      >
                        {countdown.label}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setChecklistExam(exam)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-2.5 text-[11px] font-semibold text-cyan-200 transition-all hover:border-cyan-300/70 hover:bg-cyan-500/25 hover:text-white cursor-pointer"
                      >
                        <ListChecks className="h-3.5 w-3.5" />
                        <span>
                          {hasChapters
                            ? `${completedChaptersCount}/${parsedSyllabus.chapters.length}`
                            : "Chapters"}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenEdit(exam)}
                        aria-label={`Edit "${exam.title}"`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-slate-300 transition-all hover:border-violet-400/50 hover:bg-violet-500/15 hover:text-white hover:shadow-[0_0_14px_rgba(139,92,246,0.3)] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingExam(exam)}
                        aria-label={`Delete "${exam.title}"`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-slate-300 transition-all hover:border-rose-400/50 hover:bg-rose-500/15 hover:text-rose-300 hover:shadow-[0_0_14px_rgba(244,63,94,0.3)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Exam Title + Right Countdown Box */}
                  <div className="mt-4 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold tracking-tight text-white">
                        {exam.title}
                      </h3>

                      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-300">
                        <span className="inline-flex items-center gap-1.5 font-mono">
                          <Calendar className="h-3.5 w-3.5 text-violet-300/80" />
                          {formatExamDateLabel(exam.examDate)}
                        </span>

                        {exam.startTime && (
                          <span className="inline-flex items-center gap-1.5 font-mono text-cyan-300">
                            <Clock className="h-3.5 w-3.5" />
                            {exam.startTime}
                          </span>
                        )}

                        {exam.room && (
                          <span className="inline-flex items-center gap-1.5 text-slate-400">
                            <MapPin className="h-3.5 w-3.5 text-violet-300/80" />
                            {exam.room}
                          </span>
                        )}
                      </div>
                    </div>

                    {daysLeft >= 0 && (
                      <div
                        className={cn(
                          "flex w-20 shrink-0 flex-col items-center justify-center rounded-2xl border px-2.5 py-2 text-center backdrop-blur-md",
                          countdown.boxBorder,
                        )}
                      >
                        <span
                          className={cn(
                            "font-mono text-2xl font-bold leading-none tabular-nums",
                            countdown.numberColor,
                          )}
                        >
                          {daysLeft}
                        </span>
                        <span className="mt-1 text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                          {daysLeft === 1 ? "Day Left" : "Days Left"}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Syllabus Notes / Chapter Preview Pills */}
                  {parsedSyllabus.notes && (
                    <div className="glass-subcard mt-3.5 flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-xs leading-relaxed text-slate-300">
                      <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-300/80" />
                      <p>{parsedSyllabus.notes}</p>
                    </div>
                  )}

                  {hasChapters && (
                    <button
                      type="button"
                      onClick={() => setChecklistExam(exam)}
                      className="mt-3 flex w-full flex-wrap items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5 text-left transition-colors hover:border-violet-400/40 cursor-pointer"
                    >
                      {parsedSyllabus.chapters.slice(0, 4).map((ch) => (
                        <span
                          key={ch.id}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium",
                            ch.done
                              ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200 line-through"
                              : "border-white/[0.1] bg-white/[0.04] text-slate-300",
                          )}
                        >
                          {ch.title}
                        </span>
                      ))}
                      {parsedSyllabus.chapters.length > 4 && (
                        <span className="text-[10px] font-semibold text-violet-300">
                          +{parsedSyllabus.chapters.length - 4} more
                        </span>
                      )}
                    </button>
                  )}
                </div>

                {/* Syllabus Readiness Progress + Quick Adjust Controls */}
                <div className="mt-4 border-t border-white/[0.08] pt-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">
                      Syllabus Readiness{" "}
                      {hasChapters && (
                        <span className="text-[10px] text-cyan-300">
                          (Auto-synced)
                        </span>
                      )}
                    </span>
                    <div className="flex items-center gap-2">
                      {hasChapters ? (
                        <button
                          type="button"
                          onClick={() => setChecklistExam(exam)}
                          className="rounded-lg border border-white/[0.1] bg-white/[0.05] px-2 py-0.5 font-mono text-xs font-semibold text-white hover:border-cyan-400/50 cursor-pointer"
                        >
                          {exam.readinessPercent}%
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={
                              isUpdatingThis || exam.readinessPercent <= 0
                            }
                            onClick={() => handleAdjustReadiness(exam, -10)}
                            aria-label="Decrease readiness by 10 percent"
                            className="flex h-6 w-6 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.05] text-slate-300 transition-all hover:border-violet-400/50 hover:bg-violet-500/15 hover:text-white disabled:opacity-40 cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>

                          <span className="w-10 text-center font-mono font-semibold text-white tabular-nums">
                            {exam.readinessPercent}%
                          </span>

                          <button
                            type="button"
                            disabled={
                              isUpdatingThis || exam.readinessPercent >= 100
                            }
                            onClick={() => handleAdjustReadiness(exam, 10)}
                            aria-label="Increase readiness by 10 percent"
                            className="flex h-6 w-6 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.05] text-slate-300 transition-all hover:border-violet-400/50 hover:bg-violet-500/15 hover:text-white disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/[0.08] p-0.5">
                    <div
                      className={cn(
                        "h-full rounded-full bg-gradient-to-r transition-all duration-500",
                        readinessBarGradient,
                      )}
                      style={{
                        width: `${exam.readinessPercent > 0 ? Math.max(6, exam.readinessPercent) : 0}%`,
                      }}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Syllabus Chapter Checklist Modal */}
      <SyllabusChecklistModal
        exam={checklistExam}
        onClose={() => setChecklistExam(null)}
      />

      {/* Add / Edit Exam Modal */}
      <ExamModal
        open={modalOpen}
        onClose={() => {
          if (!isSubmitting) setModalOpen(false);
        }}
        subjects={subjects}
        editingExam={editingExam}
        hasSyncedChapters={editingHasChapters}
        isSubmitting={isSubmitting}
        errorMessage={modalError}
        onSubmit={handleSaveExam}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deletingExam)}
        onClose={() => {
          if (!isDeleting) setDeletingExam(null);
        }}
        title="Delete Exam"
        description="This permanently removes the exam from your schedule."
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-slate-300">
            Are you sure you want to delete{" "}
            <span className="font-semibold text-white">
              {deletingExam?.title}
            </span>
            ?
          </p>

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => setDeletingExam(null)}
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
                "Delete Exam"
              )}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
