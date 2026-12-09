import type { TaskPriority, TaskStatus } from "@/types";

export interface StudyTask {
  id: string;
  subjectId: string | null;
  title: string;
  description: string;
  dueDate: string | null; // YYYY-MM-DD
  priority: TaskPriority;
  status: TaskStatus;
  repeatDays: number[] | null; // 0 = Mon ... 6 = Sun
  lastCompletedDate: string | null; // YYYY-MM-DD
  createdAt: string;
}

export const TASK_PRIORITIES: ReadonlyArray<{
  value: TaskPriority;
  label: string;
}> = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

export const TASK_STATUSES: ReadonlyArray<{
  value: TaskStatus;
  label: string;
}> = [
  { value: "pending", label: "Pending" },
  { value: "completed", label: "Completed" },
];

/**
 * Returns StudyOS weekday index (0 = Monday ... 6 = Sunday) for a YYYY-MM-DD key
 * without local server/client timezone shift.
 */
export function getMondayIndexFromDateKey(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return 0;
  const noonUtc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return (noonUtc.getUTCDay() + 6) % 7;
}

export function isRecurringTaskRow(repeatDays?: number[] | null): boolean {
  return Array.isArray(repeatDays) && repeatDays.length > 0;
}

export function isTaskScheduledOnDay(
  repeatDays: number[] | null | undefined,
  mondayIndex: number,
): boolean {
  if (!isRecurringTaskRow(repeatDays)) return true;
  return repeatDays!.includes(mondayIndex);
}

export function isTaskCompletedOnDate(
  task: {
    status: TaskStatus;
    repeatDays?: number[] | null;
    lastCompletedDate?: string | null;
  },
  todayKey: string,
): boolean {
  if (isRecurringTaskRow(task.repeatDays)) {
    return task.lastCompletedDate === todayKey;
  }
  return task.status === "completed";
}
