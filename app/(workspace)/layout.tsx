import * as React from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import type { SubjectColor } from "@/types";
import { createClient } from "@/lib/supabase/server";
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
    <div className="flex min-h-screen items-center justify-center bg-canvas text-secondary">
      <div className="flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3 text-xs font-medium">
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-accent" />
        <span>Loading StudyOS workspace...</span>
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

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  // Trigger smart lock-screen reminders (Exams, Tasks, Classes, Daily Goal)
  await syncSmartRemindersForUser(user.id);

  const [profileRes, subjectsRes, tasksRes, examsRes, notificationsRes] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("full_name, class_name, avatar_color")
        .eq("id", user.id)
        .maybeSingle(),
      supabase.from("subjects").select("id, name, code").eq("user_id", user.id),
      supabase
        .from("tasks")
        .select("id, title, status, priority")
        .eq("user_id", user.id)
        .limit(40),
      supabase
        .from("exams")
        .select("id, title, exam_date")
        .eq("user_id", user.id)
        .limit(30),
      supabase
        .from("user_notifications")
        .select("id, title, body, category, url, is_read, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(15),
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

  const searchItems: GlobalSearchItem[] = [
    ...(subjectsRes.data ?? []).map((s) => ({
      id: s.id,
      title: s.name,
      subtitle: s.code ? `Course Code: ${s.code}` : "Subject",
      type: "Subject" as const,
      href: "/subjects",
    })),
    ...(tasksRes.data ?? []).map((t) => ({
      id: t.id,
      title: t.title,
      subtitle: `${t.priority.toUpperCase()} • ${t.status}`,
      type: "Task" as const,
      href: "/tasks",
    })),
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

  return (
    <AppShell
      user={workspaceUser}
      searchItems={searchItems}
      notifications={notifications}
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
