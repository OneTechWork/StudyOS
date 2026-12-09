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
