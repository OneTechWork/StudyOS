import { createClient } from "@/lib/supabase/server";
import { getServerRequestTimeZone } from "@/lib/timezone-server";
import {
  getDateKeyInTimeZone,
  getStartOfDayUTCISO,
  getStartOfWeekInfo,
} from "@/lib/date-utils";
import type {
  FocusSummaryStats,
  StudySessionItem,
} from "@/lib/constants/focus";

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

export async function getFocusPageData(limit = 40): Promise<{
  sessions: StudySessionItem[];
  stats: FocusSummaryStats;
}> {
  const emptyStats: FocusSummaryStats = {
    focusedTodayMinutes: 0,
    focusedWeekMinutes: 0,
    totalSessionsCount: 0,
  };

  const [supabase, timeZone] = await Promise.all([
    createClient(),
    getServerRequestTimeZone(),
  ]);

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { sessions: [], stats: emptyStats };
  }

  const now = new Date();
  const todayKey = getDateKeyInTimeZone(now, timeZone);
  const todayStartUTCISO = getStartOfDayUTCISO(todayKey, timeZone);
  const todayStartMs = new Date(todayStartUTCISO).getTime();
  const { weekStartUTCISO } = getStartOfWeekInfo(now, timeZone);

  const [recentRes, weekRes, countRes] = await Promise.all([
    supabase
      .from("study_sessions")
      .select("id, user_id, subject_id, duration_minutes, started_at")
      .eq("user_id", user.id)
      .order("started_at", { ascending: false })
      .limit(limit),
    supabase
      .from("study_sessions")
      .select("duration_minutes, started_at")
      .eq("user_id", user.id)
      .gte("started_at", weekStartUTCISO),
    supabase
      .from("study_sessions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
  ]);

  const sessions: StudySessionItem[] = (
    (recentRes.data ?? []) as StudySessionDbRow[]
  ).map((row) => ({
    id: row.id,
    subjectId: row.subject_id,
    durationMinutes: Number(row.duration_minutes) || 0,
    startedAt: row.started_at,
  }));

  let focusedTodayMinutes = 0;
  let focusedWeekMinutes = 0;
  for (const row of weekRes.data ?? []) {
    const mins = Number(row.duration_minutes) || 0;
    focusedWeekMinutes += mins;
    const ms = new Date(row.started_at).getTime();
    if (!Number.isNaN(ms) && ms >= todayStartMs) {
      focusedTodayMinutes += mins;
    }
  }

  return {
    sessions,
    stats: {
      focusedTodayMinutes,
      focusedWeekMinutes,
      totalSessionsCount: countRes.count ?? sessions.length,
    },
  };
}
