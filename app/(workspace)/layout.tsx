import * as React from "react";
import { redirect } from "next/navigation";
import { after, connection } from "next/server";
import type { SubjectColor } from "@/types";
import { createClient } from "@/lib/supabase/server";
import {
  createAdminClient,
  hasAdminClientConfig,
} from "@/lib/supabase/admin";
import { getServerRequestTimeZone } from "@/lib/timezone-server";
import { getZonedDateParts } from "@/lib/date-utils";
import {
  isRecurringTaskRow,
  isTaskCompletedOnDate,
  isTaskScheduledOnDay,
} from "@/lib/constants/tasks";
import { syncSmartRemindersForUser } from "@/lib/push/sync-reminders";
import { AppShell } from "@/components/layout/app-shell";
import type {
  WorkspaceUser,
  GlobalSearchItem,
  WorkspaceNotificationItem,
} from "@/components/layout/user-context";

const VALID_COLORS: ReadonlySet<SubjectColor> = new Set([
  "violet",
  "blue",
  "emerald",
  "amber",
  "rose",
  "cyan",
]);

function normalizeColor(raw: unknown): SubjectColor {
  return typeof raw === "string" && VALID_COLORS.has(raw as SubjectColor)
    ? (raw as SubjectColor)
    : "violet";
}

