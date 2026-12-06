import type { SubjectColor } from "@/types";

export interface StudentSettingsData {
  id: string;
  email: string;
  fullName: string;
  className: string;
  schoolName: string;
  streamOrBoard: string;
  academicYear: string;
  bio: string;
  avatarColor: SubjectColor;
  dailyGoalHours: number;
  defaultFocusMinutes: number;
  defaultBreakMinutes: number;
  strictLockdownDefault: boolean;
  alarmSoundEnabled: boolean;
  examAlertDays: number;
  defaultPeriodMinutes: number;
  createdAt: string;
}

export const AVATAR_ACCENT_OPTIONS: ReadonlyArray<{
  value: SubjectColor;
  label: string;
}> = [
  { value: "violet", label: "Violet" },
  { value: "blue", label: "Blue" },
  { value: "emerald", label: "Emerald" },
  { value: "amber", label: "Amber" },
  { value: "rose", label: "Rose" },
  { value: "cyan", label: "Cyan" },
];

export const FOCUS_DURATION_OPTIONS: ReadonlyArray<number> = [
  15, 25, 45, 50, 60,
];

export const BREAK_DURATION_OPTIONS: ReadonlyArray<number> = [5, 10, 15];

export const EXAM_ALERT_DAY_OPTIONS: ReadonlyArray<{
  value: number;
  label: string;
}> = [
  { value: 3, label: "3 Days Before" },
  { value: 7, label: "7 Days Before" },
  { value: 14, label: "14 Days Before" },
];

export const PERIOD_DURATION_OPTIONS: ReadonlyArray<{
  value: number;
  label: string;
}> = [
  { value: 45, label: "45 min" },
  { value: 60, label: "60 min" },
  { value: 90, label: "90 min" },
];
