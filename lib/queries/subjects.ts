import { createClient } from "@/lib/supabase/server";
import { getServerRequestTimeZone } from "@/lib/timezone-server";
import { getStartOfWeekInfo } from "@/lib/date-utils";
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

export async function getUserSubjects(): Promise<Subject[]> {
  const [supabase, timeZone] = await Promise.all([
    createClient(),
    getServerRequestTimeZone(),
  ]);
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return [];
  }

  const { data: subjectRows, error: subjectsError } = await supabase
    .from("subjects")
    .select(
      "id, user_id, name, color, code, teacher, target_hours_per_week, created_at",
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: true });

  if (subjectsError || !subjectRows) {
    return [];
  }

  const { weekStartUTCISO } = getStartOfWeekInfo(new Date(), timeZone);
  const { data: sessionRows } = await supabase
    .from("study_sessions")
    .select("subject_id, duration_minutes")
    .eq("user_id", user.id)
    .gte("started_at", weekStartUTCISO);

  const minutesBySubject = new Map<string, number>();
  if (sessionRows) {
    for (const row of sessionRows) {
      if (!row.subject_id) continue;
      const prev = minutesBySubject.get(row.subject_id) ?? 0;
      minutesBySubject.set(row.subject_id, prev + (row.duration_minutes ?? 0));
    }
  }

  return (subjectRows as SubjectRow[]).map((row) => {
    const loggedMinutes = minutesBySubject.get(row.id) ?? 0;
    const completedHours = Math.round((loggedMinutes / 60) * 10) / 10;

    return {
      id: row.id,
      name: row.name,
      code: row.code ?? "",
      teacher: row.teacher ?? "",
      color: normalizeColor(row.color),
      targetHoursPerWeek: Number(row.target_hours_per_week) || 6,
      completedHoursThisWeek: completedHours,
    };
  });
}
