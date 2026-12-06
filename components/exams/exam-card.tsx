import { Calendar, Clock, MapPin, BookOpen, Trash2 } from "lucide-react";
import type { Exam, Subject, SubjectColor } from "@/types";
import { formatShortDate, getDaysRemaining, cn } from "@/lib/utils";

export interface ExamCardProps {
  exam: Exam;
  subject: Subject | undefined;
  onDelete: (examId: string) => void;
}

const DOT_GLOW_CLASSES: Record<SubjectColor, string> = {
  violet: "bg-violet-400 shadow-[0_0_8px_#a78bfa]",
  blue: "bg-sky-400 shadow-[0_0_8px_#38bdf8]",
  emerald: "bg-emerald-400 shadow-[0_0_8px_#34d399]",
  amber: "bg-amber-400 shadow-[0_0_8px_#fbbf24]",
  rose: "bg-pink-400 shadow-[0_0_8px_#f472b6]",
  cyan: "bg-cyan-400 shadow-[0_0_8px_#22d3ee]",
};

function getCountdownMeta(daysLeft: number): {
  label: string;
  pillClass: string;
  accentBorder: string;
  numberColor: string;
} {
  if (daysLeft === 0) {
    return {
      label: "Exam Today",
      pillClass:
        "border-rose-400/45 bg-rose-500/20 text-rose-200 shadow-[0_0_12px_rgba(244,63,94,0.3)]",
      accentBorder: "border-rose-400/40 bg-rose-500/10",
      numberColor: "text-rose-300",
    };
  }
  if (daysLeft <= 7) {
    return {
      label: "High Priority",
      pillClass:
        "border-rose-400/45 bg-rose-500/20 text-rose-200 shadow-[0_0_12px_rgba(244,63,94,0.3)]",
      accentBorder: "border-rose-400/40 bg-rose-500/10",
      numberColor: "text-rose-300",
    };
  }
  if (daysLeft <= 14) {
    return {
      label: "Upcoming Soon",
      pillClass:
        "border-amber-400/40 bg-amber-500/15 text-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.22)]",
      accentBorder: "border-amber-400/35 bg-amber-500/10",
      numberColor: "text-amber-300",
    };
  }
  return {
    label: "Scheduled",
    pillClass:
      "border-violet-400/40 bg-violet-500/15 text-violet-200 shadow-[0_0_12px_rgba(139,92,246,0.25)]",
    accentBorder: "border-violet-400/30 bg-violet-500/10",
    numberColor: "text-violet-200",
  };
}

export function ExamCard({ exam, subject, onDelete }: ExamCardProps) {
  const dotGlow = subject
    ? (DOT_GLOW_CLASSES[subject.color] ?? DOT_GLOW_CLASSES.violet)
    : DOT_GLOW_CLASSES.violet;

  const daysLeft = getDaysRemaining(exam.examDate);
  const countdown = getCountdownMeta(daysLeft);

  return (
    <div className="glass-card flex flex-col justify-between rounded-2xl p-5">
      <div>
        {/* Top Row: Subject Badge + Urgency + Delete */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.05] px-2.5 py-0.5 text-[11px] font-semibold text-white">
              <span
                className={cn("h-1.5 w-1.5 rounded-full", dotGlow)}
                aria-hidden="true"
              />
              <span>{subject?.name ?? "Subject"}</span>
            </span>
            <span
              className={cn(
                "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold",
                countdown.pillClass,
              )}
            >
              {countdown.label}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onDelete(exam.id)}
            aria-label={`Remove ${exam.title}`}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-slate-300 transition-all hover:border-rose-400/50 hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Exam Title + Countdown Box */}
        <div className="mt-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-base font-bold tracking-tight text-white leading-snug">
              {exam.title}
            </h3>

            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                <Calendar className="h-3.5 w-3.5 text-violet-300/80" />
                <span>{formatShortDate(exam.examDate)}</span>
              </span>

              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-cyan-300">
                <Clock className="h-3.5 w-3.5" />
                <span>{exam.startTime}</span>
              </span>

              {exam.room && (
                <span className="inline-flex items-center gap-1.5 text-slate-400">
                  <MapPin className="h-3.5 w-3.5 text-violet-300/80" />
                  <span>{exam.room}</span>
                </span>
              )}
            </div>
          </div>

          {/* Glowing Countdown Display */}
          <div
            aria-label={`${daysLeft} days remaining`}
            className={cn(
              "flex w-20 shrink-0 flex-col items-center justify-center rounded-2xl border px-2.5 py-2 text-center backdrop-blur-md",
              countdown.accentBorder,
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
        </div>
      </div>

      {/* Syllabus Coverage Footer */}
      <div className="mt-4 border-t border-white/[0.08] pt-3.5">
        <div className="flex items-start gap-2 text-xs text-slate-300">
          <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-300/80" />
          <p className="line-clamp-2 leading-relaxed">
            {exam.syllabusNotes || "Full syllabus coverage — notes not added."}
          </p>
        </div>
      </div>
    </div>
  );
}
