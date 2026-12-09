export interface TimetablePeriod {
  id: string;
  subjectId: string;
  dayOfWeek: number; // 0 = Monday ... 6 = Sunday
  startTime: string; // HH:MM (24-hour)
  endTime: string; // HH:MM (24-hour)
  topic: string;
  room: string;
  batchId?: string | null;
}

export const DAYS_OF_WEEK: ReadonlyArray<{
  value: number;
  label: string;
  shortLabel: string;
}> = [
  { value: 0, label: "Monday", shortLabel: "Mon" },
  { value: 1, label: "Tuesday", shortLabel: "Tue" },
  { value: 2, label: "Wednesday", shortLabel: "Wed" },
  { value: 3, label: "Thursday", shortLabel: "Thu" },
  { value: 4, label: "Friday", shortLabel: "Fri" },
  { value: 5, label: "Saturday", shortLabel: "Sat" },
  { value: 6, label: "Sunday", shortLabel: "Sun" },
];
