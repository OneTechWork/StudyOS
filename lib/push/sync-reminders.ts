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

function getZonedHourAndMinute(
  date: Date,
  timeZone: string,
): { hour: number; minute: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const hourStr = parts.find((p) => p.type === "hour")?.value ?? "0";
  const minuteStr = parts.find((p) => p.type === "minute")?.value ?? "0";
  const hour = Number(hourStr) % 24;
  const minute = Number(minuteStr) || 0;
  return { hour, minute };
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.slice(0, 5).split(":").map(Number);
  return (Number(h) || 0) * 60 + (Number(m) || 0);
}

function formatTime12h(hhmm: string): string {
  const [hRaw, mRaw] = hhmm.slice(0, 5).split(":").map(Number);
  const h = Number(hRaw) || 0;
  const m = String(Number(mRaw) || 0).padStart(2, "0");
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${m} ${suffix}`;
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
  const { hour: localHour, minute: localMinute } = getZonedHourAndMinute(
    now,
    safeTimeZone,
  );
  const nowMinutes = localHour * 60 + localMinute;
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
      .select(
        "id, title, due_date, priority, status, repeat_days, last_completed_date",
      )
      .eq("user_id", userId)
      .neq("status", "completed")
      .order("due_date", { ascending: true, nullsFirst: false }),
    supabase
      .from("timetable")
      .select("id, start_time, end_time, topic, room, subjects(name)")
      .eq("user_id", userId)
      .eq("day_of_week", todayMondayIdx)
      .order("start_time", { ascending: true }),
    supabase
      .from("study_sessions")
      .select("duration_minutes, started_at")
      .eq("user_id", userId)
      .gte("started_at", todayStartUTCISO),
  ]);

  if (examsRes.error) {
    console.error("[reminders] Failed loading exams:", examsRes.error.message);
  }
  if (tasksRes.error) {
    console.error("[reminders] Failed loading tasks:", tasksRes.error.message);
  }
  if (timetableRes.error) {
    console.error(
      "[reminders] Failed loading timetable:",
      timetableRes.error.message,
    );
  }
  if (sessionsRes.error) {
    console.error(
      "[reminders] Failed loading study sessions:",
      sessionsRes.error.message,
    );
  }

  const alertDays = Math.max(0, Number(profileData?.exam_alert_days ?? 7));
  const dailyGoalHours = Math.max(
    1,
    Number(profileData?.daily_goal_hours ?? 5),
  );

  const pendingNotifications: PushNotificationInput[] = [];

  // 1. Upcoming Exams within Settings alert threshold (skip same-day exams already started/expired)
  for (const exam of examsRes.data ?? []) {
    const daysLeft = getDaysDifferenceFromKeys(exam.exam_date, todayKey);
    if (daysLeft === 0 && exam.start_time) {
      const examStartMinutes = timeToMinutes(String(exam.start_time));
      if (nowMinutes > examStartMinutes + 30) {
        continue;
      }
    }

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
        body: `Your exam is ${whenLabel}${exam.start_time ? ` at ${formatTime12h(String(exam.start_time))}` : ""}${exam.room ? ` (${exam.room})` : ""}.`,
        category: "exam",
        url: "/exams",
        dedupeKey: `exam-${exam.id}-${todayKey}`,
      });
    }
  }

  // 2. Tasks Due Today/Overdue + Permanent Homework Scheduled Today
  for (const task of tasksRes.data ?? []) {
    const isRecurring =
      Array.isArray(task.repeat_days) && task.repeat_days.length > 0;

    if (isRecurring) {
      const scheduledToday = task.repeat_days!.includes(todayMondayIdx);
      const alreadyDoneToday = task.last_completed_date === todayKey;
      if (!scheduledToday || alreadyDoneToday) continue;

      pendingNotifications.push({
        client: supabase,
        userId,
        title: `Daily Homework: ${task.title}`,
        body: `Scheduled for today (${task.priority} priority). Tap to mark complete.`,
        category: "task",
        url: "/tasks",
        dedupeKey: `task-${task.id}-${todayKey}`,
      });
      continue;
    }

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

  // 3. Today's Timetable: Remaining Schedule Overview + Individual Batch Alerts (30m before to 10m after start)
  const todayClasses = timetableRes.data ?? [];
  if (todayClasses.length > 0) {
    const remainingClasses = todayClasses.filter(
      (slot) => timeToMinutes(String(slot.end_time).slice(0, 5)) > nowMinutes,
    );

    if (remainingClasses.length > 0) {
      const nextSlot = remainingClasses[0];
      const nextSlot12h = formatTime12h(String(nextSlot.start_time));
      const allPending = remainingClasses.length === todayClasses.length;

      pendingNotifications.push({
        client: supabase,
        userId,
        title: allPending
          ? `Today's Schedule (${todayClasses.length} ${todayClasses.length === 1 ? "Class" : "Classes"})`
          : `Remaining Classes (${remainingClasses.length} Left Today)`,
        body: allPending
          ? `Your first class starts at ${nextSlot12h}. Tap to view full timetable.`
          : `Next class starts at ${nextSlot12h}. Tap to view full timetable.`,
        category: "timetable",
        url: "/timetable",
        dedupeKey: `timetable-${userId}-${todayKey}`,
      });
    }

    for (const slot of todayClasses) {
      const startStr = String(slot.start_time).slice(0, 5);
      const endStr = String(slot.end_time).slice(0, 5);
      const startMins = timeToMinutes(startStr);
      const diffMins = startMins - nowMinutes;

      // Trigger from 30 minutes before batch start up to 10 minutes after start
      if (diffMins <= 30 && diffMins >= -10) {
        const subjectField = slot.subjects as
          | { name?: string }
          | Array<{ name?: string }>
          | null;
        const subjectName =
          (Array.isArray(subjectField)
            ? subjectField[0]?.name
            : subjectField?.name) || "Class";

        const start12 = formatTime12h(startStr);
        const end12 = formatTime12h(endStr);
        const timingHint =
          diffMins > 1
            ? `starts in ${diffMins} min`
            : diffMins >= 0
              ? "is starting now"
              : `started at ${start12}`;

        const extraDetails = [slot.topic, slot.room]
          .filter(Boolean)
          .join(" • ");

        pendingNotifications.push({
          client: supabase,
          userId,
          title: `${subjectName} Batch (${start12})`,
          body: `${subjectName} ${timingHint} (${start12} – ${end12})${extraDetails ? ` • ${extraDetails}` : ""}.`,
          category: "timetable",
          url: "/timetable",
          dedupeKey: `timetable-slot-${slot.id}-${todayKey}`,
        });
      }
    }
  }

  // 4. Daily Study Goal Check (Evening reminder after 18:00 in user's local timezone)
  if (localHour >= 18) {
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
