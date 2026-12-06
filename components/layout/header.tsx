"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Search,
  Bell,
  BellRing,
  ChevronDown,
  Settings,
  LogOut,
  Loader2,
  CheckCheck,
  X,
} from "lucide-react";
import type { SubjectColor } from "@/types";
import { cn } from "@/lib/utils";
import { signOutAction } from "@/lib/actions/auth";
import {
  savePushSubscriptionAction,
  markAllNotificationsReadAction,
} from "@/lib/actions/notifications";
import type {
  WorkspaceUser,
  GlobalSearchItem,
  WorkspaceNotificationItem,
} from "./user-context";

export interface HeaderProps {
  user: WorkspaceUser;
  searchItems: GlobalSearchItem[];
  notifications: WorkspaceNotificationItem[];
  onOpenMobileMenu: () => void;
}

const QUICK_PILLS = [
  { label: "Overview", href: "/dashboard" },
  { label: "Tasks", href: "/tasks" },
  { label: "Focus", href: "/focus" },
  { label: "Timetable", href: "/timetable" },
  { label: "Exams", href: "/exams" },
];

const AVATAR_RING_CLASSES: Record<SubjectColor, string> = {
  violet:
    "bg-violet-500/25 border-violet-400/55 text-violet-100 shadow-[0_0_16px_rgba(139,92,246,0.45)]",
  blue: "bg-blue-500/20 border-blue-400/50 text-blue-100 shadow-[0_0_14px_rgba(59,130,246,0.35)]",
  emerald:
    "bg-emerald-500/20 border-emerald-400/50 text-emerald-100 shadow-[0_0_14px_rgba(16,185,129,0.35)]",
  amber:
    "bg-amber-500/20 border-amber-400/50 text-amber-100 shadow-[0_0_14px_rgba(245,158,11,0.35)]",
  rose: "bg-rose-500/20 border-rose-400/50 text-rose-100 shadow-[0_0_14px_rgba(244,63,94,0.35)]",
  cyan: "bg-cyan-500/20 border-cyan-400/50 text-cyan-100 shadow-[0_0_14px_rgba(6,182,212,0.35)]",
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

export function Header({ user, searchItems, notifications }: HeaderProps) {
  const pathname = usePathname();
  const router = useRouter();

  // Search State
  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchFocused, setSearchFocused] = React.useState(false);

  // Notification & Push State
  const [notificationsOpen, setNotificationsOpen] = React.useState(false);
  const [pushEnabled, setPushEnabled] = React.useState(false);
  const [isEnablingPush, setIsEnablingPush] = React.useState(false);
  const [pushStatusText, setPushStatusText] = React.useState<string | null>(
    null,
  );

  // Profile Menu State
  const [profileOpen, setProfileOpen] = React.useState(false);
  const [isPendingSignOut, startSignOutTransition] = React.useTransition();

  const searchRef = React.useRef<HTMLDivElement>(null);
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const notificationRef = React.useRef<HTMLDivElement>(null);
  const profileRef = React.useRef<HTMLDivElement>(null);

  // Register Service Worker & Check Existing Push Subscription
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
        // Ignore SW registration error on unsupported environments
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // Keyboard shortcut Ctrl+K / Cmd+K for search
  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
        setSearchFocused(true);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Outside click handler
  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) {
        setSearchFocused(false);
      }
      if (
        notificationRef.current &&
        !notificationRef.current.contains(target)
      ) {
        setNotificationsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredSearchResults = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return searchItems
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.type.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [searchItems, searchQuery]);

  const unreadCount = React.useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications],
  );

  const handleEnableLockScreenPush = async () => {
    if (isEnablingPush) return;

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
        setPushStatusText(
          "Notification permission blocked. Allow notifications in browser site settings.",
        );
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
        setPushStatusText("Unable to read browser push keys.");
        setIsEnablingPush(false);
        return;
      }

      const saveRes = await savePushSubscriptionAction({
        endpoint: jsonSub.endpoint,
        keys: {
          p256dh: jsonSub.keys.p256dh,
          auth: jsonSub.keys.auth,
        },
        userAgent: navigator.userAgent,
      });

      if (!saveRes.success) {
        setPushStatusText(saveRes.error ?? "Failed to save subscription.");
      } else {
        setPushEnabled(true);
        setPushStatusText("Lock-screen alerts active on this device.");
        router.refresh();
      }
    } catch {
      setPushStatusText(
        "Push setup failed. Ensure HTTPS permission is allowed.",
      );
    } finally {
      setIsEnablingPush(false);
    }
  };

  const handleMarkAllRead = async () => {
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
    AVATAR_RING_CLASSES[user.avatarColor] ?? AVATAR_RING_CLASSES.violet;

  const handleSignOut = () => {
    startSignOutTransition(async () => {
      await signOutAction();
    });
  };

  return (
    <header className="sticky top-0 z-20 hidden lg:block px-8 pt-4">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 rounded-2xl border border-white/[0.1] bg-gradient-to-r from-white/[0.06] via-[#0f172a]/60 to-white/[0.04] px-5 shadow-[0_16px_40px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.14)] backdrop-blur-2xl">
        {/* Left: Frosted Glass Quick-Switch Pill Bar */}
        <nav
          aria-label="Quick module switcher"
          className="flex items-center gap-1 rounded-full border border-white/[0.09] bg-white/[0.03] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
        >
          {QUICK_PILLS.map((pill) => {
            const isActive =
              pathname === pill.href || pathname.startsWith(`${pill.href}/`);

            return (
              <Link
                key={pill.href}
                href={pill.href}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-medium transition-all duration-200",
                  isActive
                    ? "border border-violet-400/50 bg-gradient-to-r from-violet-600/80 to-purple-600/75 text-white font-semibold shadow-[0_0_20px_rgba(139,92,246,0.55),inset_0_1px_0_rgba(255,255,255,0.3)]"
                    : "border border-transparent text-slate-400 hover:bg-white/[0.05] hover:text-white",
                )}
              >
                {pill.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Glass Search Capsule, Circular Lock-Screen Bell & Profile Pill */}
        <div className="flex items-center gap-2.5">
          {/* Frosted Glass Global Search */}
          <div ref={searchRef} className="relative">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3.5 h-3.5 w-3.5 text-violet-300/80" />
              <input
                ref={searchInputRef}
                type="text"
                aria-label="Search subjects, tasks, and exams"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Search workspace..."
                className="h-9 w-52 2xl:w-64 rounded-full border border-white/[0.1] bg-white/[0.04] pl-9 pr-12 text-xs text-white placeholder:text-slate-400 transition-all focus:border-violet-400/60 focus:bg-white/[0.08] focus:shadow-[0_0_20px_rgba(139,92,246,0.3)] focus:outline-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-3 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <span className="pointer-events-none absolute right-2.5 rounded-full border border-white/[0.09] bg-white/[0.05] px-2 py-0.5 font-mono text-[10px] text-slate-400">
                  ⌘K
                </span>
              )}
            </div>

            {searchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute right-0 mt-2.5 w-80 rounded-2xl border border-violet-400/35 bg-[#0f172a]/95 p-2 shadow-[0_22px_50px_rgba(0,0,0,0.7),0_0_28px_rgba(139,92,246,0.22)] backdrop-blur-2xl">
                {filteredSearchResults.length === 0 ? (
                  <p className="px-3 py-4 text-center text-xs text-slate-400">
                    No matches found for &ldquo;{searchQuery.trim()}&rdquo;
                  </p>
                ) : (
                  <ul className="divide-y divide-white/[0.06]">
                    {filteredSearchResults.map((item) => (
                      <li key={`hdr-${item.type}-${item.id}`}>
                        <Link
                          href={item.href}
                          onClick={() => {
                            setSearchFocused(false);
                            setSearchQuery("");
                          }}
                          className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 transition-colors hover:bg-white/[0.07]"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-white">
                              {item.title}
                            </p>
                            <p className="truncate text-[11px] text-slate-400">
                              {item.subtitle}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-md border border-violet-400/30 bg-violet-500/15 px-2 py-0.5 text-[10px] font-medium text-violet-300">
                            {item.type}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Circular Frosted Glass Notification & Lock-Screen Push Button */}
          <div className="relative" ref={notificationRef}>
            <button
              type="button"
              onClick={() => {
                setNotificationsOpen((prev) => !prev);
                setProfileOpen(false);
              }}
              aria-label="Notifications and Lock-Screen Push Alerts"
              aria-expanded={notificationsOpen}
              className={cn(
                "relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.04] text-slate-300 transition-all hover:border-violet-400/50 hover:bg-violet-500/15 hover:text-white hover:shadow-[0_0_18px_rgba(139,92,246,0.35)] cursor-pointer",
                notificationsOpen &&
                  "border-violet-400/50 bg-violet-500/20 text-white shadow-[0_0_20px_rgba(139,92,246,0.4)]",
              )}
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gradient-to-r from-violet-500 to-purple-600 px-1 font-mono text-[10px] font-bold text-white shadow-[0_0_12px_rgba(139,92,246,0.85)]">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            {notificationsOpen && (
              <div className="absolute right-0 mt-2.5 w-96 rounded-2xl border border-violet-400/35 bg-[#0f172a]/95 p-4 shadow-[0_24px_56px_rgba(0,0,0,0.75),0_0_32px_rgba(139,92,246,0.22)] backdrop-blur-2xl">
                <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-white">
                      Notifications &amp; Alerts
                    </span>
                    {unreadCount > 0 && (
                      <span className="rounded-full border border-violet-400/30 bg-violet-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-violet-200">
                        {unreadCount} new
                      </span>
                    )}
                  </div>

                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleMarkAllRead()}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-violet-300 hover:text-white cursor-pointer"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      <span>Mark read</span>
                    </button>
                  )}
                </div>

                {/* Lock-Screen Push Status Card */}
                <div className="mt-3 rounded-xl border border-white/[0.09] bg-white/[0.04] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <BellRing
                        className={cn(
                          "h-4 w-4 shrink-0",
                          pushEnabled
                            ? "text-emerald-400 drop-shadow-[0_0_6px_rgba(52,211,153,0.7)]"
                            : "text-violet-400",
                        )}
                      />
                      <div>
                        <p className="text-xs font-semibold text-white">
                          {pushEnabled
                            ? "Lock-Screen Push Active"
                            : "Enable Lock-Screen Push"}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Get exam, class, task &amp; focus alerts even when
                          closed
                        </p>
                      </div>
                    </div>

                    {!pushEnabled ? (
                      <button
                        type="button"
                        disabled={isEnablingPush}
                        onClick={() => void handleEnableLockScreenPush()}
                        className="shrink-0 rounded-lg bg-gradient-to-r from-violet-600 to-purple-600 px-3 py-1.5 text-[11px] font-semibold text-white shadow-[0_0_16px_rgba(139,92,246,0.5)] hover:from-violet-500 hover:to-purple-500 disabled:opacity-50 cursor-pointer"
                      >
                        {isEnablingPush ? "Enabling..." : "Enable"}
                      </button>
                    ) : (
                      <span className="shrink-0 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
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

                {/* Notification Feed */}
                {notifications.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    All caught up! Exam, task, class &amp; focus alerts will
                    appear here.
                  </p>
                ) : (
                  <ul className="mt-3 max-h-64 divide-y divide-white/[0.06] overflow-y-auto pr-1">
                    {notifications.map((item) => (
                      <li key={item.id}>
                        <Link
                          href={item.url}
                          onClick={() => setNotificationsOpen(false)}
                          className={cn(
                            "block rounded-xl px-2.5 py-2.5 transition-colors hover:bg-white/[0.06]",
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
            )}
          </div>

          {/* Frosted Glass Student Profile Pill */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setNotificationsOpen(false);
              }}
              aria-label="Student profile menu"
              aria-expanded={profileOpen}
              className={cn(
                "flex items-center gap-2.5 rounded-full border border-white/[0.1] bg-white/[0.04] py-1 pl-1.5 pr-3 text-left transition-all hover:border-violet-400/45 hover:bg-white/[0.07] cursor-pointer",
                profileOpen &&
                  "border-violet-400/50 bg-white/[0.08] shadow-[0_0_18px_rgba(139,92,246,0.28)]",
              )}
            >
              <div className="relative shrink-0">
                <div
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-full border text-[11px] font-bold",
                    avatarStyle,
                  )}
                >
                  {initials}
                </div>
                <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full border border-[#0b1020] bg-emerald-400 shadow-[0_0_6px_#34d399]" />
              </div>

              <div className="hidden sm:block max-w-[130px] leading-tight">
                <p className="truncate text-xs font-semibold text-white">
                  {user.fullName}
                </p>
                <p className="truncate text-[10px] text-slate-400">
                  {user.className || "Student"}
                </p>
              </div>

              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 text-slate-400 transition-transform duration-200",
                  profileOpen && "rotate-180 text-violet-300",
                )}
              />
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2.5 w-64 rounded-2xl border border-violet-400/35 bg-[#0f172a]/95 p-2 shadow-[0_24px_56px_rgba(0,0,0,0.75)] backdrop-blur-2xl">
                <div className="border-b border-white/[0.08] px-3 py-2.5">
                  <p className="truncate text-xs font-semibold text-white">
                    {user.fullName}
                  </p>
                  <p className="truncate text-[11px] text-slate-400">
                    {user.email}
                  </p>
                  {user.className && (
                    <span className="mt-1.5 inline-block rounded-full border border-violet-400/30 bg-violet-500/15 px-2 py-0.5 text-[10px] font-medium text-violet-300">
                      {user.className}
                    </span>
                  )}
                </div>

                <div className="mt-1.5 space-y-1">
                  <Link
                    href="/settings"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.07] hover:text-white"
                  >
                    <Settings className="h-3.5 w-3.5 text-violet-400" />
                    <span>Workspace Settings</span>
                  </Link>

                  <button
                    type="button"
                    onClick={handleSignOut}
                    disabled={isPendingSignOut}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-rose-400 transition-colors hover:bg-rose-500/15 disabled:opacity-60 cursor-pointer"
                  >
                    {isPendingSignOut ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <LogOut className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {isPendingSignOut ? "Signing out..." : "Sign Out"}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
