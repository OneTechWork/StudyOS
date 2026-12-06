import Link from "next/link";
import { ArrowUpRight, Clock, MapPin } from "lucide-react";
import type { Subject, TimetableSlot } from "@/types";
import { SUBJECT_COLOR_MAP, cn } from "@/lib/utils";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface TodayScheduleCardProps {
  dayLabel: string;
  slots: TimetableSlot[];
  subjectMap: Map<string, Subject>;
}

export function TodayScheduleCard({
  dayLabel,
  slots,
  subjectMap,
}: TodayScheduleCardProps) {
  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <div>
          <CardTitle>Today&apos;s Timetable ({dayLabel})</CardTitle>
          <CardDescription>
            {slots.length} scheduled {slots.length === 1 ? "period" : "periods"}
          </CardDescription>
        </div>

        <Link
          href="/timetable"
          className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-elevated px-2.5 py-1 text-xs font-medium text-secondary transition-colors hover:bg-surface-hover hover:text-primary"
        >
          <span>Full Schedule</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </CardHeader>

      {slots.length === 0 ? (
        <div className="px-5 py-8 text-center text-xs text-secondary">
          No classes or study blocks scheduled for today.
        </div>
      ) : (
        <div className="divide-y divide-border">
          {slots.map((slot) => {
            const subject = subjectMap.get(slot.subjectId);
            const colorStyle = subject
              ? SUBJECT_COLOR_MAP[subject.color]
              : SUBJECT_COLOR_MAP.violet;

            return (
              <div
                key={slot.id}
                className="flex flex-col justify-between gap-2 px-5 py-3.5 transition-colors hover:bg-surface-hover/50 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "h-2 w-2 shrink-0 rounded-full",
                        colorStyle.dot,
                      )}
                      aria-hidden="true"
                    />
                    <span className="truncate text-sm font-medium text-primary">
                      {subject?.name ?? "Subject"}
                    </span>
                    {subject && (
                      <span className="rounded border border-border bg-surface-elevated px-1.5 py-0.5 font-mono text-[10px] text-secondary">
                        {subject.code}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 truncate text-xs text-secondary">
                    {slot.topic || "General study block"}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-3 text-xs text-secondary sm:flex-col sm:items-end sm:gap-1">
                  <span className="inline-flex items-center gap-1 font-mono font-medium text-primary tabular-nums">
                    <Clock className="h-3 w-3 text-muted" />
                    <span>
                      {slot.startTime} – {slot.endTime}
                    </span>
                  </span>
                  {slot.room && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                      <MapPin className="h-3 w-3" />
                      <span>{slot.room}</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
