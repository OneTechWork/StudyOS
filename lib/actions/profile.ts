"use server";

import type { User } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { SubjectColor } from "@/types";

export interface ProfileIdentityInput {
  fullName: string;
  className: string;
  schoolName: string;
  streamOrBoard: string;
  academicYear: string;
  bio: string;
  avatarColor: SubjectColor;
}

export interface StudyFocusPreferencesInput {
  dailyGoalHours: number;
  defaultFocusMinutes: number;
  defaultBreakMinutes: number;
  strictLockdownDefault: boolean;
  alarmSoundEnabled: boolean;
}

export interface ScheduleAlertsInput {
  examAlertDays: number;
  defaultPeriodMinutes: number;
}

export interface ActionResult {
  success: boolean;
  error?: string;
  message?: string;
}

export interface ExportBackupResult extends ActionResult {
  backupJson?: string;
  filename?: string;
}

const VALID_COLORS: ReadonlySet<SubjectColor> = new Set([
  "violet",
  "blue",
  "emerald",
  "amber",
  "rose",
  "cyan",
]);

function getFallbackFullName(user: User): string {
  const metaName =
    typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name.trim()
      : "";
  if (metaName.length >= 2) return metaName;
  const emailPrefix = user.email?.split("@")[0]?.trim() ?? "";
  return emailPrefix.length >= 2 ? emailPrefix : "Student";
}

async function saveProfileFieldsSafe(
  supabase: SupabaseClient,
  user: User,
  fields: Record<string, unknown>,
) {
  const payload = {
    ...fields,
    updated_at: new Date().toISOString(),
  };

  const { data: updated, error: updateError } = await supabase
    .from("profiles")
    .update(payload)
    .eq("id", user.id)
    .select("id")
    .maybeSingle();

  if (updateError) {
    return { error: updateError };
  }

  if (updated) {
    return { error: null };
  }

  // Edge case: create missing profile row with required NOT NULL full_name
  const { error: upsertError } = await supabase.from("profiles").upsert({
    id: user.id,
    full_name: getFallbackFullName(user),
    ...payload,
  });

  return { error: upsertError };
}

export async function updateProfileIdentityAction(
  input: ProfileIdentityInput,
): Promise<ActionResult> {
  const fullName = input.fullName.trim();
  if (fullName.length < 2 || fullName.length > 80) {
    return {
      success: false,
      error: "Full name must be between 2 and 80 characters.",
    };
  }

  const className = input.className.trim();
  if (className.length > 40) {
    return {
      success: false,
      error: "Class / grade cannot exceed 40 characters.",
    };
  }

  const schoolName = input.schoolName.trim();
  if (schoolName.length > 100) {
    return {
      success: false,
      error: "School / institution name cannot exceed 100 characters.",
    };
  }

  const streamOrBoard = input.streamOrBoard.trim();
  if (streamOrBoard.length > 80) {
    return {
      success: false,
      error: "Board / stream cannot exceed 80 characters.",
    };
  }

  const academicYear = input.academicYear.trim();
  if (academicYear.length > 25) {
    return {
      success: false,
      error: "Academic year cannot exceed 25 characters.",
    };
  }

  const bio = input.bio.trim();
  if (bio.length > 300) {
    return {
      success: false,
      error: "Study bio cannot exceed 300 characters.",
    };
  }

  const avatarColor: SubjectColor = VALID_COLORS.has(input.avatarColor)
    ? input.avatarColor
    : "violet";

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      success: false,
      error: "Your session has expired. Please sign in again.",
    };
  }

  const { error: dbError } = await supabase.from("profiles").upsert({
    id: user.id,
    full_name: fullName,
    class_name: className.length > 0 ? className : null,
    school_name: schoolName.length > 0 ? schoolName : null,
    stream_or_board: streamOrBoard.length > 0 ? streamOrBoard : null,
    academic_year: academicYear.length > 0 ? academicYear : "2026–27",
    bio: bio.length > 0 ? bio : null,
    avatar_color: avatarColor,
    updated_at: new Date().toISOString(),
  });

  if (dbError) {
    return {
      success: false,
      error: "Unable to save profile details. Please try again.",
    };
  }

  await supabase.auth.updateUser({
    data: {
      full_name: fullName,
      class_name: className.length > 0 ? className : null,
      avatar_color: avatarColor,
    },
  });

  revalidatePath("/settings");
  revalidatePath("/dashboard");
  revalidatePath("/", "layout");

  return {
    success: true,
    message: "Profile & academic identity saved.",
  };
}

