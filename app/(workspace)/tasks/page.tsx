import * as React from "react";
import { connection } from "next/server";
import { getUserSubjects } from "@/lib/queries/subjects";
import { getUserTasks } from "@/lib/queries/tasks";
import { getServerRequestTimeZone } from "@/lib/timezone-server";
import { getZonedDateParts } from "@/lib/date-utils";
import { TasksManager } from "@/components/tasks/tasks-manager";

function TasksFallback() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading Homework and Tasks"
      className="space-y-6 animate-pulse"
    >
      {/* Header Skeleton */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <div className="h-8 w-52 rounded-xl bg-white/[0.08]" />
          <div className="h-3.5 w-72 rounded-lg bg-white/[0.05]" />
        </div>
        <div className="h-10 w-40 rounded-2xl border border-violet-400/25 bg-violet-500/15" />
      </div>

      {/* 3 KPI Cards Skeleton */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((card) => (
          <div
            key={card}
            className="glass-card h-28 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5"
          >
            <div className="flex items-start justify-between">
              <div className="space-y-2.5">
                <div className="h-3 w-24 rounded bg-white/[0.08]" />
                <div className="h-7 w-12 rounded-lg bg-white/[0.1]" />
              </div>
              <div className="h-9 w-9 rounded-xl bg-white/[0.07]" />
            </div>
          </div>
        ))}
      </div>

      {/* Filter Bar Skeleton */}
      <div className="glass-card h-14 rounded-2xl border border-white/[0.08] bg-white/[0.03]" />

      {/* Task Rows Skeleton */}
      <div className="glass-card space-y-2.5 rounded-2xl p-4">
        {[1, 2, 3, 4].map((row) => (
          <div
            key={row}
            className="glass-subcard flex items-center justify-between gap-3 rounded-xl px-4 py-4"
          >
            <div className="flex items-center gap-3.5">
              <div className="h-5 w-5 rounded-md bg-white/[0.08]" />
              <div className="space-y-2">
                <div className="h-4 w-48 rounded bg-white/[0.1]" />
                <div className="h-3 w-32 rounded bg-white/[0.05]" />
              </div>
            </div>
            <div className="flex gap-1.5">
              <div className="h-8 w-8 rounded-xl bg-white/[0.06]" />
              <div className="h-8 w-8 rounded-xl bg-white/[0.06]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

async function TasksContent() {
  await connection();

  const [subjects, tasks, timeZone] = await Promise.all([
    getUserSubjects(),
    getUserTasks(),
    getServerRequestTimeZone(),
  ]);

  const zonedNow = getZonedDateParts(new Date(), timeZone);

  return (
    <TasksManager
      subjects={subjects}
      tasks={tasks}
      timeZone={timeZone}
      initialTodayStr={zonedNow.dateKey}
      initialTodayMondayIdx={zonedNow.mondayIndex}
    />
  );
}

export default function TasksPage() {
  return (
    <React.Suspense fallback={<TasksFallback />}>
      <TasksContent />
    </React.Suspense>
  );
}
