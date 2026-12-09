"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Database,
  KeyRound,
  Loader2,
  LogOut,
  Timer,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { StudentSettingsData } from "@/lib/constants/settings";
import { createClient } from "@/lib/supabase/client";
import { cleanupBrowserPushBeforeSignOut } from "@/components/layout/push-notifications-context";
import type { SettingsBanner, SettingsTabId } from "./settings-shared";
import { ProfileSettingsTab } from "./profile-settings-tab";
import { StudyFocusTab } from "./study-focus-tab";
import { ScheduleAlertsTab } from "./schedule-alerts-tab";
import { SecurityCredentialsTab } from "./security-credentials-tab";
import { AccountSecurityTab } from "./account-security-tab";

export interface SettingsManagerProps {
  profile: StudentSettingsData;
}

export interface SettingsMenuItem {
  id: SettingsTabId;
  group: "workspace" | "security";
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  squircleClass: string;
}

/**
 * Central Settings Registry:
 * Future features ke liye bas yahan ek object aur renderSectionContent mein case add karein.
 */
const SETTINGS_MENU_ITEMS: ReadonlyArray<SettingsMenuItem> = [
  {
    id: "profile",
    group: "workspace",
    label: "Profile & Academic",
    description: "Name, class, school, board & monogram glow",
    icon: User,
    squircleClass:
      "border-violet-400/40 bg-violet-500/20 text-violet-300 shadow-[0_0_16px_rgba(139,92,246,0.3)]",
  },
  {
    id: "study",
    group: "workspace",
    label: "Study & Focus",
    description: "Daily study goal, Pomodoro timer, lockdown & alarm",
    icon: Timer,
    squircleClass:
      "border-cyan-400/40 bg-cyan-500/20 text-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.25)]",
  },
  {
    id: "schedule",
    group: "workspace",
    label: "Schedule & Alerts",
    description: "Exam countdown thresholds & default period slots",
    icon: CalendarClock,
    squircleClass:
      "border-purple-400/40 bg-purple-500/20 text-purple-300 shadow-[0_0_16px_rgba(168,85,247,0.28)]",
  },
  {
    id: "security",
    group: "security",
    label: "Email & Password",
    description: "Reset email address & update login password",
    icon: KeyRound,
    squircleClass:
      "border-emerald-400/40 bg-emerald-500/20 text-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.25)]",
  },
  {
    id: "data",
    group: "security",
    label: "Data & Account",
    description: "Export JSON backup, reset logs & delete account",
    icon: Database,
    squircleClass:
      "border-rose-400/40 bg-rose-500/20 text-rose-300 shadow-[0_0_16px_rgba(244,63,94,0.25)]",
  },
];

const VALID_SECTIONS: ReadonlySet<string> = new Set([
  "profile",
  "study",
  "schedule",
  "security",
  "data",
]);

