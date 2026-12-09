"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { DAYS_OF_WEEK } from "@/lib/constants/timetable";

export interface TimetableMutationInput {
  subjectId: string;
  dayOfWeek?: number;
  daysOfWeek?: number[];
  startTime: string;
  endTime: string;
  topic: string;
  room: string;
}

export interface TimetableBatchSyncInput {
  subjectId: string;
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
  topic: string;
  room: string;
  existingPeriodIds: string[];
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

function sanitizeDaysOfWeek(
  daysOfWeek?: number[],
  fallbackDay?: number,
): number[] {
  const rawList =
    Array.isArray(daysOfWeek) && daysOfWeek.length > 0
      ? daysOfWeek
      : typeof fallbackDay === "number"
        ? [fallbackDay]
        : [];

  return Array.from(
    new Set(
      rawList
        .map((d) => Number(d))
        .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6),
    ),
  ).sort((a, b) => a - b);
}

function validateTimetableInput(input: TimetableMutationInput): {
  valid: boolean;
  error?: string;
  sanitized?: {
    subject_id: string;
    days_of_week: number[];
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

  const daysOfWeek = sanitizeDaysOfWeek(input.daysOfWeek, input.dayOfWeek);
  if (daysOfWeek.length === 0) {
    return {
      valid: false,
      error: "Please select at least one day of the week.",
    };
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
      days_of_week: daysOfWeek,
      start_time: startTime,
      end_time: endTime,
      topic: topic.length > 0 ? topic : null,
      room: room.length > 0 ? room : null,
    },
  };
}

