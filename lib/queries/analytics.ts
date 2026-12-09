import { createClient } from "@/lib/supabase/server";
import { getServerRequestTimeZone } from "@/lib/timezone-server";
import {
  addDaysToDateKey,
  getDateKeyInTimeZone,
  getDayAndMonthLabels,
  getDaysDifferenceFromKeys,
  getStartOfWeekInfo,
} from "@/lib/date-utils";
import {
  isRecurringTaskRow,
  isTaskCompletedOnDate,
  isTaskScheduledOnDay,
} from "@/lib/constants/tasks";
import type { Subject, SubjectColor, TaskPriority, TaskStatus } from "@/types";
import type {
  ExamRow,
  ProfileRow,
  SubjectRow,
  TaskRow,
  TimetableRow,
} from "@/types/database";

export interface DailyStudyPoint {
  dateKey: string; // YYYY-MM-DD
  dayLabel: string; // e.g. "Mon"
  fullDateLabel: string; // e.g. "Dec 4"
  minutes: number;
  hours: number;
  sessionsCount: number;
}

export interface SubjectAnalyticsItem {
  id: string;
  name: string;
  code: string;
  color: SubjectColor;
  targetHoursPerWeek: number;
  loggedHoursThisWeek: number;
  loggedMinutesThisWeek: number;
  totalLoggedHours: number;
  completionPercent: number;
  pendingTasksCount: number;
  completedTasksCount: number;
}

export interface TodayClassItem {
  id: string;
  subjectId: string;
  subjectName: string;
  subjectColor: SubjectColor;
  startTime: string;
  endTime: string;
  topic: string;
  room: string;
}

export interface DashboardTaskItem {
  id: string;
  subjectId: string | null;
  title: string;
  dueDate: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  isRecurring: boolean;
  repeatDays: number[] | null;
  lastCompletedDate: string | null;
  subjectName: string | null;
  subjectColor: SubjectColor | null;
}

export interface DashboardExamItem {
  id: string;
  subjectId: string | null;
  title: string;
  examDate: string;
  startTime: string | null;
  room: string;
  readinessPercent: number;
  daysLeft: number;
  subjectName: string | null;
  subjectColor: SubjectColor | null;
}

export interface WorkspaceAnalyticsData {
  timeZone: string;
  studentName: string;
  className: string;
  dailyGoalHours: number;
  focusedTodayMinutes: number;
  focusedWeekMinutes: number;
  totalFocusedMinutesAllTime: number;
  weeklyTargetHours: number;
  studyStreakDays: number;
  bestStreakDays: number;
  activeDaysLast90: number;
  totalSessionsCount: number;
  weeklySessionsCount: number;
  averageSessionMinutes: number;
  pendingTasksCount: number;
  completedTasksCount: number;
  overdueTasksCount: number;
  highPriorityPendingCount: number;
  upcomingExamsCount: number;
  averageExamReadiness: number;
  todaysClasses: TodayClassItem[];
  priorityTasks: DashboardTaskItem[];
  upcomingExams: DashboardExamItem[];
  currentWeekDays: DailyStudyPoint[];
  last14Days: DailyStudyPoint[];
  last90Days: DailyStudyPoint[];
  subjectBreakdown: SubjectAnalyticsItem[];
  generalStudyMinutesThisWeek: number;
}

const VALID_COLORS: ReadonlySet<SubjectColor> = new Set([
  "violet",
  "blue",
  "emerald",
  "amber",
  "rose",
  "cyan",
]);

function normalizeColor(color: string): SubjectColor {
  return VALID_COLORS.has(color as SubjectColor)
    ? (color as SubjectColor)
    : "violet";
}

function computeStudyStreak(
  activeDateKeys: Set<string>,
  todayKey: string,
): number {
  if (activeDateKeys.size === 0) return 0;

  let cursorKey = todayKey;
  if (!activeDateKeys.has(cursorKey)) {
    cursorKey = addDaysToDateKey(todayKey, -1);
    if (!activeDateKeys.has(cursorKey)) {
      return 0;
    }
  }

  let streak = 0;
  while (activeDateKeys.has(cursorKey)) {
    streak += 1;
    cursorKey = addDaysToDateKey(cursorKey, -1);
  }
  return streak;
}