function WorkspaceFallback() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading StudyOS workspace"
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#050812] px-4 text-white"
      style={{
        background:
          "radial-gradient(circle at 50% 45%, #161236 0%, #080b19 55%, #050711 100%)",
      }}
    >
      {/* Ambient Violet & Cyan Glow Orbs + Subtle Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-violet-600/25 blur-[130px] sm:h-96 sm:w-96" />
        <div className="absolute -bottom-28 -right-24 h-80 w-80 rounded-full bg-cyan-500/20 blur-[135px] sm:h-96 sm:w-96" />
        <div className="absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-500/20 blur-[140px]" />
        <div
          className="absolute inset-0 opacity-[0.045]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(196, 181, 253, 0.8) 1px, transparent 1px), linear-gradient(to bottom, rgba(196, 181, 253, 0.8) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />
      </div>

      {/* Frosted Glass Boot Card */}
      <div className="relative z-10 w-full max-w-[340px] rounded-[28px] bg-gradient-to-b from-violet-400/55 via-purple-500/25 to-cyan-400/30 p-[1.5px] shadow-[0_28px_70px_-15px_rgba(0,0,0,0.85),0_0_50px_-12px_rgba(139,92,246,0.42)]">
        <div className="relative flex flex-col items-center overflow-hidden rounded-[26.5px] bg-[#0a0e1d]/90 px-7 py-8 text-center backdrop-blur-2xl">
          {/* Top Luminous Hairline */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-8 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-violet-300 to-transparent opacity-80"
          />

          {/* Orbital Ring + Glowing StudyOS Emblem */}
          <div className="relative flex h-16 w-16 items-center justify-center">
            <span
              aria-hidden="true"
              className="absolute inset-0 animate-ping rounded-full bg-violet-500/15"
            />
            <span
              aria-hidden="true"
              className="absolute inset-0 animate-spin rounded-full border-2 border-violet-400/20 border-t-violet-400 border-r-cyan-400"
            />
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-violet-300/35 bg-gradient-to-br from-violet-600/35 to-indigo-600/35 shadow-[0_0_24px_rgba(139,92,246,0.45)]">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="h-5 w-5 text-violet-200"
                aria-hidden="true"
              >
                <path
                  d="M12 3L20 7.5L12 12L4 7.5L12 3Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M4 12L12 16.5L20 12"
                  stroke="#67e8f9"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M4 16.5L12 21L20 16.5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>

          {/* Brand Title & Status */}
          <h2 className="mt-4 bg-gradient-to-r from-white via-violet-100 to-cyan-200 bg-clip-text text-xl font-bold tracking-tight text-transparent">
            StudyOS
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Syncing your academic workspace...
          </p>

          {/* Shimmer Progress Track */}
          <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06] p-[1px]">
            <div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-r from-violet-500 via-purple-400 to-cyan-400 shadow-[0_0_12px_rgba(167,139,250,0.7)]" />
          </div>

          {/* Module Sync Badges */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-medium text-slate-400">
            <span className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-violet-200/80">
              Subjects
            </span>
            <span className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-cyan-200/80">
              Timetable
            </span>
            <span className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-purple-200/80">
              Reminders
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

async function AuthenticatedWorkspace({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();

  const [supabase, timeZone] = await Promise.all([
    createClient(),
    getServerRequestTimeZone(),
  ]);

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  const canDeferWithAdmin = hasAdminClientConfig();
  if (canDeferWithAdmin) {
    const userId = user.id;
    after(async () => {
      try {
        const admin = createAdminClient();
        await syncSmartRemindersForUser(userId, {
          client: admin,
          timeZone,
        });
      } catch {
        // Non-blocking background sync
      }
    });
  } else {
    // Fallback for local environments without SUPABASE_SERVICE_ROLE_KEY
    await syncSmartRemindersForUser(user.id, {
      client: supabase,
      timeZone,
    }).catch(() => null);
  }

  const [profileRes, subjectsRes, tasksRes, examsRes, notificationsRes, pushSubsRes] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("full_name, class_name, avatar_color")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("subjects")
        .select("id, name, code")
        .eq("user_id", user.id)
        .order("name", { ascending: true }),
      supabase
        .from("tasks")
        .select("id, title, status, priority, due_date, repeat_days, last_completed_date")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(40),
      supabase
        .from("exams")
        .select("id, title, exam_date")
        .eq("user_id", user.id)
        .order("exam_date", { ascending: true })
        .limit(30),
      supabase
        .from("user_notifications")
        .select("id, title, body, category, url, is_read, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(15),
      supabase
        .from("push_subscriptions")
        .select("endpoint")
        .eq("user_id", user.id),
    ]);

  const fallbackName =
    typeof user.user_metadata?.full_name === "string" &&
    user.user_metadata.full_name.trim().length > 0
      ? user.user_metadata.full_name.trim()
      : (user.email?.split("@")[0] ?? "Student");

  const workspaceUser: WorkspaceUser = {
    id: user.id,
    fullName: profileRes.data?.full_name ?? fallbackName,
    email: user.email ?? "",
    className:
      profileRes.data?.class_name ??
      (typeof user.user_metadata?.class_name === "string"
        ? user.user_metadata.class_name
        : null),
    avatarColor: normalizeColor(
      profileRes.data?.avatar_color ?? user.user_metadata?.avatar_color,
    ),
  };

  const { dateKey: todayKey, mondayIndex: todayMondayIdx } = getZonedDateParts(
    new Date(),
    timeZone,
  );

  const searchItems: GlobalSearchItem[] = [
    ...(subjectsRes.data ?? []).map((s) => ({
      id: s.id,
      title: s.name,
      subtitle: s.code ? `Course Code: ${s.code}` : "Subject",
      type: "Subject" as const,
      href: "/subjects",
    })),
    ...(tasksRes.data ?? []).map((t) => {
      const recurring = isRecurringTaskRow(t.repeat_days);
      const doneToday = isTaskCompletedOnDate(
        {
          status: t.status,
          repeatDays: t.repeat_days,
          lastCompletedDate: t.last_completed_date,
        },
        todayKey,
      );
      const scheduledToday = isTaskScheduledOnDay(
        t.repeat_days,
        todayMondayIdx,
      );
      const statusLabel = recurring
        ? doneToday
          ? "Done today"
          : scheduledToday
            ? "Routine today"
            : "Routine (off-day)"
        : t.status;

      return {
        id: t.id,
        title: t.title,
        subtitle: `${t.priority.toUpperCase()} • ${statusLabel}`,
        type: "Task" as const,
        href: "/tasks",
      };
    }),
    ...(examsRes.data ?? []).map((e) => ({
      id: e.id,
      title: e.title,
      subtitle: `Exam Date: ${e.exam_date}`,
      type: "Exam" as const,
      href: "/exams",
    })),
  ];

  const notifications: WorkspaceNotificationItem[] = (
    notificationsRes.data ?? []
  ).map((n) => ({
    id: n.id,
    title: n.title,
    body: n.body,
    category: n.category,
    url: n.url,
    isRead: Boolean(n.is_read),
    createdAt: n.created_at,
  }));

  const subscribedEndpoints = (pushSubsRes.data ?? [])
    .map((row) => row.endpoint)
    .filter((ep): ep is string => typeof ep === "string" && ep.length > 0);

  return (
    <AppShell
      user={workspaceUser}
      searchItems={searchItems}
      notifications={notifications}
      subscribedEndpoints={subscribedEndpoints}
    >
      {children}
    </AppShell>
  );
}

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <React.Suspense fallback={<WorkspaceFallback />}>
      <AuthenticatedWorkspace>{children}</AuthenticatedWorkspace>
    </React.Suspense>
  );
}
