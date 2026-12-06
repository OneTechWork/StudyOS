export type SubjectColor =
  | "violet"
  | "blue"
  | "emerald"
  | "amber"
  | "rose"
  | "cyan";

export type DayOfWeek =
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday"
  | "Sunday";

export type TaskPriority = "low" | "medium" | "high";
export type TaskStatus = "pending" | "completed";

export interface StudentProfile {
  id: string;
  fullName: string;
  grade: string;
  stream: string;
  email: string;
  dailyGoalHours: number;
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  color: SubjectColor;
  teacher?: string;
  targetHoursPerWeek: number;
  completedHoursThisWeek: number;
}

export interface TimetableSlot {
  id: string;
  day: DayOfWeek;
  startTime: string;
  endTime: string;
  subjectId: string;
  topic?: string;
  room?: string;
}

export interface Task {
  id: string;
  title: string;
  subjectId: string;
  dueDate: string; // YYYY-MM-DD
  priority: TaskPriority;
  status: TaskStatus;
  estimatedMinutes?: number;
}

export interface Exam {
  id: string;
  title: string;
  subjectId: string;
  examDate: string; // YYYY-MM-DD
  startTime: string;
  room?: string;
  syllabusNotes?: string;
}

export interface StudySession {
  id: string;
  subjectId: string;
  durationMinutes: number;
  completedAt: string;
  topic: string;
}

export interface DailyStudyMetric {
  day: string;
  hours: number;
  target: number;
  sessions: number;
}
