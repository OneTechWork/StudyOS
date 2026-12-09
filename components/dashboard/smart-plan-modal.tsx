"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Clock,
  GraduationCap,
  CheckSquare,
  BookOpen,
  Coffee,
  Play,
  PlusCircle,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast-provider";
import { createTaskAction } from "@/lib/actions/tasks";
import { getDateKeyInTimeZone } from "@/lib/date-utils";
import {
  getMondayIndexFromDateKey,
  isTaskScheduledOnDay,
} from "@/lib/constants/tasks";
import type { WorkspaceAnalyticsData } from "@/lib/queries/analytics";
import type { SubjectColor } from "@/types";
import { cn } from "@/lib/utils";

export interface SmartPlanModalProps {
  open: boolean;
  onClose: () => void;
  data: WorkspaceAnalyticsData;
}

type PlanBlockType = "exam" | "task" | "subject" | "break";

interface GeneratedStudyBlock {
  id: string;
  type: PlanBlockType;
  title: string;
  subtitle: string;
  reasonTag: string;
  durationMinutes: number;
  startTimeLabel: string;
  endTimeLabel: string;
  subjectId: string | null;
  subjectName: string | null;
  color: SubjectColor;
}

const DOT_GLOW: Record<SubjectColor, string> = {
  violet: "bg-violet-400 shadow-[0_0_8px_#a78bfa]",
  blue: "bg-sky-400 shadow-[0_0_8px_#38bdf8]",
  emerald: "bg-emerald-400 shadow-[0_0_8px_#34d399]",
  amber: "bg-amber-400 shadow-[0_0_8px_#fbbf24]",
  rose: "bg-pink-400 shadow-[0_0_8px_#f472b6]",
  cyan: "bg-cyan-400 shadow-[0_0_8px_#22d3ee]",
};

