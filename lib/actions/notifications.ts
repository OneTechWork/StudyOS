"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { tryCreateAdminClient } from "@/lib/supabase/admin";
import { getServerRequestTimeZone } from "@/lib/timezone-server";
import { isValidTimeZone, resolveSafeTimeZone } from "@/lib/date-utils";
import {
  dispatchLockScreenNotification,
  isWebPushConfigured,
} from "@/lib/push/send-push";
import { syncSmartRemindersForUser } from "@/lib/push/sync-reminders";

export interface PushSubscriptionPayload {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
  timezone?: string;
}

export async function savePushSubscriptionAction(
  sub: PushSubscriptionPayload,
): Promise<{
  success: boolean;
  error?: string;
  serverPushConfigured?: boolean;
}> {
  if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) {
    return { success: false, error: "Invalid browser push subscription." };
  }

  try {
    const parsedUrl = new URL(sub.endpoint);
    if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
      return { success: false, error: "Unsupported push endpoint protocol." };
    }
  } catch {
    return { success: false, error: "Malformed push subscription endpoint." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { success: false, error: "Session expired. Please sign in again." };
  }

  const cookieTz = await getServerRequestTimeZone().catch(() => "UTC");
  const safeTimezone = resolveSafeTimeZone(
    isValidTimeZone(sub.timezone) ? sub.timezone : cookieTz,
  );

  // Use service role client when available so a shared browser profile's
  // existing push endpoint cleanly transfers ownership on sign-in.
  const writerClient = tryCreateAdminClient() ?? supabase;

  const { error } = await writerClient.from("push_subscriptions").upsert(
    {
      user_id: user.id,
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
      user_agent: sub.userAgent ?? null,
      timezone: safeTimezone,
    },
    { onConflict: "endpoint" },
  );

  if (error) {
    return {
      success: false,
      error: "Failed to save lock-screen notification subscription.",
    };
  }

  // Keep user's profile timezone synced for background cron reminders
  await supabase
    .from("profiles")
    .update({ timezone: safeTimezone })
    .eq("id", user.id);

  const serverPushConfigured = isWebPushConfigured();
  if (serverPushConfigured) {
    try {
      await dispatchLockScreenNotification({
        client: writerClient,
        userId: user.id,
        title: "Lock-Screen Alerts Enabled",
        body: "StudyOS will now deliver focus, class, task, and exam alerts directly to your device.",
        category: "system",
        url: "/dashboard",
        tag: `studyos-welcome-${user.id}`,
      });

      // Immediately push any pending today reminders that existed in the feed
      // before the user enabled browser push on this device.
      await syncSmartRemindersForUser(user.id, {
        client: writerClient,
        timeZone: safeTimezone,
      }).catch(() => null);
    } catch {
      // Non-fatal: subscription is persisted even if immediate welcome push fails
    }
  }

  revalidatePath("/", "layout");
  return { success: true, serverPushConfigured };
}

export async function removePushSubscriptionAction(
  endpoint: string,
): Promise<{ success: boolean; error?: string }> {
  if (!endpoint) {
    return { success: false, error: "Missing push endpoint." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Session expired." };
  }

  const { error } = await supabase
    .from("push_subscriptions")
    .delete()
    .eq("user_id", user.id)
    .eq("endpoint", endpoint);

  if (error) {
    return { success: false, error: "Unable to disable push subscription." };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

export async function markNotificationReadAction(
  notificationId: string,
): Promise<{ success: boolean; error?: string }> {
  if (!notificationId) {
    return { success: false, error: "Invalid notification identifier." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { success: false, error: "Not authenticated." };

  const { error } = await supabase
    .from("user_notifications")
    .update({ is_read: true })
    .eq("id", notificationId)
    .eq("user_id", user.id)
    .eq("is_read", false);

  if (error) {
    return { success: false, error: "Unable to mark notification as read." };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

export async function markAllNotificationsReadAction(): Promise<{
  success: boolean;
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { success: false, error: "Not authenticated." };

  const { error } = await supabase
    .from("user_notifications")
    .update({ is_read: true })
    .eq("user_id", user.id)
    .eq("is_read", false);

  if (error) {
    return {
      success: false,
      error: "Unable to mark notifications as read.",
    };
  }

  revalidatePath("/", "layout");
  return { success: true };
}
