"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Search,
  Bell,
  BellRing,
  CheckCheck,
  X,
  ArrowUpRight,
} from "lucide-react";
import type { SubjectColor } from "@/types";
import { cn } from "@/lib/utils";
import {
  savePushSubscriptionAction,
  markAllNotificationsReadAction,
} from "@/lib/actions/notifications";
import { getNavItemByPath } from "./nav-config";
import type {
  WorkspaceUser,
  GlobalSearchItem,
  WorkspaceNotificationItem,
} from "./user-context";

export interface MobileHeaderProps {
  user: WorkspaceUser;
  searchItems: GlobalSearchItem[];
  notifications: WorkspaceNotificationItem[];
}

const AVATAR_GLOW_CLASSES: Record<SubjectColor, string> = {
  violet:
    "border-violet-300/50 bg-gradient-to-br from-violet-500/35 to-purple-600/25 text-violet-100 shadow-[0_0_16px_rgba(139,92,246,0.48)]",
  blue: "border-sky-300/50 bg-gradient-to-br from-sky-500/35 to-blue-600/25 text-sky-100 shadow-[0_0_16px_rgba(56,189,248,0.42)]",
  emerald:
    "border-emerald-300/50 bg-gradient-to-br from-emerald-400/30 to-teal-500/20 text-emerald-100 shadow-[0_0_16px_rgba(52,211,153,0.42)]",
  amber:
    "border-amber-300/50 bg-gradient-to-br from-amber-400/30 to-orange-500/20 text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.42)]",
  rose: "border-pink-300/50 bg-gradient-to-br from-pink-500/35 to-rose-500/20 text-pink-100 shadow-[0_0_16px_rgba(236,72,153,0.45)]",
  cyan: "border-cyan-300/50 bg-gradient-to-br from-cyan-400/30 to-teal-500/20 text-cyan-100 shadow-[0_0_16px_rgba(34,211,238,0.45)]",
};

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

