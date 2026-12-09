import { createClient } from "@/lib/supabase/server";
import type { TimetableRow } from "@/types/database";
import type { TimetablePeriod } from "@/lib/constants/timetable";

export { DAYS_OF_WEEK, type TimetablePeriod } from "@/lib/constants/timetable";

function normalizeTimeToHHMM(rawTime: string): string {
  return rawTime.slice(0, 5);
}

export async function getUserTimetable(): Promise<TimetablePeriod[]> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return [];
  }

  const { data: rows, error } = await supabase
    .from("timetable")
    .select(
      "id, user_id, subject_id, day_of_week, start_time, end_time, topic, room, batch_id, created_at",
    )
    .eq("user_id", user.id)
    .order("day_of_week", { ascending: true })
    .order("start_time", { ascending: true });

  if (error || !rows) {
    return [];
  }

  return (rows as TimetableRow[]).map((row) => ({
    id: row.id,
    subjectId: row.subject_id,
    dayOfWeek: row.day_of_week,
    startTime: normalizeTimeToHHMM(row.start_time),
    endTime: normalizeTimeToHHMM(row.end_time),
    topic: row.topic ?? "",
    room: row.room ?? "",
    batchId: row.batch_id ?? null,
  }));
}
