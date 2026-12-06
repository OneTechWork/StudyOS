"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  CheckSquare,
  Timer,
  CalendarDays,
  LayoutGrid,
  BookOpen,
  GraduationCap,
  BarChart3,
  Settings,
  X,
  Sparkles,
} from "lucide-react";
import type { SubjectColor } from "@/types";
import { cn } from "@/lib/utils";
import type { WorkspaceUser } from "./user-context";

interface DockTabItem {
  id: string;
  label: string;
  href?: string;
  icon: React.ComponentType<{ className?: string }>;
}

const DOCK_TABS: DockTabItem[] = [
  {
    id: "overview",
    label: "Overview",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    id: "tasks",
    label: "Tasks",
    href: "/tasks",
    icon: CheckSquare,
  },
  {
    id: "focus",
    label: "Focus",
    href: "/focus",
    icon: Timer,
  },
  {
    id: "timetable",
    label: "Schedule",
    href: "/timetable",
    icon: CalendarDays,
  },
  {
    id: "more",
    label: "More",
    icon: LayoutGrid,
  },
];

const MORE_MODULES = [
  {
    label: "Subjects",
    subtitle: "Courses & weekly targets",
    href: "/subjects",
    icon: BookOpen,
    badgeClass: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  },
  {
    label: "Exams",
    subtitle: "Countdowns & hall rooms",
    href: "/exams",
    icon: GraduationCap,
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  {
    label: "Analytics",
    subtitle: "Study trends & streaks",
    href: "/analytics",
    icon: BarChart3,
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  {
    label: "Settings",
    subtitle: "Profile, timer & alerts",
    href: "/settings",
    icon: Settings,
    badgeClass: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  },
];

const ACCENT_HEX: Record<SubjectColor, { accent: string; ripple: string }> = {
  violet: { accent: "#a78bfa", ripple: "rgba(167, 139, 250, 0.45)" },
  blue: { accent: "#60a5fa", ripple: "rgba(96, 165, 250, 0.45)" },
  emerald: { accent: "#34d399", ripple: "rgba(52, 211, 153, 0.45)" },
  amber: { accent: "#fbbf24", ripple: "rgba(251, 191, 36, 0.45)" },
  rose: { accent: "#fb7185", ripple: "rgba(251, 113, 133, 0.45)" },
  cyan: { accent: "#22d3ee", ripple: "rgba(34, 211, 238, 0.45)" },
};

function replayAnimation(el: HTMLElement | null, className: string) {
  if (!el) return;
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
}

export interface MobileLiquidDockProps {
  user: WorkspaceUser;
}

export function MobileLiquidDock({ user }: MobileLiquidDockProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [moreSheetOpen, setMoreSheetOpen] = React.useState(false);

  const dockRef = React.useRef<HTMLDivElement>(null);
  const waveRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const bubbleRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const tabRefs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const iconBoxRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const rippleRefs = React.useRef<(HTMLSpanElement | null)[]>([]);

  const activeIndex = React.useMemo(() => {
    if (moreSheetOpen) return 4;
    if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
      return 0;
    }
    if (pathname === "/tasks" || pathname.startsWith("/tasks/")) {
      return 1;
    }
    if (pathname === "/focus" || pathname.startsWith("/focus/")) {
      return 2;
    }
    if (pathname === "/timetable" || pathname.startsWith("/timetable/")) {
      return 3;
    }
    return 4;
  }, [pathname, moreSheetOpen]);

  const accentPalette = ACCENT_HEX[user.avatarColor] ?? ACCENT_HEX.violet;

  const triggerLiquidBurst = (index: number) => {
    replayAnimation(dockRef.current, "squish");
    replayAnimation(waveRefs.current[index] ?? null, "burst");
    replayAnimation(bubbleRefs.current[index] ?? null, "burst");
    replayAnimation(iconBoxRefs.current[index] ?? null, "burst");
    replayAnimation(rippleRefs.current[index] ?? null, "expand");

    if (index > 0) {
      replayAnimation(tabRefs.current[index - 1] ?? null, "recoil-left");
    }
    if (index < DOCK_TABS.length - 1) {
      replayAnimation(tabRefs.current[index + 1] ?? null, "recoil-right");
    }
  };

  const handleTabPress = (tab: DockTabItem, index: number) => {
    triggerLiquidBurst(index);

    if (tab.id === "more") {
      setMoreSheetOpen((prev) => !prev);
      return;
    }

    setMoreSheetOpen(false);
    if (tab.href && pathname !== tab.href) {
      router.push(tab.href);
    }
  };

  return (
    <>
      {/* More Workspace Modules Bottom Sheet (Mobile Only) */}
      {moreSheetOpen && (
        <div
          className="fixed inset-0 z-30 flex items-end justify-center lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace modules"
        >
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            onClick={() => setMoreSheetOpen(false)}
            aria-hidden="true"
          />

          <div className="relative z-10 mb-24 w-[min(390px,calc(100vw-24px))] rounded-3xl border border-border-strong bg-surface/95 p-4 shadow-2xl backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-violet-400" />
                <div>
                  <p className="text-xs font-semibold text-primary">
                    Workspace Modules
                  </p>
                  <p className="text-[11px] text-secondary">
                    Jump to any StudyOS tool
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMoreSheetOpen(false)}
                aria-label="Close modules menu"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-canvas text-secondary hover:text-primary cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {MORE_MODULES.map((mod) => {
                const Icon = mod.icon;
                const isCurrent =
                  pathname === mod.href || pathname.startsWith(`${mod.href}/`);

                return (
                  <Link
                    key={mod.href}
                    href={mod.href}
                    onClick={() => setMoreSheetOpen(false)}
                    className={cn(
                      "flex flex-col justify-between rounded-2xl border p-3 transition-all active:scale-[0.98]",
                      isCurrent
                        ? "border-accent/50 bg-accent/15"
                        : "border-border bg-canvas/70 hover:bg-surface-hover",
                    )}
                  >
                    <div
                      className={cn(
                        "inline-flex h-8 w-8 items-center justify-center rounded-xl border",
                        mod.badgeClass,
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="mt-2.5">
                      <p className="text-xs font-semibold text-primary">
                        {mod.label}
                      </p>
                      <p className="mt-0.5 text-[10px] leading-tight text-secondary">
                        {mod.subtitle}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SVG Gooey Meta-ball Filter */}
      <svg className="liquid-goo-filter lg:hidden" aria-hidden="true">
        <defs>
          <filter id="studyos-goo">
            <feGaussianBlur
              in="SourceGraphic"
              stdDeviation="14"
              result="blur"
            />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 32 -13"
              result="goo"
            />
            <feBlend in="SourceGraphic" in2="goo" />
          </filter>
        </defs>
      </svg>

      {/* Fixed Bottom Liquid Dock (Mobile Only) */}
      <nav
        aria-label="Mobile liquid navigation dock"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
        className="fixed bottom-3.5 left-1/2 z-40 -translate-x-1/2 lg:hidden"
      >
        <div
          ref={dockRef}
          style={
            {
              "--dock-accent": accentPalette.accent,
              "--dock-ripple": accentPalette.ripple,
            } as React.CSSProperties
          }
          className="liquid-dock"
        >
          {/* Liquid Gooey Canvas Layer */}
          <div className="liquid-goo-layer" aria-hidden="true">
            <div className="liquid-dock-base" />
            {DOCK_TABS.map((tab, i) => (
              <React.Fragment key={`goo-${tab.id}`}>
                <div
                  ref={(el) => {
                    waveRefs.current[i] = el;
                  }}
                  style={{ left: `calc(${10 + i * 20}% - 26px)` }}
                  className="liquid-wave"
                />
                <div
                  ref={(el) => {
                    bubbleRefs.current[i] = el;
                  }}
                  style={{ left: `calc(${10 + i * 20}% - 27px)` }}
                  className="liquid-bubble"
                />
              </React.Fragment>
            ))}
          </div>

          {/* Interactive Tabs Layer */}
          <div className="liquid-icons-layer">
            {DOCK_TABS.map((tab, i) => {
              const Icon = tab.icon;
              const isActive = activeIndex === i;

              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[i] = el;
                  }}
                  type="button"
                  aria-label={tab.label}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => handleTabPress(tab, i)}
                  className={cn("liquid-tab", isActive && "active")}
                >
                  <div
                    ref={(el) => {
                      iconBoxRefs.current[i] = el;
                    }}
                    className="liquid-icon-box"
                  >
                    <Icon className="h-[21px] w-[21px]" />
                  </div>
                  <span className="liquid-tooltip">{tab.label}</span>
                  <span
                    ref={(el) => {
                      rippleRefs.current[i] = el;
                    }}
                    className="liquid-ripple"
                  />
                  <span className="liquid-dot" />
                </button>
              );
            })}
          </div>
        </div>
      </nav>
    </>
  );
}