function formatClock(date: Date): string {
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function deterministicJitter(seed: number, index: number): number {
  const x = Math.sin((index + 1) * 12.9898 + seed * 78.233) * 43758.5453;
  const frac = x - Math.floor(x);
  return Math.round((frac - 0.5) * 90);
}

export function SmartPlanModal({ open, onClose, data }: SmartPlanModalProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [availableHours, setAvailableHours] = React.useState<number>(3);
  const [shuffleSeed, setShuffleSeed] = React.useState<number>(0);
  const [isSyncingTasks, setIsSyncingTasks] = React.useState(false);

  const generatedPlan = React.useMemo<GeneratedStudyBlock[]>(() => {
    const totalBudgetMinutes = availableHours * 60;
    const rawCandidates: Array<{
      type: Exclude<PlanBlockType, "break">;
      title: string;
      subtitle: string;
      reasonTag: string;
      durationMinutes: number;
      subjectId: string | null;
      subjectName: string | null;
      color: SubjectColor;
      score: number;
    }> = [];

    // 1. Score Upcoming Exams (Closer date + lower readiness = higher priority)
    for (const exam of data.upcomingExams) {
      const urgencyBonus = Math.max(0, 14 - exam.daysLeft) * 8;
      const readinessGap = Math.max(10, 100 - exam.readinessPercent);
      const score = 120 + urgencyBonus + readinessGap;
      const blockMins = exam.daysLeft <= 3 ? 60 : 50;

      rawCandidates.push({
        type: "exam",
        title: `Exam Prep: ${exam.title}`,
        subtitle: `${exam.subjectName ?? "Core Syllabus"} • Readiness ${exam.readinessPercent}%`,
        reasonTag:
          exam.daysLeft === 0
            ? "Exam Today"
            : exam.daysLeft === 1
              ? "Tomorrow"
              : `${exam.daysLeft}d left`,
        durationMinutes: blockMins,
        subjectId: exam.subjectId,
        subjectName: exam.subjectName,
        color: exam.subjectColor ?? "rose",
        score,
      });
    }

    // 2. Score Pending Priority Tasks
    const todayStr = getDateKeyInTimeZone(new Date(), data.timeZone);
    const todayMondayIdx = getMondayIndexFromDateKey(todayStr);
    for (const task of data.priorityTasks) {
      if (task.isRecurring) {
        if (task.lastCompletedDate === todayStr) continue;
        if (!isTaskScheduledOnDay(task.repeatDays, todayMondayIdx)) continue;
      } else if (task.status === "completed") {
        continue;
      }

      let score =
        task.priority === "high" ? 115 : task.priority === "medium" ? 85 : 60;
      let tag = `${task.priority.toUpperCase()} Priority`;

      if (task.isRecurring) {
        score += 40;
        tag = "Routine Today";
      } else if (task.dueDate) {
        if (task.dueDate < todayStr) {
          score += 55;
          tag = "Overdue";
        } else if (task.dueDate === todayStr) {
          score += 40;
          tag = "Due Today";
        }
      }

      rawCandidates.push({
        type: "task",
        title: task.title,
        subtitle: task.subjectName
          ? `${task.subjectName} ${task.isRecurring ? "Routine" : "Assignment"}`
          : task.isRecurring
            ? "Daily Routine"
            : "Action Item",
        reasonTag: tag,
        durationMinutes: task.priority === "high" ? 45 : 35,
        subjectId: task.subjectId,
        subjectName: task.subjectName,
        color: task.subjectColor ?? "amber",
        score,
      });
    }

    // 3. Score Lagging Weekly Subjects
    for (const subj of data.subjectBreakdown) {
      const remainingHours = Math.max(
        0,
        subj.targetHoursPerWeek - subj.loggedHoursThisWeek,
      );
      if (remainingHours <= 0 && data.subjectBreakdown.length > 1) continue;

      const lagRatio =
        subj.targetHoursPerWeek > 0
          ? remainingHours / subj.targetHoursPerWeek
          : 0.5;
      const score = 50 + Math.round(lagRatio * 65);

      rawCandidates.push({
        type: "subject",
        title: `${subj.name} Deep Study`,
        subtitle: `${subj.loggedHoursThisWeek}h / ${subj.targetHoursPerWeek}h weekly target`,
        reasonTag: `${Math.round(remainingHours * 10) / 10}h behind goal`,
        durationMinutes: 50,
        subjectId: subj.id,
        subjectName: subj.name,
        color: subj.color,
        score,
      });
    }

    // Fallback if workspace has no exams, tasks, or subjects yet
    if (rawCandidates.length === 0) {
      rawCandidates.push(
        {
          type: "subject",
          title: "Core Concept Revision Block",
          subtitle: "Review class notes & key formulas",
          reasonTag: "Foundation",
          durationMinutes: 50,
          subjectId: null,
          subjectName: "General Study",
          color: "violet",
          score: 100,
        },
        {
          type: "task",
          title: "Practice Problem Solving",
          subtitle: "Active recall & sample questions",
          reasonTag: "Practice",
          durationMinutes: 45,
          subjectId: null,
          subjectName: "General Study",
          color: "cyan",
          score: 90,
        },
      );
    }

    // Sort by score with noticeable deterministic variation when user clicks Regenerate
    const sorted = rawCandidates
      .map((item, idx) => ({
        item,
        effectiveScore:
          shuffleSeed === 0
            ? item.score
            : item.score + deterministicJitter(shuffleSeed, idx),
      }))
      .sort((a, b) => b.effectiveScore - a.effectiveScore)
      .map((entry) => entry.item);

    // Allocate both study blocks AND 10m recovery breaks within totalBudgetMinutes
    const blocks: GeneratedStudyBlock[] = [];
    let usedTotalMinutes = 0;
    let cursorTime = new Date();
    const remMins = cursorTime.getMinutes() % 5;
    if (remMins !== 0) {
      cursorTime = new Date(cursorTime.getTime() + (5 - remMins) * 60000);
    }

    let candidateIdx = 0;
    let guard = 0;

    while (usedTotalMinutes < totalBudgetMinutes && guard < 12) {
      guard += 1;
      const item = sorted[candidateIdx % sorted.length];
      candidateIdx += 1;

      const remainingBudget = totalBudgetMinutes - usedTotalMinutes;
      const blockDuration = Math.min(item.durationMinutes, remainingBudget);
      if (blockDuration < 15) break;

      const startStr = formatClock(cursorTime);
      const endDate = new Date(cursorTime.getTime() + blockDuration * 60000);
      const endStr = formatClock(endDate);

      blocks.push({
        id: `plan-${guard}-${item.title}`,
        type: item.type,
        title:
          candidateIdx > sorted.length
            ? `${item.title} (Part ${Math.ceil(candidateIdx / sorted.length)})`
            : item.title,
        subtitle: item.subtitle,
        reasonTag: item.reasonTag,
        durationMinutes: blockDuration,
        startTimeLabel: startStr,
        endTimeLabel: endStr,
        subjectId: item.subjectId,
        subjectName: item.subjectName,
        color: item.color,
      });

      usedTotalMinutes += blockDuration;
      cursorTime = endDate;

      // Insert a 10m recovery break only if >=15m of study budget stays after break
      if (usedTotalMinutes + 10 + 15 <= totalBudgetMinutes) {
        const breakStart = formatClock(cursorTime);
        const breakEnd = new Date(cursorTime.getTime() + 10 * 60000);
        blocks.push({
          id: `break-${guard}`,
          type: "break",
          title: "Recovery Break",
          subtitle: "Hydrate, stretch & rest eyes away from screen",
          reasonTag: "10m Reset",
          durationMinutes: 10,
          startTimeLabel: breakStart,
          endTimeLabel: formatClock(breakEnd),
          subjectId: null,
          subjectName: null,
          color: "emerald",
        });
        usedTotalMinutes += 10;
        cursorTime = breakEnd;
      }
    }

    return blocks;
  }, [
    availableHours,
    data.upcomingExams,
    data.priorityTasks,
    data.subjectBreakdown,
    data.timeZone,
    shuffleSeed,
  ]);

  const studyBlocksOnly = React.useMemo(
    () => generatedPlan.filter((b) => b.type !== "break"),
    [generatedPlan],
  );

  const totalStudyMinutes = React.useMemo(
    () => studyBlocksOnly.reduce((sum, b) => sum + b.durationMinutes, 0),
    [studyBlocksOnly],
  );

  const handleSavePlanToTasks = async () => {
    if (isSyncingTasks || studyBlocksOnly.length === 0) return;

    setIsSyncingTasks(true);
    const todayStr = getDateKeyInTimeZone(new Date(), data.timeZone);
    const existingNormalized = new Set(
      data.priorityTasks.map((t) => t.title.trim().toLowerCase()),
    );

    let createdCount = 0;
    let skippedDuplicates = 0;

    try {
      for (const block of studyBlocksOnly) {
        const taskTitle = `${block.title} (${block.durationMinutes}m)`;
        const rawLower = block.title.trim().toLowerCase();
        if (
          existingNormalized.has(taskTitle.toLowerCase()) ||
          existingNormalized.has(rawLower)
        ) {
          skippedDuplicates += 1;
          continue;
        }

        const res = await createTaskAction({
          title: taskTitle,
          description: `Smart Plan slot: ${block.startTimeLabel} – ${block.endTimeLabel} • ${block.subtitle}`,
          subjectId: block.subjectId,
          dueDate: todayStr,
          priority: block.type === "exam" ? "high" : "medium",
        });
        if (res.success) {
          createdCount += 1;
          existingNormalized.add(taskTitle.toLowerCase());
        }
      }

      if (createdCount > 0) {
        showToast(
          `Added ${createdCount} study blocks to today's Tasks!`,
          "success",
        );
        router.refresh();
        onClose();
      } else if (skippedDuplicates > 0) {
        showToast(
          "Matching study tasks are already queued in your Tasks list.",
          "success",
        );
        onClose();
      } else {
        showToast("Unable to add blocks to tasks right now.", "error");
      }
    } catch {
      showToast("Network error while saving study plan.", "error");
    } finally {
      setIsSyncingTasks(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!isSyncingTasks) onClose();
      }}
      title="Smart Daily Study Plan"
      description="Auto-prioritized from your upcoming exams, overdue tasks, and weekly subject targets."
    >
      <div className="space-y-4">
        {/* Time Budget Selector + Shuffle Button */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-cyan-300" />
            <span className="text-xs font-medium text-slate-300">
              Study Window Today:
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[1, 2, 3, 4, 6].map((hrs) => {
              const active = availableHours === hrs;
              return (
                <button
                  key={hrs}
                  type="button"
                  onClick={() => setAvailableHours(hrs)}
                  className={cn(
                    "rounded-full border px-3 py-1 font-mono text-xs font-semibold transition-all cursor-pointer",
                    active
                      ? "border-violet-400/60 bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-[0_0_16px_rgba(139,92,246,0.5)]"
                      : "border-white/[0.1] bg-white/[0.04] text-slate-300 hover:border-violet-400/40 hover:text-white",
                  )}
                >
                  {hrs}h
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setShuffleSeed((s) => s + 1)}
              title="Re-order plan blocks"
              className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.05] text-slate-300 transition-colors hover:border-cyan-400/50 hover:text-cyan-300 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Timeline Blocks List */}
        <div className="max-h-[340px] space-y-2.5 overflow-y-auto pr-1">
          {generatedPlan.map((block) => {
            const isBreak = block.type === "break";
            const Icon =
              block.type === "exam"
                ? GraduationCap
                : block.type === "task"
                  ? CheckSquare
                  : block.type === "break"
                    ? Coffee
                    : BookOpen;

            return (
              <div
                key={block.id}
                className={cn(
                  "rounded-xl border p-3.5 transition-all",
                  isBreak
                    ? "border-emerald-400/20 bg-emerald-500/[0.06]"
                    : "border-white/[0.09] bg-white/[0.04] hover:border-violet-400/40",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div
                      className={cn(
                        "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border",
                        isBreak
                          ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
                          : "border-violet-400/35 bg-violet-500/15 text-violet-200",
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {!isBreak && (
                          <span
                            className={cn(
                              "h-2 w-2 shrink-0 rounded-full",
                              DOT_GLOW[block.color],
                            )}
                          />
                        )}
                        <p className="truncate text-xs font-bold text-white">
                          {block.title}
                        </p>
                        <span
                          className={cn(
                            "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                            isBreak
                              ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-300"
                              : "border-cyan-400/30 bg-cyan-500/10 text-cyan-300",
                          )}
                        >
                          {block.reasonTag}
                        </span>
                      </div>

                      <p className="mt-1 truncate text-[11px] text-slate-400">
                        {block.subtitle}
                      </p>

                      <p className="mt-1.5 font-mono text-[11px] font-medium text-slate-300">
                        {block.startTimeLabel} – {block.endTimeLabel} (
                        {block.durationMinutes}m)
                      </p>
                    </div>
                  </div>

                  {!isBreak && (
                    <Link
                      href="/focus"
                      onClick={onClose}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-violet-400/40 bg-violet-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-violet-200 transition-colors hover:bg-violet-500/30 hover:text-white"
                    >
                      <Play className="h-3 w-3 fill-current" />
                      <span>Focus</span>
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.08] pt-3.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-violet-300" />
            <span>
              {studyBlocksOnly.length} focus blocks ({totalStudyMinutes}m focus
              in {availableHours}h window)
            </span>
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isSyncingTasks}
              onClick={onClose}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-xs font-medium text-slate-300 hover:bg-white/[0.08] hover:text-white cursor-pointer"
            >
              Close
            </button>

            <button
              type="button"
              disabled={isSyncingTasks || studyBlocksOnly.length === 0}
              onClick={() => void handleSavePlanToTasks()}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 text-xs font-semibold text-white shadow-[0_0_20px_rgba(139,92,246,0.5)] transition-all hover:scale-[1.02] disabled:opacity-50 cursor-pointer"
            >
              {isSyncingTasks ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Adding...</span>
                </>
              ) : (
                <>
                  <PlusCircle className="h-3.5 w-3.5" />
                  <span>Add All to Today&apos;s Tasks</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
