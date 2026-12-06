import * as webpush from "web-push";
import { createClient } from "@/lib/supabase/server";

export interface PushNotificationInput {
  userId: string;
  title: string;
  body: string;
  category?: "focus" | "task" | "exam" | "timetable" | "goal" | "system";
  url?: string;
  dedupeKey?: string;
  tag?: string;
}

let vapidConfigured = false;

function ensureVapidConfigured(): boolean {
  if (vapidConfigured) return true;

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:support@studyos.app";

  if (!publicKey || !privateKey) {
    return false;
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
  return true;
}

export async function dispatchLockScreenNotification(
  input: PushNotificationInput,
): Promise<{ sentCount: number; skippedDuplicate?: boolean }> {
  const supabase = await createClient();

  // 1. Insert into user_notifications (deduplicated if dedupeKey is provided)
  if (input.dedupeKey) {
    const { data: existing } = await supabase
      .from("user_notifications")
      .select("id")
      .eq("user_id", input.userId)
      .eq("dedupe_key", input.dedupeKey)
      .maybeSingle();

    if (existing) {
      return { sentCount: 0, skippedDuplicate: true };
    }
  }

  const { error: insertError } = await supabase
    .from("user_notifications")
    .insert({
      user_id: input.userId,
      title: input.title,
      body: input.body,
      category: input.category ?? "general",
      url: input.url ?? "/dashboard",
      dedupe_key: input.dedupeKey ?? null,
    });

  if (insertError) {
    // Unique constraint hit in race condition
    if (insertError.code === "23505") {
      return { sentCount: 0, skippedDuplicate: true };
    }
  }

  // 2. Send Web Push payload to all subscribed devices (Lock Screen)
  if (!ensureVapidConfigured()) {
    return { sentCount: 0 };
  }

  const { data: subscriptions } = await supabase
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", input.userId);

  if (!subscriptions || subscriptions.length === 0) {
    return { sentCount: 0 };
  }

  const payload = JSON.stringify({
    title: input.title,
    body: input.body,
    url: input.url ?? "/dashboard",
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
        // Remove expired or unsubscribed browser endpoints
        if (statusCode === 404 || statusCode === 410) {
          await supabase.from("push_subscriptions").delete().eq("id", sub.id);
        }
      }
    }),
  );

  return { sentCount };
}
