import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Subject } from "@/types";
import { SUBJECT_COLOR_MAP, cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface SubjectProgressCardProps {
  subjects: Subject[];
}

export function SubjectProgressCard({ subjects }: SubjectProgressCardProps) {
  return (
    <Card className="flex flex-col justify-between">
      <CardHeader>
        <div>
          <CardTitle>Subject-Wise Progress</CardTitle>
          <CardDescription>
            Weekly logged hours vs. target goals
          </CardDescription>
        </div>

        <Link
          href="/subjects"
          className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-elevated px-2.5 py-1 text-xs font-medium text-secondary transition-colors hover:bg-surface-hover hover:text-primary"
        >
          <span>Subjects</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </CardHeader>

      <CardContent className="space-y-4">
        {subjects.map((subject) => {
          const colorStyle = SUBJECT_COLOR_MAP[subject.color];
          const percent =
            subject.targetHoursPerWeek > 0
              ? Math.min(
                  100,
                  Math.round(
                    (subject.completedHoursThisWeek /
                      subject.targetHoursPerWeek) *
                      100,
                  ),
                )
              : 0;

          return (
            <div key={subject.id} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={cn(
                      "h-2 w-2 shrink-0 rounded-full",
                      colorStyle.dot,
                    )}
                    aria-hidden="true"
                  />
                  <span className="truncate font-medium text-primary">
                    {subject.name}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums">
                  <span className="text-secondary">
                    {subject.completedHoursThisWeek}h /{" "}
                    {subject.targetHoursPerWeek}h
                  </span>
                  <span className="w-9 text-right text-muted">{percent}%</span>
                </div>
              </div>

              <div className="h-1.5 w-full overflow-hidden rounded-sm bg-surface-elevated">
                <div
                  className={cn("h-full transition-all", colorStyle.bar)}
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