export function MobileHeader({
  user,
  searchItems,
  notifications,
}: MobileHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const currentNav = getNavItemByPath(pathname);

  const [searchOpen, setSearchOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");

  const [alertsOpen, setAlertsOpen] = React.useState(false);
  const [pushEnabled, setPushEnabled] = React.useState(false);
  const [isEnablingPush, setIsEnablingPush] = React.useState(false);
  const [pushStatusText, setPushStatusText] = React.useState<string | null>(
    null,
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
        if (active && existingSub && Notification.permission === "granted") {
          setPushEnabled(true);
        }
      } catch {
        // Ignore SW check error
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const filteredResults = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return searchItems.slice(0, 6);
    return searchItems
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.type.toLowerCase().includes(q),
      )
      .slice(0, 10);
  }, [searchItems, searchQuery]);

  const unreadCount = React.useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications],
  );

  const handleEnablePush = async () => {
    if (isEnablingPush) return;

    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    ) {
      setPushStatusText("Add StudyOS to Home Screen to enable push alerts.");
      return;
    }

    const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidPublicKey) {
      setPushStatusText("Push configuration missing on server.");
      return;
    }

    setPushStatusText(null);
    setIsEnablingPush(true);

    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushStatusText("Allow notifications in browser settings first.");
        setIsEnablingPush(false);
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      let subscription = await registration.pushManager.getSubscription();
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
        setIsEnablingPush(false);
        return;
      }

      const res = await savePushSubscriptionAction({
        endpoint: jsonSub.endpoint,
        keys: {
          p256dh: jsonSub.keys.p256dh,
          auth: jsonSub.keys.auth,
        },
        userAgent: navigator.userAgent,
      });

      if (!res.success) {
        setPushStatusText(res.error ?? "Failed to enable push.");
      } else {
        setPushEnabled(true);
        setPushStatusText("Lock-screen alerts active on this phone!");
        router.refresh();
      }
    } catch {
      setPushStatusText("Push setup requires HTTPS (live domain).");
    } finally {
      setIsEnablingPush(false);
    }
  };

  const handleMarkRead = async () => {
    await markAllNotificationsReadAction();
    router.refresh();
  };

  const initials =
    user.fullName
      .split(" ")
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "ST";

  const avatarStyle =
    AVATAR_GLOW_CLASSES[user.avatarColor] ?? AVATAR_GLOW_CLASSES.violet;

  return (
    <>
      <header className="fixed top-0 inset-x-0 z-30 px-3 pt-3 lg:hidden">
        <div className="flex h-16 items-center justify-between gap-2.5 rounded-2xl border border-white/[0.1] bg-gradient-to-r from-white/[0.06] via-[#0f172a]/75 to-white/[0.04] px-4 shadow-[0_14px_34px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.14)] backdrop-blur-2xl">
          {/* Left: Glowing Purple App Emblem + Dynamic Page Title */}
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/dashboard"
              aria-label="StudyOS Home"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-300/45 bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-600 text-white shadow-[0_0_20px_rgba(139,92,246,0.55),inset_0_1px_1px_rgba(255,255,255,0.35)] active:scale-95 transition-transform"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="h-4.5 w-4.5"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                <path d="M9 7h6" />
                <path d="M9 11h4" />
              </svg>
            </Link>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-violet-300">
                  StudyOS
                </span>
                {user.className && (
                  <>
                    <span className="text-[10px] text-slate-500">•</span>
                    <span className="truncate text-[10px] font-medium text-slate-400">
                      {user.className}
                    </span>
                  </>
                )}
              </div>
              <h1 className="truncate text-base font-bold tracking-tight text-white leading-tight">
                {currentNav.label}
              </h1>
            </div>
          </div>

          {/* Right: Circular Glass Search, Lock-Screen Bell & Glowing Monogram Avatar */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSearchOpen(true);
                setAlertsOpen(false);
              }}
              aria-label="Search workspace"
              className="inline-flex h-9.5 w-9.5 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.04] text-slate-300 active:scale-95 transition-all hover:border-violet-400/50 hover:bg-violet-500/15 hover:text-white cursor-pointer"
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setAlertsOpen(true);
                setSearchOpen(false);
              }}
              aria-label="Notifications and Lock-Screen Push"
              className="relative inline-flex h-9.5 w-9.5 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.04] text-slate-300 active:scale-95 transition-all hover:border-violet-400/50 hover:bg-violet-500/15 hover:text-white cursor-pointer"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gradient-to-r from-violet-500 to-purple-600 px-1 font-mono text-[9px] font-bold text-white shadow-[0_0_10px_rgba(139,92,246,0.85)]">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            <Link
              href="/settings"
              aria-label="Profile and Settings"
              className={cn(
                "relative flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-full border text-xs font-bold active:scale-95 transition-transform",
                avatarStyle,
              )}
            >
              {initials}
              <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full border border-[#0b1020] bg-emerald-400 shadow-[0_0_6px_#34d399]" />
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile Frosted Glass Instant Search Overlay */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-[#060913]/92 backdrop-blur-2xl lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Search StudyOS"
        >
          {/* Ambient Glow Orbs */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
          >
            <div className="absolute left-6 top-16 h-48 w-48 rounded-full bg-violet-600/25 blur-[90px]" />
            <div className="absolute right-6 bottom-20 h-48 w-48 rounded-full bg-cyan-500/20 blur-[90px]" />
          </div>

          <div className="flex items-center gap-2.5 border-b border-white/[0.08] px-4 py-3.5">
            <div className="relative flex flex-1 items-center">
              <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-violet-300" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search subjects, tasks, exams..."
                className="h-10 w-full rounded-full border border-white/[0.12] bg-white/[0.05] pl-10 pr-9 text-sm text-white placeholder:text-slate-400 backdrop-blur-md focus:border-violet-400/60 focus:bg-white/[0.08] focus:shadow-[0_0_20px_rgba(139,92,246,0.3)] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-3 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setSearchQuery("");
              }}
              className="rounded-full border border-white/[0.1] bg-white/[0.05] px-3.5 py-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {searchQuery.trim() ? "Matching Results" : "Quick Jump"}
            </p>

            {filteredResults.length === 0 ? (
              <p className="py-12 text-center text-xs text-slate-400">
                No matches found for &ldquo;{searchQuery.trim()}&rdquo;
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {filteredResults.map((item) => (
                  <li key={`${item.type}-${item.id}`}>
                    <Link
                      href={item.href}
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery("");
                      }}
                      className="glass-subcard flex items-center justify-between gap-3 rounded-2xl p-3.5 active:scale-[0.99] transition-all hover:border-violet-400/40"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-white">
                          {item.title}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-400">
                          {item.subtitle}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-violet-200">
                          {item.type}
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Mobile Frosted Glass Notifications & Lock-Screen Push Sheet */}
      {alertsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Notifications and alerts"
        >
          <div
            className="fixed inset-0 bg-[#040711]/75 backdrop-blur-md"
            onClick={() => setAlertsOpen(false)}
            aria-hidden="true"
          />

          <div className="glass-card relative z-10 max-h-[82vh] w-full rounded-t-3xl border-t border-violet-400/35 bg-[#0c1222]/95 p-5 shadow-[0_-20px_60px_rgba(0,0,0,0.85),0_0_36px_rgba(139,92,246,0.22)] backdrop-blur-2xl">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />

            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-white">
                  Alerts &amp; Lock-Screen Push
                </span>
                {unreadCount > 0 && (
                  <span className="rounded-full border border-violet-400/35 bg-violet-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-violet-200">
                    {unreadCount} new
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleMarkRead()}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-violet-300 hover:text-white cursor-pointer"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    <span>Read all</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAlertsOpen(false)}
                  aria-label="Close notifications"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.05] text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Lock-Screen Push Activation Card */}
            <div className="glass-subcard mt-3 rounded-2xl p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <BellRing
                    className={cn(
                      "h-4 w-4 shrink-0",
                      pushEnabled
                        ? "text-emerald-400 drop-shadow-[0_0_6px_rgba(52,211,153,0.7)]"
                        : "text-violet-300",
                    )}
                  />
                  <div>
                    <p className="text-xs font-semibold text-white">
                      {pushEnabled
                        ? "Lock-Screen Push Active"
                        : "Enable Lock-Screen Push"}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Receive exam, class &amp; task alerts on lock screen
                    </p>
                  </div>
                </div>

                {!pushEnabled ? (
                  <button
                    type="button"
                    disabled={isEnablingPush}
                    onClick={() => void handleEnablePush()}
                    className="shrink-0 rounded-xl border border-violet-300/45 bg-gradient-to-r from-violet-600 to-purple-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_0_18px_rgba(139,92,246,0.5)] disabled:opacity-50 cursor-pointer"
                  >
                    {isEnablingPush ? "Enabling..." : "Enable"}
                  </button>
                ) : (
                  <span className="shrink-0 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-300">
                    Active
                  </span>
                )}
              </div>

              {pushStatusText && (
                <p className="mt-2 text-[11px] text-violet-300">
                  {pushStatusText}
                </p>
              )}
            </div>

            {/* Alerts Feed */}
            <div className="mt-3 max-h-[45vh] overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  All caught up! Academic alerts will appear here.
                </p>
              ) : (
                <ul className="divide-y divide-white/[0.06]">
                  {notifications.map((item) => (
                    <li key={item.id}>
                      <Link
                        href={item.url}
                        onClick={() => setAlertsOpen(false)}
                        className={cn(
                          "block rounded-xl px-3 py-3 transition-colors hover:bg-white/[0.06]",
                          !item.isRead && "bg-violet-500/[0.08]",
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-white">
                            {item.title}
                          </p>
                          {!item.isRead && (
                            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-violet-400 shadow-[0_0_8px_#a78bfa]" />
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
                          {item.body}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
