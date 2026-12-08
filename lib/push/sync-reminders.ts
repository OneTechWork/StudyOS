import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import {
  getDaysDifferenceFromKeys,
  getStartOfDayUTCISO,
  getZonedDateParts,
  isValidTimeZone,
  resolveSafeTimeZone,
} from "@/lib/date-utils";
import {
  dispatchLockScreenNotification,
  type PushNotificationInput,
} from "./send-push";

export interface SyncSmartRemindersOptions {
  client?: SupabaseClient;
  timeZone?: string | null;
}

export interface SyncSmartRemindersResult {
  notificationsAttempted: number;
  sentCount: number;
}

export async function syncSmartRemindersForUser(
  userId: string,
  options?: SyncSmartRemindersOptions,
): Promise<SyncSmartRemindersResult> {
  const supabase = options?.client ?? (await createClient());

  const { data: profileData } = await supabase
    .from("profiles")
    .select("exam_alert_days, daily_goal_hours, timezone")
    .eq("id", userId)
    .maybeSingle();

  const safeTimeZone = resolveSafeTimeZone(
    isValidTimeZone(options?.timeZone)
      ? options.timeZone
      : (profileData?.timezone ?? null),
  );

  const now = new Date();
  const zonedNow = getZonedDateParts(now, safeTimeZone);
  const todayKey = zonedNow.dateKey;
  const todayMondayIdx = zonedNow.mondayIndex;
  const todayStartUTCISO = getStartOfDayUTCISO(todayKey, safeTimeZone);

  const [examsRes, tasksRes, timetableRes, sessionsRes] = await Promise.all([
    supabase
      .from("exams")
      .select("id, title, exam_date, start_time, room")
      .eq("user_id", userId)
      .gte("exam_date", todayKey)
      .order("exam_date", { ascending: true })
      .order("start_time", { ascending: true }),
    supabase
      .from("tasks")
      .select("id, title, due_date, priority, status")
      .eq("user_id", userId)
      .neq("status", "completed")
      .not("due_date", "is", null)
      .lte("due_date", todayKey)
      .order("due_date", { ascending: true }),
    supabase
      .from("timetable")
      .select("id, start_time, end_time, topic, room")
      .eq("user_id", userId)
      .eq("day_of_week", todayMondayIdx)
      .order("start_time", { ascending: true }),
    supabase
      .from("study_sessions")
      .select("duration_minutes, started_at")
      .eq("user_id", userId)
      .gte("started_at", todayStartUTCISO),
  ]);

  const alertDays = Math.max(0, Number(profileData?.exam_alert_days ?? 7));
  const dailyGoalHours = Math.max(1, Number(profileData?.daily_goal_hours ?? 5));

  const pendingNotifications: PushNotificationInput[] = [];

  // 1. Upcoming Exams within Settings alert threshold
  for (const exam of examsRes.data ?? []) {
    const daysLeft = getDaysDifferenceFromKeys(exam.exam_date, todayKey);
    if (daysLeft >= 0 && daysLeft <= alertDays) {
      const whenLabel =
        daysLeft === 0
          ? "TODAY"
          : daysLeft === 1
            ? "TOMORROW"
            : `in ${daysLeft} days`;

      pendingNotifications.push({
        client: supabase,
        userId,
        title: `Exam Alert: ${exam.title}`,
        body: `Your exam is ${whenLabel}${exam.start_time ? ` at ${String(exam.start_time).slice(0, 5)}` : ""}${exam.room ? ` (${exam.room})` : ""}.`,
        category: "exam",
        url: "/exams",
        dedupeKey: `exam-${exam.id}-${todayKey}`,
      });
    }
  }

  // 2. Tasks Due Today or Overdue
  for (const task of tasksRes.data ?? []) {
    if (!task.due_date || task.due_date > todayKey) continue;
    const isOverdue = task.due_date < todayKey;
    pendingNotifications.push({
      client: supabase,
      userId,
      title: isOverdue
        ? `Overdue Task: ${task.title}`
        : `Due Today: ${task.title}`,
      body: isOverdue
        ? `Deadline (${task.due_date}) passed. Complete this ${task.priority}-priority task soon.`
        : `Scheduled for completion today (${task.priority} priority).`,
      category: "task",
      url: "/tasks",
      dedupeKey: `task-${task.id}-${todayKey}`,
    });
  }

  // 3. Today's Timetable Classes Summary (ordered earliest first)
  const todayClasses = timetableRes.data ?? [];
  if (todayClasses.length > 0) {
    const firstSlot = String(todayClasses[0].start_time).slice(0, 5);
    pendingNotifications.push({
      client: supabase,
      userId,
      title: `Today's Schedule (${todayClasses.length} ${todayClasses.length === 1 ? "Class" : "Classes"})`,
      body: `Your first class starts at ${firstSlot}. Tap to view full timetable.`,
      category: "timetable",
      url: "/timetable",
      dedupeKey: `timetable-${userId}-${todayKey}`,
    });
  }

  // 4. Daily Study Goal Check (Evening reminder after 18:00 in user's local timezone)
  if (zonedNow.hour >= 18) {
    const todayMinutes = (sessionsRes.data ?? []).reduce(
      (sum, s) => sum + (Number(s.duration_minutes) || 0),
      0,
    );
    const goalMinutes = Math.round(dailyGoalHours * 60);

    if (todayMinutes < goalMinutes) {
      const remainingMins = goalMinutes - todayMinutes;
      pendingNotifications.push({
        client: supabase,
        userId,
        title: "Daily Study Goal Reminder",
        body: `You have ${remainingMins} min left to hit today's ${dailyGoalHours}h target. Start a Focus block now!`,
        category: "goal",
        url: "/focus",
        dedupeKey: `daily-goal-${userId}-${todayKey}`,
      });
    }
  }

  if (pendingNotifications.length === 0) {
    return { notificationsAttempted: 0, sentCount: 0 };
  }

  const results = await Promise.all(
    pendingNotifications.map((item) => dispatchLockScreenNotification(item)),
  );

  const sentCount = results.reduce((sum, res) => sum + res.sentCount, 0);
  return {
    notificationsAttempted: pendingNotifications.length,
    sentCount,
  };
}