async function findTimeOverlapErrorForDays(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  daysOfWeek: number[],
  startTime: string,
  endTime: string,
  excludePeriodIds: string[] = [],
): Promise<string | null> {
  const { data: existingSlots } = await supabase
    .from("timetable")
    .select("id, day_of_week, start_time, end_time, subjects(name)")
    .eq("user_id", userId)
    .in("day_of_week", daysOfWeek);

  if (!existingSlots || existingSlots.length === 0) {
    return null;
  }

  const excludedSet = new Set(excludePeriodIds);
  const newStart = timeToMinutes(startTime);
  const newEnd = timeToMinutes(endTime);

  // Check in chronological day order (Mon -> Sun)
  const sortedSlots = [...existingSlots].sort(
    (a, b) => Number(a.day_of_week) - Number(b.day_of_week),
  );

  for (const slot of sortedSlots) {
    if (excludedSet.has(slot.id)) continue;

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
        DAYS_OF_WEEK.find((d) => d.value === Number(slot.day_of_week))?.label ??
        "that day";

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

  const overlapError = await findTimeOverlapErrorForDays(
    supabase,
    user.id,
    validation.sanitized.days_of_week,
    validation.sanitized.start_time,
    validation.sanitized.end_time,
  );

  if (overlapError) {
    return { success: false, error: overlapError };
  }

  const batchId =
    validation.sanitized.days_of_week.length > 1 ? randomUUID() : null;

  const rowsToInsert = validation.sanitized.days_of_week.map((dayOfWeek) => ({
    user_id: user.id,
    subject_id: validation.sanitized!.subject_id,
    day_of_week: dayOfWeek,
    start_time: validation.sanitized!.start_time,
    end_time: validation.sanitized!.end_time,
    topic: validation.sanitized!.topic,
    room: validation.sanitized!.room,
    batch_id: batchId,
  }));

  const { error } = await supabase.from("timetable").insert(rowsToInsert);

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

  // Never silently drop extra days: if multiple days are supplied, perform full batch sync
  if (validation.sanitized.days_of_week.length > 1) {
    return syncTimetableBatchAction({
      subjectId: input.subjectId,
      daysOfWeek: validation.sanitized.days_of_week,
      startTime: input.startTime,
      endTime: input.endTime,
      topic: input.topic,
      room: input.room,
      existingPeriodIds: [periodId],
    });
  }

  const targetDay = validation.sanitized.days_of_week[0];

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

  const overlapError = await findTimeOverlapErrorForDays(
    supabase,
    user.id,
    [targetDay],
    validation.sanitized.start_time,
    validation.sanitized.end_time,
    [periodId],
  );

  if (overlapError) {
    return { success: false, error: overlapError };
  }

  const { error } = await supabase
    .from("timetable")
    .update({
      subject_id: validation.sanitized.subject_id,
      day_of_week: targetDay,
      start_time: validation.sanitized.start_time,
      end_time: validation.sanitized.end_time,
      topic: validation.sanitized.topic,
      room: validation.sanitized.room,
      // Single-day update cleanly detaches this period from any multi-day batch group
      batch_id: null,
    })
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

export async function syncTimetableBatchAction(
  input: TimetableBatchSyncInput,
): Promise<ActionResult> {
  const validation = validateTimetableInput({
    subjectId: input.subjectId,
    daysOfWeek: input.daysOfWeek,
    startTime: input.startTime,
    endTime: input.endTime,
    topic: input.topic,
    room: input.room,
  });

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

  const existingIds = Array.from(
    new Set(input.existingPeriodIds.filter(Boolean)),
  );
  const overlapError = await findTimeOverlapErrorForDays(
    supabase,
    user.id,
    validation.sanitized.days_of_week,
    validation.sanitized.start_time,
    validation.sanitized.end_time,
    existingIds,
  );

  if (overlapError) {
    return { success: false, error: overlapError };
  }

  // Fetch full existing sibling snapshots belonging to this user for atomic rollback safety
  const { data: existingRows, error: fetchRowsError } =
    existingIds.length > 0
      ? await supabase
          .from("timetable")
          .select(
            "id, subject_id, day_of_week, start_time, end_time, topic, room, batch_id",
          )
          .eq("user_id", user.id)
          .in("id", existingIds)
      : { data: [], error: null };

  if (fetchRowsError) {
    return {
      success: false,
      error: "Unable to load existing batch schedule. Please try again.",
    };
  }

  interface ExistingTimetableSnapshot {
    id: string;
    subject_id: string;
    day_of_week: number;
    start_time: string;
    end_time: string;
    topic: string | null;
    room: string | null;
    batch_id: string | null;
  }

  const snapshots = (existingRows ?? []) as ExistingTimetableSnapshot[];
  const targetDaySet = new Set(validation.sanitized.days_of_week);
  const existingByDay = new Map<number, ExistingTimetableSnapshot>();
  const rowsToDelete: ExistingTimetableSnapshot[] = [];

  for (const row of snapshots) {
    const day = Number(row.day_of_week);
    if (targetDaySet.has(day) && !existingByDay.has(day)) {
      existingByDay.set(day, row);
    } else {
      rowsToDelete.push(row);
    }
  }

  const existingBatchId =
    snapshots.find((r) => typeof r.batch_id === "string" && r.batch_id.length > 0)
      ?.batch_id ?? null;
  const targetBatchId =
    validation.sanitized.days_of_week.length > 1
      ? (existingBatchId ?? randomUUID())
      : null;

  const keptSnapshots = Array.from(existingByDay.values());
  const idsToUpdate = keptSnapshots.map((r) => r.id);
  const daysToInsert = validation.sanitized.days_of_week.filter(
    (day) => !existingByDay.has(day),
  );

  // Helper to restore kept rows on downstream partial failure
  const rollbackKeptRows = async () => {
    await Promise.allSettled(
      keptSnapshots.map((prev) =>
        supabase
          .from("timetable")
          .update({
            subject_id: prev.subject_id,
            day_of_week: prev.day_of_week,
            start_time: prev.start_time,
            end_time: prev.end_time,
            topic: prev.topic,
            room: prev.room,
            batch_id: prev.batch_id,
          })
          .eq("id", prev.id)
          .eq("user_id", user.id),
      ),
    );
  };

  // 1. Update kept days first (reversible via rollbackKeptRows)
  if (idsToUpdate.length > 0) {
    const { error: updateError } = await supabase
      .from("timetable")
      .update({
        subject_id: validation.sanitized.subject_id,
        start_time: validation.sanitized.start_time,
        end_time: validation.sanitized.end_time,
        topic: validation.sanitized.topic,
        room: validation.sanitized.room,
        batch_id: targetBatchId,
      })
      .eq("user_id", user.id)
      .in("id", idsToUpdate);

    if (updateError) {
      return {
        success: false,
        error: "Unable to update class schedule. Please try again.",
      };
    }
  }

  // 2. Insert newly added days next (before any deletions)
  let insertedIds: string[] = [];
  if (daysToInsert.length > 0) {
    const { data: insertedRows, error: insertError } = await supabase
      .from("timetable")
      .insert(
        daysToInsert.map((dayOfWeek) => ({
          user_id: user.id,
          subject_id: validation.sanitized!.subject_id,
          day_of_week: dayOfWeek,
          start_time: validation.sanitized!.start_time,
          end_time: validation.sanitized!.end_time,
          topic: validation.sanitized!.topic,
          room: validation.sanitized!.room,
          batch_id: targetBatchId,
        })),
      )
      .select("id");

    if (insertError) {
      await rollbackKeptRows();
      return {
        success: false,
        error: "Unable to add new days to this batch. All changes were rolled back.",
      };
    }

    insertedIds = (insertedRows ?? []).map((r) => r.id);
  }

  // 3. Delete unchecked days LAST so earlier failures never orphan-delete existing classes
  if (rowsToDelete.length > 0) {
    const idsToDelete = rowsToDelete.map((r) => r.id);
    const { error: deleteError } = await supabase
      .from("timetable")
      .delete()
      .eq("user_id", user.id)
      .in("id", idsToDelete);

    if (deleteError) {
      if (insertedIds.length > 0) {
        await supabase
          .from("timetable")
          .delete()
          .eq("user_id", user.id)
          .in("id", insertedIds);
      }
      await rollbackKeptRows();
      return {
        success: false,
        error: "Unable to remove unchecked batch days. All changes were rolled back.",
      };
    }
  }

  revalidatePath("/timetable");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function deleteTimetablePeriodAction(
  periodId: string,
): Promise<ActionResult> {
  return deleteTimetablePeriodsAction([periodId]);
}

export async function deleteTimetablePeriodsAction(
  periodIds: string[],
): Promise<ActionResult> {
  const cleanIds = Array.from(new Set(periodIds.filter(Boolean)));
  if (cleanIds.length === 0) {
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
    .in("id", cleanIds)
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
