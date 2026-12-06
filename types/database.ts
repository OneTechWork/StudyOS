import type { SubjectColor, TaskPriority, TaskStatus } from "./index";

export interface ProfileRow {
  id: string;
  full_name: string;
  class_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface SubjectRow {
  id: string;
  user_id: string;
  name: string;
  color: SubjectColor;
  code: string | null;
  teacher: string | null;
  target_hours_per_week: number;
  created_at: string;
}

export interface TimetableRow {
  id: string;
  user_id: string;
  subject_id: string;
  day_of_week: number; // 0 = Monday ... 6 = Sunday
  start_time: string; // HH:MM:SS or HH:MM
  end_time: string; // HH:MM:SS or HH:MM
  topic: string | null;
  room: string | null;
  created_at: string;
}

export interface TaskRow {
  id: string;
  user_id: string;
  subject_id: string | null;
  title: string;
  description: string | null;
  due_date: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  created_at: string;
  updated_at: string;
}

export interface ExamRow {
  id: string;
  user_id: string;
  subject_id: string | null;
  title: string;
  exam_date: string;
  start_time: string | null;
  room: string | null;
  syllabus_notes: string | null;
  created_at: string;
}

export interface StudySessionRow {
  id: string;
  user_id: string;
  subject_id: string | null;
  duration_minutes: number;
  started_at: string;
  completed_at: string | null;
  created_at: string;
}

export interface ExamRow {
  id: string;
  user_id: string;
  subject_id: string | null;
  title: string;
  exam_date: string;
  start_time: string | null;
  room: string | null;
  syllabus_notes: string | null;
  readiness_percent: number;
  created_at: string;
}
