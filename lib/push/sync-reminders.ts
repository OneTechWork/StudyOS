import { createClient } from "@/lib/supabase/server";
import { dispatchLockScreenNotification } from "./send-push";

function getLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export async function syncSmartRemindersForUser(userId: string): Promise<void> {
  const supabase = await createClient();
  const now = new Date();
  const todayKey = getLocalDateKey(now);
  const todayMidnightMs = new Date(`${todayKey}T00:00:00`).getTime();
  const jsDay = now.getDay();
  const todayMondayIdx = jsDay === 0 ? 6 : jsDay - 1;

  const [profileRes, examsRes, tasksRes, timetableRes, sessionsRes] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("exam_alert_days, daily_goal_hours")
        .eq("id", userId)
        .maybeSingle(),
      supabase
        .from("exams")
        .select("id, title, exam_date, start_time, room")
        .eq("user_id", userId)
        .gte("exam_date", todayKey),
      supabase
        .from("tasks")
        .select("id, title, due_date, priority, status")
        .eq("user_id", userId)
        .neq("status", "completed"),
      supabase
        .from("timetable")
        .select("id, start_time, end_time, topic, room")
        .eq("user_id", userId)
        .eq("day_of_week", todayMondayIdx),
      supabase
        .from("study_sessions")
        .select("duration_minutes, started_at")
        .eq("user_id", userId)
        .gte("started_at", `${todayKey}T00:00:00`),
    ]);

  const alertDays = Number(profileRes.data?.exam_alert_days ?? 7);
  const dailyGoalHours = Number(profileRes.data?.daily_goal_hours ?? 5);

  // 1. Upcoming Exams within Settings alert threshold
  for (const exam of examsRes.data ?? []) {
    const examMs = new Date(`${exam.exam_date}T00:00:00`).getTime();
    const daysLeft = Math.round(
      (examMs - todayMidnightMs) / (1000 * 60 * 60 * 24),
    );

    if (daysLeft >= 0 && daysLeft <= alertDays) {
      const whenLabel =
        daysLeft === 0
          ? "TODAY"
          : daysLeft === 1
            ? "TOMORROW"
            : `in ${daysLeft} days`;

      await dispatchLockScreenNotification({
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
    if (!task.due_date) continue;
    if (task.due_date <= todayKey) {
      const isOverdue = task.due_date < todayKey;
      await dispatchLockScreenNotification({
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
  }

  // 3. Today's Timetable Classes Summary
  const todayClasses = timetableRes.data ?? [];
  if (todayClasses.length > 0) {
    const firstSlot = String(todayClasses[0].start_time).slice(0, 5);
    await dispatchLockScreenNotification({
      userId,
      title: `Today's Schedule (${todayClasses.length} ${todayClasses.length === 1 ? "Class" : "Classes"})`,
      body: `Your first class starts at ${firstSlot}. Tap to view full timetable.`,
      category: "timetable",
      url: "/timetable",
      dedupeKey: `timetable-${todayKey}`,
    });
  }

  // 4. Daily Study Goal Check (Evening reminder after 18:00)
  if (now.getHours() >= 18) {
    const todayMinutes = (sessionsRes.data ?? []).reduce(
      (sum, s) => sum + (Number(s.duration_minutes) || 0),
      0,
    );
    const goalMinutes = Math.round(dailyGoalHours * 60);

    if (todayMinutes < goalMinutes) {
      const remainingMins = goalMinutes - todayMinutes;
      await dispatchLockScreenNotification({
        userId,
        title: "Daily Study Goal Reminder",
        body: `You have ${remainingMins} min left to hit today's ${dailyGoalHours}h target. Start a Focus block now!`,
        category: "goal",
        url: "/focus",
        dedupeKey: `daily-goal-${todayKey}`,
      });
    }
  }
}
