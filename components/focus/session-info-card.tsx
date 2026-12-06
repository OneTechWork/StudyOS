import { Clock, Layers, CheckCircle2, Info } from "lucide-react";
import type { StudySession, Subject, SubjectColor } from "@/types";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface SessionInfoCardProps {
  mode: "focus" | "break";
  selectedSubject: Subject | undefined;
  recentSessions: StudySession[];
  subjectMap: Map<string, Subject>;
}

const DOT_GLOW_CLASSES: Record<SubjectColor, string> = {
  violet: "bg-violet-400 shadow-[0_0_8px_#a78bfa]",
  blue: "bg-sky-400 shadow-[0_0_8px_#38bdf8]",
  emerald: "bg-emerald-400 shadow-[0_0_8px_#34d399]",
  amber: "bg-amber-400 shadow-[0_0_8px_#fbbf24]",
  rose: "bg-pink-400 shadow-[0_0_8px_#f472b6]",
  cyan: "bg-cyan-400 shadow-[0_0_8px_#22d3ee]",
};

export function SessionInfoCard({
  mode,
  selectedSubject,
  recentSessions,
  subjectMap,
}: SessionInfoCardProps) {
  const activeDot = selectedSubject
    ? (DOT_GLOW_CLASSES[selectedSubject.color] ?? DOT_GLOW_CLASSES.violet)
    : DOT_GLOW_CLASSES.violet;

  return (
    <div className="space-y-4">
      {/* Active Session Parameters */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Session Information</CardTitle>
            <CardDescription>Current timer configuration</CardDescription>
          </div>
          <span
            className={cn(
              "rounded-full border px-2.5 py-0.5 text-[10px] font-semibold",
              mode === "focus"
                ? "border-violet-400/40 bg-violet-500/20 text-violet-200"
                : "border-cyan-400/40 bg-cyan-500/20 text-cyan-200",
            )}
          >
            {mode === "focus" ? "Focus Block" : "Break Block"}
          </span>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3 text-xs">
            <span className="text-slate-400">Selected Subject</span>
            {selectedSubject ? (
              <span className="inline-flex items-center gap-2 font-semibold text-white">
                <span
                  className={cn("h-2 w-2 rounded-full", activeDot)}
                  aria-hidden="true"
                />
                <span>{selectedSubject.name}</span>
              </span>
            ) : (
              <span className="text-slate-500">None</span>
            )}
          </div>

          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3 text-xs">
            <span className="flex items-center gap-1.5 text-slate-400">
              <Clock className="h-3.5 w-3.5 text-violet-300/80" />
              <span>Block Duration</span>
            </span>
            <span className="font-mono font-semibold text-white tabular-nums">
              {mode === "focus" ? "25 min" : "05 min"}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-slate-400">
              <Layers className="h-3.5 w-3.5 text-cyan-300/80" />
              <span>Standard Cycle</span>
            </span>
            <span className="font-mono text-white tabular-nums">
              4 × 25m + 15m rest
            </span>
          </div>

          <div className="glass-subcard rounded-xl p-3 text-xs leading-relaxed text-slate-300">
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-300" />
              <p>
                Real-time countdown engine, desktop completion alerts, and
                automatic session logging are active.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Recent Focus Logs */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Recent Focus Logs</CardTitle>
            <CardDescription>Completed study blocks</CardDescription>
          </div>
          <span className="rounded-full border border-white/[0.1] bg-white/[0.05] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-slate-300">
            {recentSessions.length}
          </span>
        </CardHeader>

        <div className="space-y-2 p-4">
          {recentSessions.slice(0, 3).map((session) => {
            const sub = subjectMap.get(session.subjectId);
            const dotGlow = sub
              ? (DOT_GLOW_CLASSES[sub.color] ?? DOT_GLOW_CLASSES.violet)
              : DOT_GLOW_CLASSES.violet;

            return (
              <div
                key={session.id}
                className="glass-subcard flex items-start justify-between gap-3 rounded-xl px-3.5 py-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <p className="truncate text-xs font-semibold text-white">
                      {session.topic}
                    </p>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400">
                    <span
                      className={cn("h-1.5 w-1.5 rounded-full", dotGlow)}
                      aria-hidden="true"
                    />
                    <span>{sub?.name ?? "Subject"}</span>
                    <span className="text-slate-500">•</span>
                    <span className="text-slate-400">
                      {session.completedAt}
                    </span>
                  </div>
                </div>

                <span className="shrink-0 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-cyan-300 tabular-nums">
                  {session.durationMinutes}m
                </span>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
