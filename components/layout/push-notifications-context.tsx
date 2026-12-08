"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
  removePushSubscriptionAction,
  savePushSubscriptionAction,
} from "@/lib/actions/notifications";
import type { WorkspaceNotificationItem } from "./user-context";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function applicationServerKeysMatch(
  existingKey: ArrayBuffer | null | undefined,
  expectedBase64: string | undefined,
): boolean {
  if (!existingKey || !expectedBase64) return true;
  try {
    const expected = urlBase64ToUint8Array(expectedBase64);
    const actual = new Uint8Array(existingKey);
    if (actual.byteLength !== expected.byteLength) return false;
    for (let i = 0; i < actual.byteLength; i += 1) {
      if (actual[i] !== expected[i]) return false;
    }
    return true;
  } catch {
    return true;
  }
}

export async function cleanupBrowserPushBeforeSignOut(): Promise<void> {
  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window)
  ) {
    return;
  }

  const work = (async () => {
    try {
      const registration =
        await navigator.serviceWorker.getRegistration("/sw.js");
      if (!registration) return;
      const existingSub = await registration.pushManager.getSubscription();
      if (!existingSub) return;

      await Promise.allSettled([
        removePushSubscriptionAction(existingSub.endpoint),
        existingSub.unsubscribe(),
      ]);
    } catch {
      // Best-effort cleanup; never block user sign-out
    }
  })();

  await Promise.race([
    work,
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, 1000);
    }),
  ]);
}

export interface PushNotificationsContextValue {
  pushEnabled: boolean;
  isMutatingPush: boolean;
  pushStatusText: string | null;
  notifications: WorkspaceNotificationItem[];
  unreadCount: number;
  enablePush: () => Promise<void>;
  disablePush: () => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllRead: () => Promise<void>;
}

const PushNotificationsContext =
  React.createContext<PushNotificationsContextValue | null>(null);