function computeBestStreak(activeDateKeys: Set<string>): number {
  if (activeDateKeys.size === 0) return 0;

  const sortedKeys = Array.from(activeDateKeys).sort();
  let best = 1;
  let current = 1;

  for (let i = 1; i < sortedKeys.length; i += 1) {
    const diffDays = getDaysDifferenceFromKeys(
      sortedKeys[i],
      sortedKeys[i - 1],
    );

    if (diffDays === 1) {
      current += 1;
      if (current > best) best = current;
    } else if (diffDays > 1) {
      current = 1;
    }
  }

  return best;
}

function buildTrailingDays(
  todayKey: string,
  count: number,
  minutesMap?: Map<string, number>,
  sessionsMap?: Map<string, number>,
): DailyStudyPoint[] {
  const points: DailyStudyPoint[] = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const dateKey = addDaysToDateKey(todayKey, -offset);
    const { dayLabel, fullDateLabel } = getDayAndMonthLabels(dateKey);
    const mins = minutesMap?.get(dateKey) ?? 0;

    points.push({
      dateKey,
      dayLabel,
      fullDateLabel,
      minutes: mins,
      hours: Math.round((mins / 60) * 10) / 10,
      sessionsCount: sessionsMap?.get(dateKey) ?? 0,
    });
  }
  return points;
}

