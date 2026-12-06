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

export default async function StudyVaultPage() {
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
