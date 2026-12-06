import { createClient } from "@/lib/supabase/server";
import type { TaskPriority, TaskStatus } from "@/types";
import type { TaskRow } from "@/types/database";
import type { StudyTask } from "@/lib/constants/tasks";

const VALID_PRIORITIES: ReadonlySet<TaskPriority> = new Set([
  "low",
  "medium",
  "high",
]);

const VALID_STATUSES: ReadonlySet<TaskStatus> = new Set([
  "pending",
  "completed",
]);

function normalizePriority(priority: string): TaskPriority {
  return VALID_PRIORITIES.has(priority as TaskPriority)
    ? (priority as TaskPriority)
    : "medium";
}

function normalizeStatus(status: string): TaskStatus {
  return VALID_STATUSES.has(status as TaskStatus)
    ? (status as TaskStatus)
    : "pending";
}

export async function getUserTasks(): Promise<StudyTask[]> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return [];
  }

  // Order "pending" before "completed" (descending alphabetically), then nearest due_date first
  const { data: rows, error } = await supabase
    .from("tasks")
    .select(
      "id, user_id, subject_id, title, description, due_date, priority, status, created_at, updated_at",
    )
    .eq("user_id", user.id)
    .order("status", { ascending: false })
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });

  if (error || !rows) {
    return [];
  }

  return (rows as TaskRow[]).map((row) => ({
    id: row.id,
    subjectId: row.subject_id,
    title: row.title,
    description: row.description ?? "",
    dueDate: row.due_date,
    priority: normalizePriority(row.priority),
    status: normalizeStatus(row.status),
    createdAt: row.created_at,
  }));
}
