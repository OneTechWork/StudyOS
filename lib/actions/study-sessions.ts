"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getServerRequestTimeZone } from "@/lib/timezone-server";
import {
  addDaysToDateKey,
  getDateKeyInTimeZone,
  getStartOfDayUTCISO,
  isValidTimeZone,
  resolveSafeTimeZone,
} from "@/lib/date-utils";
import { dispatchLockScreenNotification } from "@/lib/push/send-push";

export interface LogStudySessionInput {
  subjectId: string | null;
  durationMinutes: number;
  startedAt?: string;
  source?: "timer" | "manual";
  notify?: boolean;
  timeZone?: string | null;
}

export interface ActionResult {
  success: boolean;
  error?: string;
}

interface SessionDayChunk {
  started_at: string;
  duration_minutes: number;
}

function splitSessionAcrossMidnights(
  startMs: number,
  totalDurationMinutes: number,
  timeZone: string,
): SessionDayChunk[] {
  const chunks: SessionDayChunk[] = [];
  let cursorMs = startMs;
  let remainingMins = totalDurationMinutes;

  while (remainingMins > 0 && chunks.length < 7) {
    const cursorDayKey = getDateKeyInTimeZone(new Date(cursorMs), timeZone);
    const nextDayKey = addDaysToDateKey(cursorDayKey, 1);
    const nextMidnightISO = getStartOfDayUTCISO(nextDayKey, timeZone);
    const nextMidnightMs = new Date(nextMidnightISO).getTime();

    if (Number.isNaN(nextMidnightMs) || nextMidnightMs <= cursorMs) {
      chunks.push({
        started_at: new Date(cursorMs).toISOString(),
        duration_minutes: remainingMins,
      });
      break;
    }

    const minsUntilMidnight = Math.max(
      0,
      Math.round((nextMidnightMs - cursorMs) / 60_000),
    );

    if (remainingMins <= minsUntilMidnight) {
      chunks.push({
        started_at: new Date(cursorMs).toISOString(),
        duration_minutes: remainingMins,
      });
      remainingMins = 0;
      break;
    }

    if (minsUntilMidnight >= 1) {
      chunks.push({
        started_at: new Date(cursorMs).toISOString(),
        duration_minutes: minsUntilMidnight,
      });
      remainingMins -= minsUntilMidnight;
    }

    cursorMs = nextMidnightMs;
  }

  if (remainingMins > 0) {
    chunks.push({
      started_at: new Date(cursorMs).toISOString(),
      duration_minutes: remainingMins,
    });
  }

  return chunks;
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

  const cookieTz = await getServerRequestTimeZone().catch(() => "UTC");
  const safeTimeZone = resolveSafeTimeZone(
    isValidTimeZone(input.timeZone) ? input.timeZone : cookieTz,
  );

  let startMs = Date.now();
  if (input.startedAt) {
    const parsed = new Date(input.startedAt);
    if (!Number.isNaN(parsed.getTime())) {
      startMs = parsed.getTime();
    }
  } else if (input.source === "manual") {
    // Offline manual study happened ending now, so cross-midnight logs split across days accurately
    startMs = Date.now() - duration * 60_000;
  }

  const sessionChunks = splitSessionAcrossMidnights(
    startMs,
    duration,
    safeTimeZone,
  );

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

  const { error } = await supabase.from("study_sessions").insert(
    sessionChunks.map((chunk) => ({
      user_id: user.id,
      subject_id: subjectId,
      duration_minutes: chunk.duration_minutes,
      started_at: chunk.started_at,
    })),
  );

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