export function SettingsManager({ profile }: SettingsManagerProps) {
  const router = useRouter();

  const [desktopTab, setDesktopTab] = React.useState<SettingsTabId>("profile");
  const [mobileSection, setMobileSection] =
    React.useState<SettingsTabId | null>(null);
  const [banner, setBanner] = React.useState<SettingsBanner>(null);
  const [isSigningOut, setIsSigningOut] = React.useState(false);

  // Hide global mobile header & bottom nav while /settings is open on mobile
  React.useEffect(() => {
    if (typeof document === "undefined") return;
    document.body.setAttribute("data-settings-fullscreen", "true");
    return () => {
      document.body.removeAttribute("data-settings-fullscreen");
    };
  }, []);

  // Sync mobile drill-down with URL query (?section=...) for phone Back button
  React.useEffect(() => {
    if (typeof window === "undefined") return;

    const readSectionFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const sec = params.get("section");
      if (sec && VALID_SECTIONS.has(sec)) {
        setMobileSection(sec as SettingsTabId);
        setDesktopTab(sec as SettingsTabId);
      } else {
        setMobileSection(null);
      }
    };

    readSectionFromUrl();
    window.addEventListener("popstate", readSectionFromUrl);
    return () => window.removeEventListener("popstate", readSectionFromUrl);
  }, []);

  const openMobileSection = (sectionId: SettingsTabId) => {
    setBanner(null);
    setMobileSection(sectionId);
    setDesktopTab(sectionId);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("section", sectionId);
      window.history.pushState({ section: sectionId }, "", url.toString());
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const closeMobileSection = () => {
    setBanner(null);
    setMobileSection(null);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("section");
      window.history.pushState({}, "", url.toString());
    }
  };

  const handleHubSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await cleanupBrowserPushBeforeSignOut();
      const supabase = createClient();
      await supabase.auth.signOut();
      window.location.assign("/login");
    } catch {
      setIsSigningOut(false);
    }
  };

  const getLivePill = (id: SettingsTabId) => {
    switch (id) {
      case "profile":
        return profile.className?.trim() || "Identity";
      case "study":
        return `${profile.dailyGoalHours.toFixed(1)}h • ${profile.defaultFocusMinutes}m`;
      case "schedule":
        return `${profile.examAlertDays}d • ${profile.defaultPeriodMinutes}m`;
      case "security":
        return "Verified";
      case "data":
        return "JSON • Reset";
    }
  };

  const activeMobileMeta = SETTINGS_MENU_ITEMS.find(
    (item) => item.id === mobileSection,
  );
  const activeDesktopMeta =
    SETTINGS_MENU_ITEMS.find((item) => item.id === desktopTab) ??
    SETTINGS_MENU_ITEMS[0];

  const renderSectionContent = (tabId: SettingsTabId) => {
    switch (tabId) {
      case "profile":
        return <ProfileSettingsTab profile={profile} onBanner={setBanner} />;
      case "study":
        return <StudyFocusTab profile={profile} onBanner={setBanner} />;
      case "schedule":
        return <ScheduleAlertsTab profile={profile} onBanner={setBanner} />;
      case "security":
        return (
          <SecurityCredentialsTab profile={profile} onBanner={setBanner} />
        );
      case "data":
        return <AccountSecurityTab profile={profile} onBanner={setBanner} />;
    }
  };

  const ActiveDesktopIcon = activeDesktopMeta.icon;
  const ActiveMobileIcon = activeMobileMeta?.icon;

  return (
    <div className="studyos-settings-root relative pb-12 lg:pb-8">
      {/* Scoped Layout Rules: Full-Screen Mobile Settings + Side-by-Side Desktop Dual-Sidebar */}
      <style>{`
        @media (max-width: 1023px) {
          body[data-settings-fullscreen="true"] header:not(.studyos-settings-header),
          body[data-settings-fullscreen="true"] nav:not(.studyos-settings-nav),
          body[data-settings-fullscreen="true"] [class*="bottom-0"][class*="fixed"]:not(.studyos-settings-keep) {
            display: none !important;
          }
          body[data-settings-fullscreen="true"] main {
            padding-top: 0.75rem !important;
            padding-bottom: 5.5rem !important;
          }
        }
        @media (min-width: 1024px) {
          .studyos-desktop-settings-shell {
            display: grid;
            grid-template-columns: 272px minmax(0, 1fr);
            gap: 1.5rem;
            align-items: start;
          }
        }
      `}</style>

      {/* Ambient Glowing Orbs Behind Glass Cards */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute left-[8%] top-4 h-56 w-56 rounded-full bg-violet-500/20 blur-[95px]" />
        <div className="absolute right-[12%] top-14 h-60 w-60 rounded-full bg-cyan-500/15 blur-[100px]" />
        <div className="absolute left-[36%] top-[48%] h-64 w-72 rounded-full bg-purple-600/20 blur-[110px]" />
      </div>

      {/* =====================================================================
          1. MOBILE VIEW (< 1024px): Clean Settings Hub + Drill-Down
         ===================================================================== */}
      <div className="lg:hidden">
        {/* Dedicated Personal Mobile Header */}
        <header className="studyos-settings-header sticky top-2 z-30 mb-4 flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0b1022]/88 px-3.5 py-2.5 shadow-[0_14px_34px_rgba(0,0,0,0.65)] backdrop-blur-2xl">
          {mobileSection === null ? (
            <>
              <button
                type="button"
                onClick={() => router.push("/dashboard")}
                aria-label="Back to Dashboard"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 text-xs font-semibold text-slate-200 transition-colors hover:border-violet-400/40 hover:bg-violet-500/15 hover:text-white cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4 text-violet-300" />
                <span>Home</span>
              </button>

              <div className="text-center">
                <h1 className="text-sm font-bold tracking-tight text-white">
                  Settings
                </h1>
                <p className="text-[10px] text-slate-400">StudyOS Workspace</p>
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
                Synced
              </span>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={closeMobileSection}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 text-xs font-semibold text-violet-300 transition-colors hover:bg-white/[0.08] hover:text-white cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Settings</span>
              </button>

              <div className="min-w-0 text-center">
                <h1 className="truncate text-sm font-bold text-white">
                  {activeMobileMeta?.label}
                </h1>
              </div>

              {activeMobileMeta && ActiveMobileIcon ? (
                <div
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border",
                    activeMobileMeta.squircleClass,
                  )}
                >
                  <ActiveMobileIcon className="h-3.5 w-3.5" />
                </div>
              ) : (
                <div aria-hidden="true" className="w-8" />
              )}
            </>
          )}
        </header>

        {/* Global Toast Feedback Banner */}
        {banner && (
          <div
            role={banner.type === "error" ? "alert" : "status"}
            className={cn(
              "glass-card mb-4 flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs",
              banner.type === "error"
                ? "border-rose-400/40 bg-rose-500/10 text-rose-200"
                : "border-emerald-400/40 bg-emerald-500/10 text-emerald-200",
            )}
          >
            <div className="flex items-center gap-2.5">
              {banner.type === "error" ? (
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              )}
              <span>{banner.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {mobileSection === null ? (
          /* MOBILE HUB VIEW */
          <div className="space-y-5 animate-[fadeIn_0.22s_ease-out]">
            {/* Group 1: Workspace & Study */}
            <div className="space-y-2">
              <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Workspace &amp; Study
              </p>
              <section className="glass-card divide-y divide-white/[0.08] overflow-hidden rounded-3xl">
                {SETTINGS_MENU_ITEMS.filter((i) => i.group === "workspace").map(
                  (item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openMobileSection(item.id)}
                        className="flex w-full items-center justify-between gap-3 p-4 text-left transition-colors hover:bg-white/[0.04] active:bg-white/[0.06] cursor-pointer"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className={cn(
                              "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border",
                              item.squircleClass,
                            )}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white">
                              {item.label}
                            </p>
                            <p className="truncate text-xs text-slate-400">
                              {item.description}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <span className="rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-slate-200">
                            {getLivePill(item.id)}
                          </span>
                          <ChevronRight className="h-4 w-4 text-slate-400" />
                        </div>
                      </button>
                    );
                  },
                )}
              </section>
            </div>

            {/* Group 2: Security & Account */}
            <div className="space-y-2">
              <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Security &amp; Data
              </p>
              <section className="glass-card divide-y divide-white/[0.08] overflow-hidden rounded-3xl">
                {SETTINGS_MENU_ITEMS.filter((i) => i.group === "security").map(
                  (item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openMobileSection(item.id)}
                        className="flex w-full items-center justify-between gap-3 p-4 text-left transition-colors hover:bg-white/[0.04] active:bg-white/[0.06] cursor-pointer"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className={cn(
                              "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border",
                              item.squircleClass,
                            )}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white">
                              {item.label}
                            </p>
                            <p className="truncate text-xs text-slate-400">
                              {item.description}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <span
                            className={cn(
                              "rounded-full border px-2.5 py-0.5 text-[10px] font-semibold",
                              item.id === "security"
                                ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
                                : "border-white/10 bg-white/[0.05] font-mono text-slate-200",
                            )}
                          >
                            {getLivePill(item.id)}
                          </span>
                          <ChevronRight className="h-4 w-4 text-slate-400" />
                        </div>
                      </button>
                    );
                  },
                )}
              </section>
            </div>

            {/* Bottom Quick Sign Out Button */}
            <button
              type="button"
              disabled={isSigningOut}
              onClick={handleHubSignOut}
              className="glass-card flex h-12 w-full items-center justify-center gap-2 rounded-2xl border-rose-400/25 bg-rose-500/[0.06] text-xs font-semibold text-rose-300 transition-all hover:bg-rose-500/15 active:scale-[0.99] disabled:opacity-50 cursor-pointer"
            >
              {isSigningOut ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Signing Out...</span>
                </>
              ) : (
                <>
                  <LogOut className="h-4 w-4" />
                  <span>Sign Out of StudyOS</span>
                </>
              )}
            </button>

            <p className="pt-1 text-center text-[11px] font-medium text-slate-500">
              StudyOS Academic Workspace • ©️ copyright by One Tech Work
            </p>
          </div>
        ) : (
          /* MOBILE DRILL-DOWN SUB-PAGE VIEW */
          <div className="animate-[fadeIn_0.22s_ease-out]">
            {renderSectionContent(mobileSection)}
          </div>
        )}
      </div>

      {/* =====================================================================
          2. DESKTOP VIEW (>= 1024px): Secondary Settings Sidebar Next to Main Sidebar
         ===================================================================== */}
      <div className="hidden lg:block">
        <div className="studyos-desktop-settings-shell">
          {/* Secondary Settings Sidebar Panel */}
          <aside className="sticky top-4 space-y-4">
            <div className="glass-card relative overflow-hidden rounded-3xl p-3.5">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-6 top-0 h-[1px] bg-gradient-to-r from-transparent via-violet-300/60 to-transparent"
              />

              {/* Sidebar Header */}
              <div className="mb-3 flex items-center justify-between px-2 pt-1">
                <div>
                  <h1 className="text-base font-bold tracking-tight text-white">
                    Settings
                  </h1>
                  <p className="text-[11px] text-slate-400">
                    Workspace &amp; Security
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
                  Synced
                </span>
              </div>

              {/* Vertical Settings Navigation */}
              <nav
                aria-label="Settings sections"
                className="studyos-settings-nav flex flex-col gap-1.5"
              >
                {SETTINGS_MENU_ITEMS.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = desktopTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setDesktopTab(tab.id);
                        setBanner(null);
                      }}
                      className={cn(
                        "group flex w-full items-center justify-between gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition-all cursor-pointer",
                        isActive
                          ? "border-violet-400/55 bg-gradient-to-r from-violet-600/85 to-purple-600/75 text-white shadow-[0_0_22px_rgba(139,92,246,0.42),inset_0_1px_0_rgba(255,255,255,0.28)]"
                          : "border-transparent text-slate-400 hover:bg-white/[0.06] hover:text-white",
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div
                          className={cn(
                            "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition-colors",
                            isActive
                              ? "border-white/25 bg-white/15 text-white"
                              : tab.squircleClass,
                          )}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold">
                            {tab.label}
                          </p>
                          <p
                            className={cn(
                              "truncate text-[10.5px]",
                              isActive
                                ? "text-violet-100/85"
                                : "text-slate-500",
                            )}
                          >
                            {getLivePill(tab.id)}
                          </p>
                        </div>
                      </div>

                      <ChevronRight
                        className={cn(
                          "h-3.5 w-3.5 shrink-0 transition-transform",
                          isActive
                            ? "translate-x-0.5 text-white"
                            : "text-slate-600 group-hover:text-slate-300",
                        )}
                      />
                    </button>
                  );
                })}
              </nav>
            </div>
          </aside>

          {/* Right Active Settings Content Area */}
          <div className="min-w-0 space-y-5">
            {/* Active Section Header Card */}
            <div className="glass-card flex items-center justify-between gap-4 rounded-3xl px-6 py-4">
              <div className="flex items-center gap-3.5">
                <div
                  className={cn(
                    "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border",
                    activeDesktopMeta.squircleClass,
                  )}
                >
                  <ActiveDesktopIcon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold tracking-tight text-white">
                    {activeDesktopMeta.label}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {activeDesktopMeta.description}
                  </p>
                </div>
              </div>

              <span className="rounded-full border border-violet-400/30 bg-violet-500/10 px-3 py-1 font-mono text-xs font-semibold text-violet-200">
                {getLivePill(desktopTab)}
              </span>
            </div>

            {/* Global Toast Feedback Banner */}
            {banner && (
              <div
                role={banner.type === "error" ? "alert" : "status"}
                className={cn(
                  "glass-card flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs",
                  banner.type === "error"
                    ? "border-rose-400/40 bg-rose-500/10 text-rose-200"
                    : "border-emerald-400/40 bg-emerald-500/10 text-emerald-200",
                )}
              >
                <div className="flex items-center gap-2.5">
                  {banner.type === "error" ? (
                    <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  )}
                  <span>{banner.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setBanner(null)}
                  className="text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Active Tab Form / Cards */}
            {renderSectionContent(desktopTab)}
          </div>
        </div>
      </div>
    </div>
  );
}
