"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { dispatchLockScreenNotification } from "@/lib/push/send-push";

export interface LogStudySessionInput {
  subjectId: string | null;
  durationMinutes: number;
  startedAt?: string;
  source?: "timer" | "manual";
  notify?: boolean;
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

  let subjectName: string | null = null;
  if (subjectId) {
    const { data: ownedSubject } = await supabase
      .from("subjects")
      .select("id, name")
      .eq("id", subjectId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!ownedSubject) {
      return {
        success: false,
        error: "Selected subject was not found in your account.",
      };
    }
    subjectName = ownedSubject.name;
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

  if (input.notify !== false) {
    const isManual = input.source === "manual";
    const subjectLabel = subjectName ? ` for ${subjectName}` : "";

    try {
      await dispatchLockScreenNotification({
        client: supabase,
        userId: user.id,
        title: isManual
          ? `Study Session Logged (${duration}m)`
          : `Focus Session Complete (${duration}m)`,
        body: isManual
          ? `Added ${duration} minutes${subjectLabel} to your study analytics.`
          : `Great job! ${duration} minutes${subjectLabel} logged to your study analytics.`,
        category: "focus",
        url: "/analytics",
      });
    } catch {
      // Non-fatal: session persistence succeeded
    }
  }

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