export async function updateStudyPreferencesAction(
  input: StudyFocusPreferencesInput,
): Promise<ActionResult> {
  const goal = Math.round(Number(input.dailyGoalHours) * 10) / 10;
  if (Number.isNaN(goal) || goal < 0.5 || goal > 16) {
    return {
      success: false,
      error: "Daily study goal must be between 0.5 and 16 hours.",
    };
  }

  const focusMins = Math.round(Number(input.defaultFocusMinutes));
  if (Number.isNaN(focusMins) || focusMins < 5 || focusMins > 180) {
    return {
      success: false,
      error: "Default focus duration must be between 5 and 180 minutes.",
    };
  }

  const breakMins = Math.round(Number(input.defaultBreakMinutes));
  if (Number.isNaN(breakMins) || breakMins < 1 || breakMins > 60) {
    return {
      success: false,
      error: "Default break duration must be between 1 and 60 minutes.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      success: false,
      error: "Your session has expired. Please sign in again.",
    };
  }

  const { error } = await saveProfileFieldsSafe(supabase, user, {
    daily_goal_hours: goal,
    default_focus_minutes: focusMins,
    default_break_minutes: breakMins,
    strict_lockdown_default: Boolean(input.strictLockdownDefault),
    alarm_sound_enabled: Boolean(input.alarmSoundEnabled),
  });

  if (error) {
    return {
      success: false,
      error: "Unable to save study & focus preferences.",
    };
  }

  revalidatePath("/settings");
  revalidatePath("/focus");
  revalidatePath("/analytics");
  revalidatePath("/dashboard");

  return {
    success: true,
    message: "Study & focus preferences updated.",
  };
}

export async function updateScheduleAlertsAction(
  input: ScheduleAlertsInput,
): Promise<ActionResult> {
  const alertDays = Math.round(Number(input.examAlertDays));
  if (Number.isNaN(alertDays) || alertDays < 1 || alertDays > 30) {
    return {
      success: false,
      error: "Exam alert threshold must be between 1 and 30 days.",
    };
  }

  const periodMins = Math.round(Number(input.defaultPeriodMinutes));
  if (Number.isNaN(periodMins) || periodMins < 15 || periodMins > 240) {
    return {
      success: false,
      error: "Default class duration must be between 15 and 240 minutes.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      success: false,
      error: "Your session has expired. Please sign in again.",
    };
  }

  const { error } = await saveProfileFieldsSafe(supabase, user, {
    exam_alert_days: alertDays,
    default_period_minutes: periodMins,
  });

  if (error) {
    return {
      success: false,
      error: "Unable to save schedule & alert preferences.",
    };
  }

  revalidatePath("/settings");
  revalidatePath("/exams");
  revalidatePath("/timetable");
  revalidatePath("/dashboard");

  return {
    success: true,
    message: "Schedule & exam alert settings saved.",
  };
}

export async function updateStudentEmailAction(
  newEmail: string,
): Promise<ActionResult> {
  const trimmedEmail = newEmail.trim().toLowerCase();
  if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    return {
      success: false,
      error: "Please enter a valid email address.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      success: false,
      error: "Your session has expired. Please sign in again.",
    };
  }

  if (user.email?.toLowerCase() === trimmedEmail) {
    return {
      success: false,
      error: "New email address must be different from your current email.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    email: trimmedEmail,
  });

  if (error) {
    return {
      success: false,
      error: error.message || "Unable to initiate email change.",
    };
  }

  return {
    success: true,
    message: `Confirmation sent to ${trimmedEmail}. Verify your inbox to complete the change.`,
  };
}

export async function updateStudentPasswordAction(
  newPassword: string,
  confirmPassword: string,
): Promise<ActionResult> {
  if (newPassword.length < 8) {
    return {
      success: false,
      error: "New password must be at least 8 characters long.",
    };
  }

  if (newPassword !== confirmPassword) {
    return {
      success: false,
      error: "Passwords do not match.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      success: false,
      error: "Your session has expired. Please sign in again.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    return {
      success: false,
      error: error.message || "Unable to update password.",
    };
  }

  return {
    success: true,
    message: "Account password updated successfully.",
  };
}

