import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient, hasAdminClientConfig } from "@/lib/supabase/admin";
import { syncSmartRemindersForUser } from "@/lib/push/sync-reminders";

function timingSafeMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function isAuthorizedCronRequest(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;

  const authHeader = request.headers.get("authorization") ?? "";
  const xCronSecret = request.headers.get("x-cron-secret")?.trim() ?? "";

  return (
    timingSafeMatch(authHeader, `Bearer ${secret}`) ||
    timingSafeMatch(xCronSecret, secret)
  );
}

async function executeRemindersCron(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!hasAdminClientConfig()) {
    return NextResponse.json(
      { error: "Supabase service role configuration missing." },
      { status: 500 },
    );
  }

  try {
    const admin = createAdminClient();
    const { data: subscriptions, error } = await admin
      .from("push_subscriptions")
      .select("user_id, timezone")
      .order("updated_at", { ascending: false });

    if (error) {
      return NextResponse.json(
        { error: "Failed to load push subscriptions." },
        { status: 500 },
      );
    }

    // Deduplicate user IDs while keeping their most recently updated timezone
    const userTimeZoneMap = new Map<string, string | null>();
    for (const row of subscriptions ?? []) {
      const existing = userTimeZoneMap.get(row.user_id);
      if (existing === undefined || (!existing && row.timezone)) {
        userTimeZoneMap.set(row.user_id, row.timezone ?? null);
      }
    }

    const entries = Array.from(userTimeZoneMap.entries());
    const batchSize = 10;
    let processedUsers = 0;
    let totalAttempted = 0;
    let totalSent = 0;
    let failedUsers = 0;

    for (let i = 0; i < entries.length; i += batchSize) {
      const batch = entries.slice(i, i + batchSize);
      const results = await Promise.allSettled(
        batch.map(([userId, timezone]) =>
          syncSmartRemindersForUser(userId, {
            client: admin,
            timeZone: timezone,
          }),
        ),
      );

      for (const result of results) {
        processedUsers += 1;
        if (result.status === "fulfilled") {
          totalAttempted += result.value.notificationsAttempted;
          totalSent += result.value.sentCount;
        } else {
          failedUsers += 1;
        }
      }
    }

    return NextResponse.json(
      {
        ok: true,
        processedUsers,
        failedUsers,
        notificationsAttempted: totalAttempted,
        sentCount: totalSent,
        timestamp: new Date().toISOString(),
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (err) {
    console.error("[cron/reminders] Unexpected error:", err);
    return NextResponse.json(
      { error: "Reminder cron execution failed." },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  return executeRemindersCron(request);
}

export async function POST(request: Request) {
  return executeRemindersCron(request);
}
