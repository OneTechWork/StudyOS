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

  // 1. Insert into user_notifications (deduplicated per user if dedupeKey is provided)
  if (input.dedupeKey) {
    const { data: existing, error: lookupError } = await supabase
      .from("user_notifications")
      .select("id")
      .eq("user_id", input.userId)
      .eq("dedupe_key", input.dedupeKey)
      .maybeSingle();

    if (lookupError) {
      console.error(
        "[push] Failed checking notification dedupe:",
        lookupError.message,
      );
      return { sentCount: 0, error: lookupError.message };
    }

    if (existing) {
      return { sentCount: 0, skippedDuplicate: true };
    }
  }

  const category: NotificationCategory = input.category ?? "system";
  const targetUrl = input.url ?? "/dashboard";

  const { error: insertError } = await supabase
    .from("user_notifications")
    .insert({
      user_id: input.userId,
      title: input.title,
      body: input.body,
      category,
      url: targetUrl,
      dedupe_key: input.dedupeKey ?? null,
    });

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

  // 2. Send Web Push payload to all subscribed devices (Lock Screen)
  if (!ensureVapidConfigured()) {
    return { sentCount: 0 };
  }

  const { data: subscriptions, error: subsError } = await supabase
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", input.userId);

  if (subsError || !subscriptions || subscriptions.length === 0) {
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

  return { sentCount };
}