export async function getWorkspaceAnalyticsData(): Promise<WorkspaceAnalyticsData> {
  const [supabase, timeZone] = await Promise.all([
    createClient(),
    getServerRequestTimeZone(),
  ]);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const now = new Date();
  const todayKey = getDateKeyInTimeZone(now, timeZone);
  const { mondayDateKey, weekStartMs } = getStartOfWeekInfo(now, timeZone);
  const todayMondayIdx = getDaysDifferenceFromKeys(todayKey, mondayDateKey);

  const emptyCurrentWeek: DailyStudyPoint[] = [];
  for (let i = 0; i < 7; i += 1) {
    const dateKey = addDaysToDateKey(mondayDateKey, i);
    const { dayLabel, fullDateLabel } = getDayAndMonthLabels(dateKey);
    emptyCurrentWeek.push({
      dateKey,
      dayLabel,
      fullDateLabel,
      minutes: 0,
      hours: 0,
      sessionsCount: 0,
    });
  }

  const emptyLast14Days = buildTrailingDays(todayKey, 14);
  const emptyLast90Days = buildTrailingDays(todayKey, 90);

  if (!user) {
    return {
      timeZone,
      studentName: "Student",
      className: "",
      dailyGoalHours: 5,
      focusedTodayMinutes: 0,
      focusedWeekMinutes: 0,
      totalFocusedMinutesAllTime: 0,
      weeklyTargetHours: 0,
      studyStreakDays: 0,
      bestStreakDays: 0,
      activeDaysLast90: 0,
      totalSessionsCount: 0,
      weeklySessionsCount: 0,
      averageSessionMinutes: 0,
      pendingTasksCount: 0,
      completedTasksCount: 0,
      overdueTasksCount: 0,
      highPriorityPendingCount: 0,
      upcomingExamsCount: 0,
      averageExamReadiness: 0,
      todaysClasses: [],
      priorityTasks: [],
      upcomingExams: [],
      currentWeekDays: emptyCurrentWeek,
      last14Days: emptyLast14Days,
      last90Days: emptyLast90Days,
      subjectBreakdown: [],
      generalStudyMinutesThisWeek: 0,
    };
  }

  const [
    profileRes,
    subjectsRes,
    timetableRes,
    tasksRes,
    examsRes,
    sessionsRes,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, class_name, daily_goal_hours")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("subjects")
      .select(
        "id, user_id, name, color, code, teacher, target_hours_per_week, created_at",
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("timetable")
      .select(
        "id, user_id, subject_id, day_of_week, start_time, end_time, topic, room, created_at",
      )
      .eq("user_id", user.id)
      .eq("day_of_week", todayMondayIdx)
      .order("start_time", { ascending: true }),
    supabase
      .from("tasks")
      .select(
        "id, user_id, subject_id, title, description, due_date, priority, status, repeat_days, last_completed_date, created_at, updated_at",
      )
      .eq("user_id", user.id)
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("exams")
      .select(
        "id, user_id, subject_id, title, exam_date, start_time, room, syllabus_notes, readiness_percent, created_at",
      )
      .eq("user_id", user.id)
      .order("exam_date", { ascending: true }),
    supabase
      .from("study_sessions")
      .select("id, user_id, subject_id, duration_minutes, started_at")
      .eq("user_id", user.id)
      .order("started_at", { ascending: false }),
  ]);

  const profile = profileRes.data as Pick<
    ProfileRow,
    "full_name" | "class_name" | "daily_goal_hours"
  > | null;
  const studentName =
    profile?.full_name?.trim() ||
    (typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : "Student");
  const className = profile?.class_name?.trim() || "";
  const dailyGoalHours = Math.max(1, Number(profile?.daily_goal_hours ?? 5));

  const subjectRows = (subjectsRes.data ?? []) as SubjectRow[];
  const subjectMap = new Map<string, Subject>();
  for (const row of subjectRows) {
    subjectMap.set(row.id, {
      id: row.id,
      name: row.name,
      code: row.code ?? "",
      teacher: row.teacher ?? "",
      color: normalizeColor(row.color),
      targetHoursPerWeek: Number(row.target_hours_per_week) || 6,
      completedHoursThisWeek: 0,
    });
  }

  // Study Sessions Aggregation in User's IANA Timezone
  const sessionRows = (sessionsRes.data ?? []) as Array<{
    id: string;
    subject_id: string | null;
    duration_minutes: number;
    started_at: string;
  }>;

  let focusedTodayMinutes = 0;
  let focusedWeekMinutes = 0;
  let totalFocusedMinutesAllTime = 0;
  let weeklySessionsCount = 0;
  let generalStudyMinutesThisWeek = 0;

  const activeDateKeys = new Set<string>();
  const minutesByDateKey = new Map<string, number>();
  const sessionsCountByDateKey = new Map<string, number>();
  const weekMinutesBySubject = new Map<string, number>();
  const allTimeMinutesBySubject = new Map<string, number>();

  for (const session of sessionRows) {
    const mins = Number(session.duration_minutes) || 0;
    if (mins <= 0) continue;

    totalFocusedMinutesAllTime += mins;

    const startedDate = new Date(session.started_at);
    if (!Number.isNaN(startedDate.getTime())) {
      const dateKey = getDateKeyInTimeZone(startedDate, timeZone);
      activeDateKeys.add(dateKey);
      minutesByDateKey.set(
        dateKey,
        (minutesByDateKey.get(dateKey) ?? 0) + mins,
      );
      sessionsCountByDateKey.set(
        dateKey,
        (sessionsCountByDateKey.get(dateKey) ?? 0) + 1,
      );

      if (dateKey === todayKey) {
        focusedTodayMinutes += mins;
      }
      if (startedDate.getTime() >= weekStartMs) {
        focusedWeekMinutes += mins;
        weeklySessionsCount += 1;
        if (session.subject_id) {
          weekMinutesBySubject.set(
            session.subject_id,
            (weekMinutesBySubject.get(session.subject_id) ?? 0) + mins,
          );
        } else {
          generalStudyMinutesThisWeek += mins;
        }
      }
    }

    if (session.subject_id) {
      allTimeMinutesBySubject.set(
        session.subject_id,
        (allTimeMinutesBySubject.get(session.subject_id) ?? 0) + mins,
      );
    }
  }

  const currentWeekDays: DailyStudyPoint[] = emptyCurrentWeek.map((point) => {
    const mins = minutesByDateKey.get(point.dateKey) ?? 0;
    return {
      ...point,
      minutes: mins,
      hours: Math.round((mins / 60) * 10) / 10,
      sessionsCount: sessionsCountByDateKey.get(point.dateKey) ?? 0,
    };
  });

  const last14Days = buildTrailingDays(
    todayKey,
    14,
    minutesByDateKey,
    sessionsCountByDateKey,
  );
  const last90Days = buildTrailingDays(
    todayKey,
    90,
    minutesByDateKey,
    sessionsCountByDateKey,
  );
  const activeDaysLast90 = last90Days.filter((d) => d.minutes > 0).length;

  const studyStreakDays = computeStudyStreak(activeDateKeys, todayKey);
  const bestStreakDays = Math.max(
    studyStreakDays,
    computeBestStreak(activeDateKeys),
  );
  const totalSessionsCount = sessionRows.length;
  const averageSessionMinutes =
    totalSessionsCount > 0
      ? Math.round(totalFocusedMinutesAllTime / totalSessionsCount)
      : 0;

  // Today's Classes
  const timetableRows = (timetableRes.data ?? []) as TimetableRow[];
  const todaysClasses: TodayClassItem[] = timetableRows.map((row) => {
    const subj = subjectMap.get(row.subject_id);
    return {
      id: row.id,
      subjectId: row.subject_id,
      subjectName: subj?.name ?? "Class Period",
      subjectColor: subj?.color ?? "violet",
      startTime: String(row.start_time).slice(0, 5),
      endTime: String(row.end_time).slice(0, 5),
      topic: row.topic ?? "",
      room: row.room ?? "",
    };
  });

  // Tasks Metrics & Priority List (recurring tasks evaluated in user's timezone)
  if (tasksRes.error) {
    console.error("[analytics] Failed to load tasks:", tasksRes.error.message);
  }
  const taskRows = (tasksRes.data ?? []) as TaskRow[];
  let pendingTasksCount = 0;
  let completedTasksCount = 0;
  let overdueTasksCount = 0;
  let highPriorityPendingCount = 0;

  const pendingTasksBySubject = new Map<string, number>();
  const completedTasksBySubject = new Map<string, number>();

  for (const t of taskRows) {
    const recurring = isRecurringTaskRow(t.repeat_days);
    const doneToday = isTaskCompletedOnDate(
      {
        status: t.status,
        repeatDays: t.repeat_days,
        lastCompletedDate: t.last_completed_date,
      },
      todayKey,
    );
    const scheduledToday = isTaskScheduledOnDay(t.repeat_days, todayMondayIdx);

    if (doneToday) {
      completedTasksCount += 1;
      if (t.subject_id) {
        completedTasksBySubject.set(
          t.subject_id,
          (completedTasksBySubject.get(t.subject_id) ?? 0) + 1,
        );
      }
    } else if (!recurring || scheduledToday) {
      pendingTasksCount += 1;
      if (t.priority === "high") {
        highPriorityPendingCount += 1;
      }
      if (!recurring && t.due_date && t.due_date < todayKey) {
        overdueTasksCount += 1;
      }
      if (t.subject_id) {
        pendingTasksBySubject.set(
          t.subject_id,
          (pendingTasksBySubject.get(t.subject_id) ?? 0) + 1,
        );
      }
    }
  }

  const priorityRank: Record<TaskPriority, number> = {
    high: 0,
    medium: 1,
    low: 2,
  };

  const priorityTasks: DashboardTaskItem[] = taskRows
    .filter((t) => {
      const recurring = isRecurringTaskRow(t.repeat_days);
      const doneToday = isTaskCompletedOnDate(
        {
          status: t.status,
          repeatDays: t.repeat_days,
          lastCompletedDate: t.last_completed_date,
        },
        todayKey,
      );
      if (doneToday) return false;
      if (recurring && !isTaskScheduledOnDay(t.repeat_days, todayMondayIdx)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      const aEffectiveDue = isRecurringTaskRow(a.repeat_days)
        ? todayKey
        : a.due_date;
      const bEffectiveDue = isRecurringTaskRow(b.repeat_days)
        ? todayKey
        : b.due_date;

      if (aEffectiveDue && bEffectiveDue && aEffectiveDue !== bEffectiveDue) {
        return aEffectiveDue.localeCompare(bEffectiveDue);
      }
      if (aEffectiveDue && !bEffectiveDue) return -1;
      if (!aEffectiveDue && bEffectiveDue) return 1;
      const pA = priorityRank[a.priority] ?? 1;
      const pB = priorityRank[b.priority] ?? 1;
      return pA - pB;
    })
    .slice(0, 5)
    .map((t) => {
      const subj = t.subject_id ? subjectMap.get(t.subject_id) : undefined;
      return {
        id: t.id,
        subjectId: t.subject_id ?? null,
        title: t.title,
        dueDate: t.due_date,
        priority: t.priority,
        status: t.status,
        isRecurring: isRecurringTaskRow(t.repeat_days),
        repeatDays: Array.isArray(t.repeat_days) ? t.repeat_days : null,
        lastCompletedDate: t.last_completed_date ?? null,
        subjectName: subj?.name ?? null,
        subjectColor: subj?.color ?? null,
      };
    });

  // Exams Metrics & Upcoming List
  const examRows = (examsRes.data ?? []) as ExamRow[];

  const upcomingExamsAll: DashboardExamItem[] = examRows
    .filter((e) => e.exam_date >= todayKey)
    .map((e) => {
      const subj = e.subject_id ? subjectMap.get(e.subject_id) : undefined;
      const daysLeft = Math.max(
        0,
        getDaysDifferenceFromKeys(e.exam_date, todayKey),
      );
      return {
        id: e.id,
        subjectId: e.subject_id ?? null,
        title: e.title,
        examDate: e.exam_date,
        startTime: e.start_time ? String(e.start_time).slice(0, 5) : null,
        room: e.room ?? "",
        readinessPercent: Math.max(
          0,
          Math.min(100, Math.round(Number(e.readiness_percent) || 0)),
        ),
        daysLeft,
        subjectName: subj?.name ?? null,
        subjectColor: subj?.color ?? null,
      };
    });

  const upcomingExamsCount = upcomingExamsAll.length;
  const averageExamReadiness =
    upcomingExamsCount > 0
      ? Math.round(
          upcomingExamsAll.reduce((sum, e) => sum + e.readinessPercent, 0) /
            upcomingExamsCount,
        )
      : 0;

  // Subject Breakdown
  let weeklyTargetHours = 0;
  const subjectBreakdown: SubjectAnalyticsItem[] = subjectRows.map((row) => {
    const target = Number(row.target_hours_per_week) || 6;
    weeklyTargetHours += target;

    const weekMins = weekMinutesBySubject.get(row.id) ?? 0;
    const allMins = allTimeMinutesBySubject.get(row.id) ?? 0;
    const loggedHoursThisWeek = Math.round((weekMins / 60) * 10) / 10;
    const totalLoggedHours = Math.round((allMins / 60) * 10) / 10;
    const completionPercent =
      target > 0
        ? Math.min(100, Math.round((weekMins / (target * 60)) * 100))
        : 0;

    return {
      id: row.id,
      name: row.name,
      code: row.code ?? "",
      color: normalizeColor(row.color),
      targetHoursPerWeek: target,
      loggedHoursThisWeek,
      loggedMinutesThisWeek: weekMins,
      totalLoggedHours,
      completionPercent,
      pendingTasksCount: pendingTasksBySubject.get(row.id) ?? 0,
      completedTasksCount: completedTasksBySubject.get(row.id) ?? 0,
    };
  });

  return {
    timeZone,
    studentName,
    className,
    dailyGoalHours,
    focusedTodayMinutes,
    focusedWeekMinutes,
    totalFocusedMinutesAllTime,
    weeklyTargetHours,
    studyStreakDays,
    bestStreakDays,
    activeDaysLast90,
    totalSessionsCount,
    weeklySessionsCount,
    averageSessionMinutes,
    pendingTasksCount,
    completedTasksCount,
    overdueTasksCount,
    highPriorityPendingCount,
    upcomingExamsCount,
    averageExamReadiness,
    todaysClasses,
    priorityTasks,
    upcomingExams: upcomingExamsAll.slice(0, 4),
    currentWeekDays,
    last14Days,
    last90Days,
    subjectBreakdown,
    generalStudyMinutesThisWeek,
  };
}
