"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { dispatchLockScreenNotification } from "@/lib/push/send-push";

export interface PushSubscriptionPayload {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
}

export async function savePushSubscriptionAction(
  sub: PushSubscriptionPayload,
): Promise<{ success: boolean; error?: string }> {
  if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) {
    return { success: false, error: "Invalid browser push subscription." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { success: false, error: "Session expired. Please sign in again." };
  }

  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      user_id: user.id,
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
      user_agent: sub.userAgent ?? null,
    },
    { onConflict: "endpoint" },
  );

  if (error) {
    return {
      success: false,
      error: "Failed to save lock-screen notification subscription.",
    };
  }

  await dispatchLockScreenNotification({
    userId: user.id,
    title: "Lock-Screen Alerts Enabled",
    body: "StudyOS will now deliver focus, class, task, and exam alerts directly to your device.",
    category: "system",
    url: "/dashboard",
  });

  revalidatePath("/", "layout");
  return { success: true };
}

export async function removePushSubscriptionAction(
  endpoint: string,
): Promise<{ success: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user && endpoint) {
    await supabase
      .from("push_subscriptions")
      .delete()
      .eq("user_id", user.id)
      .eq("endpoint", endpoint);
  }

  revalidatePath("/", "layout");
  return { success: true };
}

export async function markAllNotificationsReadAction(): Promise<{
  success: boolean;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { success: false };

  await supabase
    .from("user_notifications")
    .update({ is_read: true })
    .eq("user_id", user.id)
    .eq("is_read", false);

  revalidatePath("/", "layout");
  return { success: true };
}
