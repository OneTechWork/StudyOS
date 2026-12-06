"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { DAYS_OF_WEEK } from "@/lib/queries/timetable";

export interface TimetableMutationInput {
  subjectId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  topic: string;
  room: string;
}

export interface ActionResult {
  success: boolean;
  error?: string;
}

const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

function timeToMinutes(hhmm: string): number {
  const [hours, minutes] = hhmm.split(":").map(Number);
  return hours * 60 + minutes;
}

function validateTimetableInput(input: TimetableMutationInput): {
  valid: boolean;
  error?: string;
  sanitized?: {
    subject_id: string;
    day_of_week: number;
    start_time: string;
    end_time: string;
    topic: string | null;
    room: string | null;
  };
} {
  const subjectId = input.subjectId.trim();
  if (!subjectId) {
    return { valid: false, error: "Please select a subject for this class." };
  }

  const dayOfWeek = Number(input.dayOfWeek);
  if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
    return { valid: false, error: "Please select a valid day of the week." };
  }

  const startTime = input.startTime.trim().slice(0, 5);
  const endTime = input.endTime.trim().slice(0, 5);

  if (!TIME_24H_REGEX.test(startTime) || !TIME_24H_REGEX.test(endTime)) {
    return {
      valid: false,
      error: "Please enter valid start and end times.",
    };
  }

  if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
    return {
      valid: false,
      error: "End time must be later than start time.",
    };
  }

  const topic = input.topic.trim();
  if (topic.length > 120) {
    return {
      valid: false,
      error: "Topic notes cannot exceed 120 characters.",
    };
  }

  const room = input.room.trim();
  if (room.length > 40) {
    return {
      valid: false,
      error: "Room / location cannot exceed 40 characters.",
    };
  }

  return {
    valid: true,
    sanitized: {
      subject_id: subjectId,
      day_of_week: dayOfWeek,
      start_time: startTime,
      end_time: endTime,
      topic: topic.length > 0 ? topic : null,
      room: room.length > 0 ? room : null,
    },
  };
}

async function findTimeOverlapError(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  dayOfWeek: number,
  startTime: string,
  endTime: string,
  excludePeriodId?: string,
): Promise<string | null> {
  let query = supabase
    .from("timetable")
    .select("id, start_time, end_time, subjects(name)")
    .eq("user_id", userId)
    .eq("day_of_week", dayOfWeek);

  if (excludePeriodId) {
    query = query.neq("id", excludePeriodId);
  }

  const { data: existingSlots } = await query;
  if (!existingSlots || existingSlots.length === 0) {
    return null;
  }

  const newStart = timeToMinutes(startTime);
  const newEnd = timeToMinutes(endTime);

  for (const slot of existingSlots) {
    const existingStartStr = String(slot.start_time).slice(0, 5);
    const existingEndStr = String(slot.end_time).slice(0, 5);
    const existingStart = timeToMinutes(existingStartStr);
    const existingEnd = timeToMinutes(existingEndStr);

    if (existingStart < newEnd && existingEnd > newStart) {
      const subjectField = slot.subjects as
        | { name?: string }
        | Array<{ name?: string }>
        | null;
      const subjectName = Array.isArray(subjectField)
        ? subjectField[0]?.name
        : subjectField?.name;
      const dayLabel =
        DAYS_OF_WEEK.find((d) => d.value === dayOfWeek)?.label ?? "that day";

      return `Time conflict on ${dayLabel}: overlaps with ${subjectName || "another class"} (${existingStartStr} – ${existingEndStr}).`;
    }
  }

  return null;
}

export async function createTimetablePeriodAction(
  input: TimetableMutationInput,
): Promise<ActionResult> {
  const validation = validateTimetableInput(input);
  if (!validation.valid || !validation.sanitized) {
    return { success: false, error: validation.error };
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

  // Verify the selected subject belongs to the current user
  const { data: ownedSubject } = await supabase
    .from("subjects")
    .select("id")
    .eq("id", validation.sanitized.subject_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!ownedSubject) {
    return {
      success: false,
      error: "Selected subject was not found in your account.",
    };
  }

  const overlapError = await findTimeOverlapError(
    supabase,
    user.id,
    validation.sanitized.day_of_week,
    validation.sanitized.start_time,
    validation.sanitized.end_time,
  );

  if (overlapError) {
    return { success: false, error: overlapError };
  }

  const { error } = await supabase.from("timetable").insert({
    user_id: user.id,
    ...validation.sanitized,
  });

  if (error) {
    return {
      success: false,
      error: "Unable to add class period. Please try again.",
    };
  }

  revalidatePath("/timetable");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateTimetablePeriodAction(
  periodId: string,
  input: TimetableMutationInput,
): Promise<ActionResult> {
  if (!periodId) {
    return { success: false, error: "Invalid class period identifier." };
  }

  const validation = validateTimetableInput(input);
  if (!validation.valid || !validation.sanitized) {
    return { success: false, error: validation.error };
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

  const { data: ownedSubject } = await supabase
    .from("subjects")
    .select("id")
    .eq("id", validation.sanitized.subject_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!ownedSubject) {
    return {
      success: false,
      error: "Selected subject was not found in your account.",
    };
  }

  const overlapError = await findTimeOverlapError(
    supabase,
    user.id,
    validation.sanitized.day_of_week,
    validation.sanitized.start_time,
    validation.sanitized.end_time,
    periodId,
  );

  if (overlapError) {
    return { success: false, error: overlapError };
  }

  const { error } = await supabase
    .from("timetable")
    .update(validation.sanitized)
    .eq("id", periodId)
    .eq("user_id", user.id);

  if (error) {
    return {
      success: false,
      error: "Unable to update class period. Please try again.",
    };
  }

  revalidatePath("/timetable");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function deleteTimetablePeriodAction(
  periodId: string,
): Promise<ActionResult> {
  if (!periodId) {
    return { success: false, error: "Invalid class period identifier." };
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
    .from("timetable")
    .delete()
    .eq("id", periodId)
    .eq("user_id", user.id);

  if (error) {
    return {
      success: false,
      error: "Unable to delete class period. Please try again.",
    };
  }

  revalidatePath("/timetable");
  revalidatePath("/dashboard");
  return { success: true };
}
