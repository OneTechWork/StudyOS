"use server";

import { dispatchLockScreenNotification } from "@/lib/push/send-push";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export interface LogStudySessionInput {
  subjectId: string | null;
  durationMinutes: number;
  startedAt?: string;
}

export interface ActionResult {
  success: boolean;
  error?: string;
}

export async function logStudySessionAction(
  input: LogStudySessionInput,
): Promise<ActionResult> {
  const duration = Math.round(Number(input.durationMinutes));
  if (Number.isNaN(duration) || duration < 1 || duration > 600) {
    return {
      success: false,
      error: "Session duration must be between 1 and 600 minutes.",
    };
  }

  const subjectId =
    input.subjectId && input.subjectId.trim().length > 0
      ? input.subjectId.trim()
      : null;

  let startedAtISO = new Date().toISOString();
  if (input.startedAt) {
    const parsed = new Date(input.startedAt);
    if (!Number.isNaN(parsed.getTime())) {
      startedAtISO = parsed.toISOString();
    }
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

  if (subjectId) {
    const { data: ownedSubject } = await supabase
      .from("subjects")
      .select("id")
      .eq("id", subjectId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!ownedSubject) {
      return {
        success: false,
        error: "Selected subject was not found in your account.",
      };
    }
  }

  const { error } = await supabase.from("study_sessions").insert({
    user_id: user.id,
    subject_id: subjectId,
    duration_minutes: duration,
    started_at: startedAtISO,
  });

  if (error) {
    return {
      success: false,
      error: "Unable to save study session. Please try again.",
    };
  }

  await dispatchLockScreenNotification({
    userId: user.id,
    title: `Focus Session Complete (${duration}m)`,
    body: `Great job! ${duration} minutes logged to your study analytics.`,
    category: "focus",
    url: "/analytics",
  });

  revalidatePath("/focus");
  revalidatePath("/subjects");
  revalidatePath("/analytics");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function deleteStudySessionAction(
  sessionId: string,
): Promise<ActionResult> {
  if (!sessionId) {
    return { success: false, error: "Invalid session identifier." };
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

  const { error } = await supabase
    .from("study_sessions")
    .delete()
    .eq("id", sessionId)
    .eq("user_id", user.id);

  if (error) {
    return {
      success: false,
      error: "Unable to delete study session. Please try again.",
    };
  }

  revalidatePath("/focus");
  revalidatePath("/subjects");
  revalidatePath("/analytics");
  revalidatePath("/dashboard");
  return { success: true };
}
