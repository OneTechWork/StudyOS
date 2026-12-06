import { Pencil, Trash2, Clock, User, BookOpen } from "lucide-react";
import type { Subject, SubjectColor } from "@/types";
import { SUBJECT_COLOR_MAP, cn } from "@/lib/utils";

export interface SubjectCardProps {
  subject: Subject;
  onEdit: (subject: Subject) => void;
  onDelete: (subjectId: string) => void;
}

const SUBJECT_GLOW_STYLES: Record<
  SubjectColor,
  {
    squircle: string;
    bar: string;
    dot: string;
    accentText: string;
  }
> = {
  violet: {
    squircle:
      "border-violet-300/45 bg-gradient-to-br from-violet-500/35 to-purple-600/25 text-violet-200 shadow-[0_0_20px_rgba(139,92,246,0.48)]",
    bar: "from-violet-400 via-purple-500 to-fuchsia-500 shadow-[0_0_14px_rgba(168,85,247,0.75)]",
    dot: "bg-violet-400 shadow-[0_0_8px_#a78bfa]",
    accentText: "text-violet-300",
  },
  blue: {
    squircle:
      "border-sky-300/45 bg-gradient-to-br from-sky-500/35 to-blue-600/25 text-sky-200 shadow-[0_0_20px_rgba(56,189,248,0.42)]",
    bar: "from-cyan-400 via-sky-500 to-blue-500 shadow-[0_0_14px_rgba(56,189,248,0.7)]",
    dot: "bg-sky-400 shadow-[0_0_8px_#38bdf8]",
    accentText: "text-sky-300",
  },
  emerald: {
    squircle:
      "border-emerald-300/45 bg-gradient-to-br from-emerald-400/30 to-teal-500/20 text-emerald-200 shadow-[0_0_20px_rgba(52,211,153,0.42)]",
    bar: "from-emerald-400 via-teal-400 to-cyan-400 shadow-[0_0_14px_rgba(52,211,153,0.7)]",
    dot: "bg-emerald-400 shadow-[0_0_8px_#34d399]",
    accentText: "text-emerald-300",
  },
  amber: {
    squircle:
      "border-amber-300/45 bg-gradient-to-br from-amber-400/30 to-orange-500/20 text-amber-200 shadow-[0_0_20px_rgba(251,191,36,0.42)]",
    bar: "from-amber-400 via-orange-400 to-yellow-400 shadow-[0_0_14px_rgba(251,191,36,0.7)]",
    dot: "bg-amber-400 shadow-[0_0_8px_#fbbf24]",
    accentText: "text-amber-300",
  },
  rose: {
    squircle:
      "border-pink-300/45 bg-gradient-to-br from-pink-500/35 to-rose-500/20 text-pink-200 shadow-[0_0_20px_rgba(236,72,153,0.45)]",
    bar: "from-pink-400 via-rose-500 to-fuchsia-500 shadow-[0_0_14px_rgba(244,114,182,0.7)]",
    dot: "bg-pink-400 shadow-[0_0_8px_#f472b6]",
    accentText: "text-pink-300",
  },
  cyan: {
    squircle:
      "border-cyan-300/45 bg-gradient-to-br from-cyan-400/30 to-teal-500/20 text-cyan-200 shadow-[0_0_20px_rgba(34,211,238,0.45)]",
    bar: "from-cyan-300 via-teal-400 to-violet-500 shadow-[0_0_14px_rgba(34,211,238,0.7)]",
    dot: "bg-cyan-400 shadow-[0_0_8px_#22d3ee]",
    accentText: "text-cyan-300",
  },
};

export function SubjectCard({ subject, onEdit, onDelete }: SubjectCardProps) {
  const colorStyle = SUBJECT_COLOR_MAP[subject.color];
  const glowStyle =
    SUBJECT_GLOW_STYLES[subject.color] ?? SUBJECT_GLOW_STYLES.violet;

  const progressPercent =
    subject.targetHoursPerWeek > 0
      ? Math.min(
          100,
          Math.round(
            (subject.completedHoursThisWeek / subject.targetHoursPerWeek) * 100,
          ),
        )
      : 0;

  return (
    <div className="glass-card group relative flex flex-col justify-between overflow-hidden rounded-2xl p-5">
      <div>
        {/* Top Row: Glowing Squircle + Code Pill + Glass Action Buttons */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-transform duration-200 group-hover:scale-105",
                glowStyle.squircle,
              )}
            >
              <BookOpen className="h-4 w-4" />
            </div>

            <div className="min-w-0">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.05] px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase",
                  glowStyle.accentText,
                )}
              >
                <span
                  className={cn("h-1.5 w-1.5 rounded-full", glowStyle.dot)}
                  aria-hidden="true"
                />
                {subject.code || "SUBJ"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(subject)}
              aria-label={`Edit ${subject.name}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-slate-300 transition-all hover:border-violet-400/50 hover:bg-violet-500/15 hover:text-white hover:shadow-[0_0_14px_rgba(139,92,246,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(subject.id)}
              aria-label={`Remove ${subject.name}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-slate-300 transition-all hover:border-rose-400/50 hover:bg-rose-500/15 hover:text-rose-300 hover:shadow-[0_0_14px_rgba(244,63,94,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Subject Title & Instructor */}
        <div className="mt-4">
          <h3 className="truncate text-base font-bold tracking-tight text-white">
            {subject.name}
          </h3>
          <div className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-400">
            <User className="h-3.5 w-3.5 shrink-0 text-slate-500" />
            <span className="truncate">
              {subject.teacher || "Instructor not assigned"}
            </span>
          </div>
        </div>
      </div>

      {/* Weekly Target Progress */}
      <div className="mt-5 border-t border-white/[0.08] pt-4">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 text-slate-300">
            <Clock className="h-3.5 w-3.5 text-violet-300/80" />
            <span>Weekly Target</span>
          </span>
          <span className="font-mono font-semibold text-white tabular-nums">
            {subject.completedHoursThisWeek}h / {subject.targetHoursPerWeek}h
          </span>
        </div>

        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/[0.08] p-0.5">
          <div
            className={cn(
              "h-full rounded-full bg-gradient-to-r transition-all duration-500",
              glowStyle.bar,
            )}
            style={{
              width: `${progressPercent > 0 ? Math.max(6, progressPercent) : 0}%`,
            }}
          />
        </div>

        <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
          <span>{colorStyle.label} Tag</span>
          <span
            className={cn(
              "font-mono font-medium tabular-nums",
              glowStyle.accentText,
            )}
          >
            {progressPercent}% completed
          </span>
        </div>
      </div>
    </div>
  );
}
