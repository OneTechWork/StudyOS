import { createClient } from "@/lib/supabase/server";
import type { SubjectColor } from "@/types";
import type { StudentSettingsData } from "@/lib/constants/settings";

const VALID_COLORS: ReadonlySet<SubjectColor> = new Set([
  "violet",
  "blue",
  "emerald",
  "amber",
  "rose",
  "cyan",
]);

function normalizeColor(raw: unknown): SubjectColor {
  return typeof raw === "string" && VALID_COLORS.has(raw as SubjectColor)
    ? (raw as SubjectColor)
    : "violet";
}

function readNumber(raw: unknown, fallback: number): number {
  const parsed = Number(raw);
  return typeof raw !== "undefined" && raw !== null && !Number.isNaN(parsed)
    ? parsed
    : fallback;
}

export async function getStudentProfile(): Promise<StudentSettingsData | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  const row = (profileRow ?? {}) as Record<string, unknown>;

  const fallbackName =
    typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : "Student";

  const fallbackClass =
    typeof user.user_metadata?.class_name === "string"
      ? user.user_metadata.class_name
      : "";

  const fallbackColor = normalizeColor(user.user_metadata?.avatar_color);

  return {
    id: user.id,
    email: user.email ?? "",
    fullName:
      typeof row.full_name === "string" && row.full_name.trim().length > 0
        ? row.full_name
        : fallbackName,
    className:
      typeof row.class_name === "string" ? row.class_name : fallbackClass,
    schoolName: typeof row.school_name === "string" ? row.school_name : "",
    streamOrBoard:
      typeof row.stream_or_board === "string" ? row.stream_or_board : "",
    academicYear:
      typeof row.academic_year === "string" &&
      row.academic_year.trim().length > 0
        ? row.academic_year
        : "2026–27",
    bio: typeof row.bio === "string" ? row.bio : "",
    avatarColor: row.avatar_color
      ? normalizeColor(row.avatar_color)
      : fallbackColor,
    dailyGoalHours: readNumber(row.daily_goal_hours, 5),
    defaultFocusMinutes: readNumber(row.default_focus_minutes, 25),
    defaultBreakMinutes: readNumber(row.default_break_minutes, 5),
    strictLockdownDefault:
      typeof row.strict_lockdown_default === "boolean"
        ? row.strict_lockdown_default
        : true,
    alarmSoundEnabled:
      typeof row.alarm_sound_enabled === "boolean"
        ? row.alarm_sound_enabled
        : true,
    examAlertDays: readNumber(row.exam_alert_days, 7),
    defaultPeriodMinutes: readNumber(row.default_period_minutes, 60),
    createdAt:
      typeof row.created_at === "string"
        ? row.created_at
        : (user.created_at ?? new Date().toISOString()),
  };
}