export async function exportStudyBackupAction(): Promise<ExportBackupResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      success: false,
      error: "Your session has expired. Please sign in again.",
    };
  }

  const [
    profileRes,
    subjectsRes,
    timetableRes,
    tasksRes,
    examsRes,
    sessionsRes,
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("subjects").select("*").eq("user_id", user.id),
    supabase.from("timetable").select("*").eq("user_id", user.id),
    supabase.from("tasks").select("*").eq("user_id", user.id),
    supabase.from("exams").select("*").eq("user_id", user.id),
    supabase.from("study_sessions").select("*").eq("user_id", user.id),
  ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    app: "StudyOS Smart Study Manager",
    accountEmail: user.email,
    profile: profileRes.data ?? null,
    subjects: subjectsRes.data ?? [],
    timetable: timetableRes.data ?? [],
    tasks: tasksRes.data ?? [],
    exams: examsRes.data ?? [],
    studySessions: sessionsRes.data ?? [],
  };

  const todaySlug = new Date().toISOString().slice(0, 10);

  return {
    success: true,
    filename: `studyos-backup-${todaySlug}.json`,
    backupJson: JSON.stringify(payload, null, 2),
    message: "Full academic workspace backup generated.",
  };
}

export async function clearCompletedTasksAction(): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      success: false,
      error: "Your session has expired. Please sign in again.",
    };
  }

  const { error } = await supabase
    .from("tasks")
    .delete()
    .eq("user_id", user.id)
    .eq("status", "completed");

  if (error) {
    return {
      success: false,
      error: "Unable to clear completed tasks.",
    };
  }

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath("/analytics");

  return {
    success: true,
    message: "All completed tasks have been cleared.",
  };
}

export async function resetFocusLogsAction(): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      success: false,
      error: "Your session has expired. Please sign in again.",
    };
  }

  const { error } = await supabase
    .from("study_sessions")
    .delete()
    .eq("user_id", user.id);

  if (error) {
    return {
      success: false,
      error: "Unable to reset study session history.",
    };
  }

  revalidatePath("/focus");
  revalidatePath("/subjects");
  revalidatePath("/analytics");
  revalidatePath("/dashboard");

  return {
    success: true,
    message: "All study session logs have been reset.",
  };
}

export async function deleteAccountPermanentlyAction(
  confirmationText: string,
): Promise<ActionResult> {
  if (confirmationText.trim() !== "DELETE") {
    return {
      success: false,
      error: 'Please type "DELETE" in capital letters to confirm.',
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      success: false,
      error: "Your session has expired. Please sign in again.",
    };
  }

  try {
    const adminClient = createAdminClient();

    // Delete Auth user first so ON DELETE CASCADE removes child tables atomically.
    // Prevents wiping user data into an orphaned account if auth deletion fails.
    const { error: deleteUserError } = await adminClient.auth.admin.deleteUser(
      user.id,
    );

    if (deleteUserError) {
      return {
        success: false,
        error:
          deleteUserError.message ||
          "Unable to permanently delete account. Please try again.",
      };
    }

    // Safe fallback cleanup for legacy databases missing any CASCADE constraint
    await Promise.allSettled([
      adminClient.from("push_subscriptions").delete().eq("user_id", user.id),
      adminClient.from("user_notifications").delete().eq("user_id", user.id),
      adminClient.from("study_sessions").delete().eq("user_id", user.id),
      adminClient.from("exams").delete().eq("user_id", user.id),
      adminClient.from("tasks").delete().eq("user_id", user.id),
      adminClient.from("timetable").delete().eq("user_id", user.id),
      adminClient.from("subjects").delete().eq("user_id", user.id),
      adminClient.from("profiles").delete().eq("id", user.id),
    ]);

    try {
      await supabase.auth.signOut();
    } catch {
      // Session already invalidated on deleted auth user
    }

    return {
      success: true,
      message: "Your StudyOS account has been permanently deleted.",
    };
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "Server configuration error while deleting account.",
    };
  }
}
