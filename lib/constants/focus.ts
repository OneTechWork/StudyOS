export interface StudySessionItem {
  id: string;
  subjectId: string | null;
  durationMinutes: number;
  startedAt: string; // ISO timestamp
}

export interface FocusSummaryStats {
  focusedTodayMinutes: number;
  focusedWeekMinutes: number;
  totalSessionsCount: number;
}

export interface FocusDefaults {
  defaultFocusMinutes: number;
  defaultBreakMinutes: number;
  strictLockdownDefault: boolean;
  alarmSoundEnabled: boolean;
}

export interface FocusPreset {
  id: "pomodoro" | "deep" | "sprint" | "break";
  label: string;
  minutes: number;
  isBreak: boolean;
  description: string;
}

export const FOCUS_PRESETS: ReadonlyArray<FocusPreset> = [
  {
    id: "pomodoro",
    label: "Pomodoro",
    minutes: 25,
    isBreak: false,
    description: "25 min focused study block",
  },
  {
    id: "deep",
    label: "Deep Work",
    minutes: 50,
    isBreak: false,
    description: "50 min uninterrupted problem solving",
  },
  {
    id: "sprint",
    label: "Quick Sprint",
    minutes: 15,
    isBreak: false,
    description: "15 min rapid revision",
  },
  {
    id: "break",
    label: "Short Break",
    minutes: 5,
    isBreak: true,
    description: "5 min rest (not logged as study time)",
  },
];
