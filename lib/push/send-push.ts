import * as webpush from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export type NotificationCategory =
  | "focus"
  | "task"
  | "exam"
  | "timetable"
  | "goal"
  | "system";

export interface PushNotificationInput {
  userId: string;
  title: string;
  body: string;
  category?: NotificationCategory;
  url?: string;
  dedupeKey?: string;
  tag?: string;
  client?: SupabaseClient;
}

export interface DispatchPushResult {
  sentCount: number;
  skippedDuplicate?: boolean;
  error?: string;
}

let configuredVapidSignature: string | null = null;

function ensureVapidConfigured(): boolean {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject =
    process.env.VAPID_SUBJECT?.trim() || "mailto:support@studyos.app";

  if (!publicKey || !privateKey) {
    return false;
  }

  const nextSignature = `${subject}|${publicKey}|${privateKey}`;
  if (configuredVapidSignature === nextSignature) {
    return true;
  }

  try {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    configuredVapidSignature = nextSignature;
    return true;
  } catch (err) {
    console.error("[push] Invalid VAPID configuration:", err);
    configuredVapidSignature = null;
    return false;
  }
}

export function isWebPushConfigured(): boolean {
  return ensureVapidConfigured();
}

export async function dispatchLockScreenNotification(
  input: PushNotificationInput,
): Promise<DispatchPushResult> {
  const supabase = input.client ?? (await createClient());

  const category: NotificationCategory = input.category ?? "system";
  const targetUrl = input.url ?? "/dashboard";

  // 1. Check / upsert user_notifications row (deduplicated per user if dedupeKey is provided).
  // Track notificationId & whether Web Push was already delivered (`push_sent_at`), so
  // users who sign in before enabling browser push still receive today's lock-screen alerts
  // as soon as they subscribe instead of getting locked out by `skippedDuplicate`.
  let notificationId: string | null = null;
  let alreadyPushed = false;

  if (input.dedupeKey) {
    const lookupResult = await supabase
      .from("user_notifications")
      .select("id, push_sent_at")
      .eq("user_id", input.userId)
      .eq("dedupe_key", input.dedupeKey)
      .maybeSingle();

    // Backward compatibility if `push_sent_at` migration hasn't run yet
    if (lookupResult.error) {
      const legacyLookup = await supabase
        .from("user_notifications")
        .select("id")
        .eq("user_id", input.userId)
        .eq("dedupe_key", input.dedupeKey)
        .maybeSingle();

      if (legacyLookup.error) {
        console.error(
          "[push] Failed checking notification dedupe:",
          legacyLookup.error.message,
        );
        return { sentCount: 0, error: legacyLookup.error.message };
      }

      if (legacyLookup.data) {
        return { sentCount: 0, skippedDuplicate: true };
      }
    } else if (lookupResult.data) {
      notificationId = lookupResult.data.id;
      alreadyPushed = Boolean(lookupResult.data.push_sent_at);
      if (alreadyPushed) {
        return { sentCount: 0, skippedDuplicate: true };
      }
    }
  }

  // 2. Load active push subscriptions before deciding whether push can actually deliver
  const vapidReady = ensureVapidConfigured();
  let subscriptions: Array<{
    id: string;
    endpoint: string;
    p256dh: string;
    auth: string;
  }> = [];

  if (vapidReady) {
    const { data: subsData, error: subsError } = await supabase
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("user_id", input.userId);

    if (subsError) {
      console.error(
        "[push] Failed loading push subscriptions:",
        subsError.message,
      );
    } else if (subsData) {
      subscriptions = subsData;
    }
  }

  // 3. Insert into in-app notification feed if not already present
  if (!notificationId) {
    const { data: insertedRow, error: insertError } = await supabase
      .from("user_notifications")
      .insert({
        user_id: input.userId,
        title: input.title,
        body: input.body,
        category,
        url: targetUrl,
        dedupe_key: input.dedupeKey ?? null,
      })
      .select("id")
      .maybeSingle();

    if (insertError) {
      // Unique constraint hit in concurrent execution
      if (insertError.code === "23505") {
        return { sentCount: 0, skippedDuplicate: true };
      }
      console.error(
        "[push] Failed inserting user_notifications row:",
        insertError.message,
      );
      return { sentCount: 0, error: insertError.message };
    }

    notificationId = insertedRow?.id ?? null;
  }

  // 4. Send Web Push payload to all subscribed devices (Lock Screen)
  if (!vapidReady || subscriptions.length === 0) {
    return { sentCount: 0 };
  }

  const payload = JSON.stringify({
    title: input.title,
    body: input.body,
    url: targetUrl,
    tag: input.tag ?? input.dedupeKey ?? `studyos-${Date.now()}`,
  });

  let sentCount = 0;

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          payload,
        );
        sentCount += 1;
      } catch (err: unknown) {
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        // Remove expired or unsubscribed browser endpoints scoped to this user
        if (statusCode === 404 || statusCode === 410) {
          await supabase
            .from("push_subscriptions")
            .delete()
            .eq("id", sub.id)
            .eq("user_id", input.userId);
        }
      }
    }),
  );

  // Mark push delivery timestamp only when at least one device received the push
  if (sentCount > 0 && notificationId) {
    await supabase
      .from("user_notifications")
      .update({ push_sent_at: new Date().toISOString() })
      .eq("id", notificationId)
      .eq("user_id", input.userId)
      .then(() => null, () => null);
  }

  return { sentCount };
}
