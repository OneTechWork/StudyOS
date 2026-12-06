import { createClient } from "@/lib/supabase/server";
import type { ExamRow } from "@/types/database";
import type { StudyExam } from "@/lib/constants/exams";

function normalizeTimeToHHMM(rawTime: string | null): string | null {
  if (!rawTime) return null;
  return rawTime.slice(0, 5);
}

function clampReadiness(value: number | null | undefined): number {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export async function getUserExams(): Promise<StudyExam[]> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return [];
  }

  const { data: rows, error } = await supabase
    .from("exams")
    .select(
      "id, user_id, subject_id, title, exam_date, start_time, room, syllabus_notes, readiness_percent, created_at",
    )
    .eq("user_id", user.id)
    .order("exam_date", { ascending: true })
    .order("start_time", { ascending: true, nullsFirst: false });

  if (error || !rows) {
    return [];
  }

  return (rows as ExamRow[]).map((row) => ({
    id: row.id,
    subjectId: row.subject_id,
    title: row.title,
    examDate: row.exam_date,
    startTime: normalizeTimeToHHMM(row.start_time),
    room: row.room ?? "",
    syllabusNotes: row.syllabus_notes ?? "",
    readinessPercent: clampReadiness(row.readiness_percent),
    createdAt: row.created_at,
  }));
}
