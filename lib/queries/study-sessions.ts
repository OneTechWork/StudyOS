import { createClient } from "@/lib/supabase/server";
import type { StudySessionItem } from "@/lib/constants/focus";

interface StudySessionDbRow {
  id: string;
  user_id: string;
  subject_id: string | null;
  duration_minutes: number;
  started_at: string;
}

export async function getUserStudySessions(
  limit = 40,
): Promise<StudySessionItem[]> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return [];
  }

  const { data: rows, error } = await supabase
    .from("study_sessions")
    .select("id, user_id, subject_id, duration_minutes, started_at")
    .eq("user_id", user.id)
    .order("started_at", { ascending: false })
    .limit(limit);

  if (error || !rows) {
    return [];
  }

  return (rows as StudySessionDbRow[]).map((row) => ({
    id: row.id,
    subjectId: row.subject_id,
    durationMinutes: Number(row.duration_minutes) || 0,
    startedAt: row.started_at,
  }));
}
