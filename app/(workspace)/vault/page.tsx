import * as React from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { StudyVaultManager } from "@/components/vault/study-vault-manager";
import type { Subject, SubjectColor } from "@/types";
import type { SubjectRow } from "@/types/database";

const VALID_COLORS: ReadonlySet<SubjectColor> = new Set([
  "violet",
  "blue",
  "emerald",
  "amber",
  "rose",
  "cyan",
]);

function normalizeColor(color: string): SubjectColor {
  return VALID_COLORS.has(color as SubjectColor)
    ? (color as SubjectColor)
    : "violet";
}

function StudyVaultFallback() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading Study Vault"
      className="space-y-6 animate-pulse"
    >
      {/* Header Skeleton */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <div className="h-8 w-44 rounded-xl bg-white/[0.08]" />
          <div className="h-3.5 w-64 rounded-lg bg-white/[0.05]" />
        </div>
        <div className="h-10 w-36 rounded-2xl border border-violet-400/25 bg-violet-500/15" />
      </div>

      {/* Subject Filter Pills Skeleton */}
      <div className="flex gap-2 overflow-hidden">
        {[1, 2, 3, 4].map((pill) => (
          <div
            key={pill}
            className="h-9 w-24 shrink-0 rounded-full border border-white/[0.08] bg-white/[0.04]"
          />
        ))}
      </div>

      {/* Frosted Glass Resource Cards Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((card) => (
          <div
            key={card}
            className="glass-card h-44 rounded-3xl border border-white/[0.08] bg-white/[0.03] p-5"
          >
            <div className="flex items-center justify-between">
              <div className="h-10 w-10 rounded-2xl bg-white/[0.07]" />
              <div className="h-5 w-16 rounded-full bg-white/[0.06]" />
            </div>
            <div className="mt-4 space-y-2">
              <div className="h-4 w-3/4 rounded-lg bg-white/[0.09]" />
              <div className="h-3 w-1/2 rounded-lg bg-white/[0.05]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

async function StudyVaultContent() {
  await connection();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let subjects: Subject[] = [];

  if (user) {
    const { data: subjectRows } = await supabase
      .from("subjects")
      .select(
        "id, user_id, name, color, code, teacher, target_hours_per_week, created_at",
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: true });

    subjects = ((subjectRows ?? []) as SubjectRow[]).map((row) => ({
      id: row.id,
      name: row.name,
      code: row.code ?? "",
      teacher: row.teacher ?? "",
      color: normalizeColor(row.color),
      targetHoursPerWeek: Number(row.target_hours_per_week) || 6,
      completedHoursThisWeek: 0,
    }));
  }

  return <StudyVaultManager subjects={subjects} userId={user?.id ?? ""} />;
}

export default function StudyVaultPage() {
  return (
    <React.Suspense fallback={<StudyVaultFallback />}>
      <StudyVaultContent />
    </React.Suspense>
  );
}
