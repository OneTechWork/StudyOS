"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getServerRequestTimeZone } from "@/lib/timezone-server";
import { getDateKeyInTimeZone } from "@/lib/date-utils";
import { getMondayIndexFromDateKey } from "@/lib/constants/tasks";
import type { TaskPriority, TaskStatus } from "@/types";

export interface TaskMutationInput {
  title: string;
  subjectId: string | null;
  description: string;
  dueDate: string | null;
  priority: TaskPriority;
  status?: TaskStatus;
  repeatDays?: number[] | null;
  clientDate?: string;
}

export interface ActionResult {
  success: boolean;
  error?: string;
}

const ALLOWED_PRIORITIES: ReadonlySet<TaskPriority> = new Set([
  "low",
  "medium",
  "high",
]);

const ALLOWED_STATUSES: ReadonlySet<TaskStatus> = new Set([
  "pending",
  "completed",
]);

const DATE_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;

async function getServerTodayDateKey(): Promise<string> {
  const tz = await getServerRequestTimeZone();
  return getDateKeyInTimeZone(new Date(), tz);
}

function sanitizeRepeatDays(raw?: number[] | null): number[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const uniqueValid = Array.from(
    new Set(
      raw.filter(
        (day): day is number =>
          typeof day === "number" &&
          Number.isInteger(day) &&
          day >= 0 &&
          day <= 6,
      ),
    ),
  ).sort((a, b) => a - b);

  return uniqueValid.length > 0 ? uniqueValid : null;
}

function validateTaskInput(
  input: TaskMutationInput,
  fallbackTodayKey: string,
): {
  valid: boolean;
  error?: string;
  sanitized?: {
    title: string;
    subject_id: string | null;
    description: string | null;
    due_date: string | null;
    priority: TaskPriority;
    status: TaskStatus;
    repeat_days: number[] | null;
    last_completed_date?: string | null;
  };
} {
  const title = input.title.trim();
  if (title.length < 2 || title.length > 140) {
    return {
      valid: false,
      error: "Task title must be between 2 and 140 characters.",
    };
  }

  const subjectId =
    input.subjectId && input.subjectId.trim().length > 0
      ? input.subjectId.trim()
      : null;

  const description = input.description.trim();
  if (description.length > 1000) {
    return {
      valid: false,
      error: "Description cannot exceed 1000 characters.",
    };
  }

  const repeatDays = sanitizeRepeatDays(input.repeatDays);
  const isRecurring = repeatDays !== null && repeatDays.length > 0;

  const rawDueDate = input.dueDate ? input.dueDate.trim() : "";
  if (
    !isRecurring &&
    rawDueDate.length > 0 &&
    !DATE_ISO_REGEX.test(rawDueDate)
  ) {
    return {
      valid: false,
      error: "Please choose a valid due date.",
    };
  }

  const priority: TaskPriority = ALLOWED_PRIORITIES.has(input.priority)
    ? input.priority
    : "medium";

  const requestedStatus: TaskStatus =
    input.status && ALLOWED_STATUSES.has(input.status)
      ? input.status
      : "pending";

  const effectiveToday =
    input.clientDate && DATE_ISO_REGEX.test(input.clientDate)
      ? input.clientDate
      : fallbackTodayKey;

  // Keep DB status="pending" for recurring tasks so "Clear Completed" never wipes them.
  // Also ensure converting a completed one-time task into a recurring task only marks
  // today's date completed if today's weekday is actually included in repeatDays.
  const dbStatus: TaskStatus = isRecurring ? "pending" : requestedStatus;
  const effectiveTodayMondayIdx = getMondayIndexFromDateKey(effectiveToday);
  const isScheduledOnEffectiveToday = isRecurring
    ? repeatDays.includes(effectiveTodayMondayIdx)
    : false;
  const lastCompletedDate: string | null = isRecurring
    ? requestedStatus === "completed" && isScheduledOnEffectiveToday
      ? effectiveToday
      : null
    : null;

  return {
    valid: true,
    sanitized: {
      title,
      subject_id: subjectId,
      description: description.length > 0 ? description : null,
      due_date: isRecurring ? null : rawDueDate.length > 0 ? rawDueDate : null,
      priority,
      status: dbStatus,
      repeat_days: repeatDays,
      last_completed_date: lastCompletedDate,
    },
  };
}

export async function createTaskAction(
  input: TaskMutationInput,
): Promise<ActionResult> {
  const fallbackTodayKey = await getServerTodayDateKey();
  const validation = validateTaskInput(input, fallbackTodayKey);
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

  if (validation.sanitized.subject_id) {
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
  }

  const { error } = await supabase.from("tasks").insert({
    user_id: user.id,
    ...validation.sanitized,
  });

  if (error) {
    return {
      success: false,
      error: "Unable to create task. Please try again.",
    };
  }

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath("/analytics");
  return { success: true };
}

export async function updateTaskAction(
  taskId: string,
  input: TaskMutationInput,
): Promise<ActionResult> {
  if (!taskId) {
    return { success: false, error: "Invalid task identifier." };
  }

  const fallbackTodayKey = await getServerTodayDateKey();
  const validation = validateTaskInput(input, fallbackTodayKey);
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

  if (validation.sanitized.subject_id) {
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
  }

  const { error } = await supabase
    .from("tasks")
    .update(validation.sanitized)
    .eq("id", taskId)
    .eq("user_id", user.id);

  if (error) {
    return {
      success: false,
      error: "Unable to update task. Please try again.",
    };
  }

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath("/analytics");
  return { success: true };
}

export async function toggleTaskStatusAction(
  taskId: string,
  nextStatus: TaskStatus,
  clientDate?: string,
): Promise<ActionResult> {
  if (!taskId || !ALLOWED_STATUSES.has(nextStatus)) {
    return { success: false, error: "Invalid task status update." };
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

  const { data: existingTask, error: fetchError } = await supabase
    .from("tasks")
    .select("repeat_days")
    .eq("id", taskId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError || !existingTask) {
    return {
      success: false,
      error: "Task not found in your account.",
    };
  }

  const isRecurring =
    Array.isArray(existingTask.repeat_days) &&
    existingTask.repeat_days.length > 0;

  const effectiveToday =
    clientDate && DATE_ISO_REGEX.test(clientDate)
      ? clientDate
      : await getServerTodayDateKey();

  const updatePayload = isRecurring
    ? {
        status: "pending" as TaskStatus,
        last_completed_date: nextStatus === "completed" ? effectiveToday : null,
      }
    : {
        status: nextStatus,
        last_completed_date: null,
      };

  const { error } = await supabase
    .from("tasks")
    .update(updatePayload)
    .eq("id", taskId)
    .eq("user_id", user.id);

  if (error) {
    return {
      success: false,
      error: "Unable to update task status. Please try again.",
    };
  }

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath("/analytics");
  return { success: true };
}

export async function deleteTaskAction(taskId: string): Promise<ActionResult> {
  if (!taskId) {
    return { success: false, error: "Invalid task identifier." };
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
    .from("tasks")
    .delete()
    .eq("id", taskId)
    .eq("user_id", user.id);

  if (error) {
    return {
      success: false,
      error: "Unable to delete task. Please try again.",
    };
  }

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath("/analytics");
  return { success: true };
}