export function PushNotificationsProvider({
  subscribedEndpoints,
  notifications: serverNotifications,
  children,
}: {
  subscribedEndpoints: string[];
  notifications: WorkspaceNotificationItem[];
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [pushEnabled, setPushEnabled] = React.useState(false);
  const [isMutatingPush, setIsMutatingPush] = React.useState(false);
  const [pushStatusText, setPushStatusText] = React.useState<string | null>(
    null,
  );
  const [optimisticReadIds, setOptimisticReadIds] = React.useState<Set<string>>(
    () => new Set(),
  );

  const justSavedEndpointRef = React.useRef<string | null>(null);
  const justDisabledRef = React.useRef(false);

  const subscribedSet = React.useMemo(
    () => new Set(subscribedEndpoints),
    [subscribedEndpoints],
  );

  React.useEffect(() => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window)
    ) {
      return;
    }

    let active = true;
    void (async () => {
      try {
        const reg = await navigator.serviceWorker.register("/sw.js");
        const existingSub = await reg.pushManager.getSubscription();

        if (!existingSub) {
          if (active) setPushEnabled(false);
          return;
        }

        const expectedKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
        if (
          !applicationServerKeysMatch(
            existingSub.options?.applicationServerKey,
            expectedKey,
          )
        ) {
          // Clear outdated subscription bound to an old VAPID key pair
          await Promise.allSettled([
            removePushSubscriptionAction(existingSub.endpoint),
            existingSub.unsubscribe(),
          ]);
          if (active) {
            justSavedEndpointRef.current = null;
            setPushEnabled(false);
          }
          return;
        }

        const isRegisteredForCurrentUser =
          subscribedSet.has(existingSub.endpoint) ||
          justSavedEndpointRef.current === existingSub.endpoint;

        if (active) {
          setPushEnabled(
            !justDisabledRef.current &&
              Notification.permission === "granted" &&
              isRegisteredForCurrentUser,
          );
        }
      } catch {
        // Ignore SW check failures on restricted environments
      }
    })();

    return () => {
      active = false;
    };
  }, [subscribedSet]);

  const notifications = React.useMemo(() => {
    if (optimisticReadIds.size === 0) return serverNotifications;
    return serverNotifications.map((item) =>
      optimisticReadIds.has(item.id) ? { ...item, isRead: true } : item,
    );
  }, [serverNotifications, optimisticReadIds]);

  const unreadCount = React.useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications],
  );

  const enablePush = React.useCallback(async () => {
    if (isMutatingPush) return;

    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    ) {
      setPushStatusText(
        "This browser does not support push alerts. Open in Chrome/Edge or Add to Home Screen.",
      );
      return;
    }

    const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
    if (!vapidPublicKey) {
      setPushStatusText("Push configuration missing on server.");
      return;
    }

    setPushStatusText(null);
    setIsMutatingPush(true);

    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushStatusText(
          "Notification permission blocked. Allow notifications in browser site settings.",
        );
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      let subscription = await registration.pushManager.getSubscription();
      if (
        subscription &&
        !applicationServerKeysMatch(
          subscription.options?.applicationServerKey,
          vapidPublicKey,
        )
      ) {
        await subscription.unsubscribe().catch(() => false);
        subscription = null;
      }

      if (!subscription) {
        const appServerKey = urlBase64ToUint8Array(vapidPublicKey);
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: appServerKey.buffer as ArrayBuffer,
        });
      }

      const jsonSub = subscription.toJSON();
      if (!jsonSub.endpoint || !jsonSub.keys?.p256dh || !jsonSub.keys?.auth) {
        setPushStatusText("Unable to read device push keys.");
        return;
      }

      let timeZone: string | undefined;
      try {
        timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      } catch {
        timeZone = undefined;
      }

      const saveRes = await savePushSubscriptionAction({
        endpoint: jsonSub.endpoint,
        keys: {
          p256dh: jsonSub.keys.p256dh,
          auth: jsonSub.keys.auth,
        },
        userAgent: navigator.userAgent,
        timezone: timeZone,
      });

      if (!saveRes.success) {
        setPushStatusText(saveRes.error ?? "Failed to enable push.");
        return;
      }

      justDisabledRef.current = false;
      justSavedEndpointRef.current = jsonSub.endpoint;
      setPushEnabled(true);
      setPushStatusText(
        saveRes.serverPushConfigured === false
          ? "Saved device endpoint, but server VAPID private key is missing."
          : "Lock-screen alerts active on this device.",
      );
      router.refresh();
    } catch {
      setPushStatusText(
        "Push setup failed. Ensure HTTPS permission is allowed.",
      );
    } finally {
      setIsMutatingPush(false);
    }
  }, [isMutatingPush, router]);

  const disablePush = React.useCallback(async () => {
    if (isMutatingPush) return;
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window)
    ) {
      return;
    }

    setPushStatusText(null);
    setIsMutatingPush(true);

    try {
      const registration =
        (await navigator.serviceWorker.getRegistration("/sw.js")) ??
        (await navigator.serviceWorker.register("/sw.js"));
      const existingSub = await registration.pushManager.getSubscription();

      if (existingSub) {
        await removePushSubscriptionAction(existingSub.endpoint).catch(
          () => null,
        );
        await existingSub.unsubscribe().catch(() => false);
      }

      justSavedEndpointRef.current = null;
      justDisabledRef.current = true;
      setPushEnabled(false);
      setPushStatusText("Lock-screen alerts turned off on this device.");
      router.refresh();
    } catch {
      setPushStatusText("Unable to disable push notifications cleanly.");
    } finally {
      setIsMutatingPush(false);
    }
  }, [isMutatingPush, router]);

  const markNotificationRead = React.useCallback(
    async (notificationId: string) => {
      if (!notificationId) return;
      setOptimisticReadIds((prev) => {
        if (prev.has(notificationId)) return prev;
        const next = new Set(prev);
        next.add(notificationId);
        return next;
      });
      await markNotificationReadAction(notificationId).catch(() => null);
      router.refresh();
    },
    [router],
  );

  const markAllRead = React.useCallback(async () => {
    const unreadIds = serverNotifications
      .filter((item) => !item.isRead)
      .map((item) => item.id);
    if (unreadIds.length > 0) {
      setOptimisticReadIds((prev) => {
        const next = new Set(prev);
        for (const id of unreadIds) next.add(id);
        return next;
      });
    }
    const res = await markAllNotificationsReadAction().catch(() => ({
      success: false,
    }));
    if (res.success) {
      router.refresh();
    }
  }, [router, serverNotifications]);

  const value = React.useMemo<PushNotificationsContextValue>(
    () => ({
      pushEnabled,
      isMutatingPush,
      pushStatusText,
      notifications,
      unreadCount,
      enablePush,
      disablePush,
      markNotificationRead,
      markAllRead,
    }),
    [
      pushEnabled,
      isMutatingPush,
      pushStatusText,
      notifications,
      unreadCount,
      enablePush,
      disablePush,
      markNotificationRead,
      markAllRead,
    ],
  );

  return (
    <PushNotificationsContext.Provider value={value}>
      {children}
    </PushNotificationsContext.Provider>
  );
}

export function usePushNotifications(): PushNotificationsContextValue {
  const ctx = React.useContext(PushNotificationsContext);
  if (!ctx) {
    throw new Error(
      "usePushNotifications must be used within a PushNotificationsProvider",
    );
  }
  return ctx;
}
