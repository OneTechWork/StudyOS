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
  Layers,
  BarChart3,
  Settings,
  ChevronRight,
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

interface MoreModuleItem {
  label: string;
  subtitle: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  squircleClass: string;
  fullWidth?: boolean;
}

const MORE_MODULES: ReadonlyArray<MoreModuleItem> = [
  {
    label: "Subjects",
    subtitle: "Courses & weekly targets",
    href: "/subjects",
    icon: BookOpen,
    squircleClass:
      "border-violet-400/40 bg-violet-500/20 text-violet-300 shadow-[0_0_16px_rgba(139,92,246,0.32)]",
  },
  {
    label: "Exams",
    subtitle: "Countdowns & hall rooms",
    href: "/exams",
    icon: GraduationCap,
    squircleClass:
      "border-amber-400/40 bg-amber-500/20 text-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.28)]",
  },
  {
    label: "Study Vault",
    subtitle: "Notes, PDFs & resources",
    href: "/vault",
    icon: Layers,
    squircleClass:
      "border-cyan-400/40 bg-cyan-500/20 text-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.3)]",
  },
  {
    label: "Analytics",
    subtitle: "Study trends & streaks",
    href: "/analytics",
    icon: BarChart3,
    squircleClass:
      "border-emerald-400/40 bg-emerald-500/20 text-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.28)]",
  },
  {
    label: "Settings",
    subtitle: "Profile, timer, alerts & account",
    href: "/settings",
    icon: Settings,
    squircleClass:
      "border-purple-400/40 bg-purple-500/20 text-purple-300 shadow-[0_0_16px_rgba(168,85,247,0.3)]",
    fullWidth: true,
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

  React.useEffect(() => {
    if (!moreSheetOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMoreSheetOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [moreSheetOpen]);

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
      <style>{`
        @keyframes studyosDrawerRise {
          from {
            opacity: 0;
            transform: translateY(18px) scale(0.97);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .studyos-drawer-rise {
          animation: studyosDrawerRise 0.25s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `}</style>

      {/* More Workspace Modules Frosted Glass Drawer (Mobile Only) */}
      {moreSheetOpen && (
        <div
          className="fixed inset-0 z-30 flex items-end justify-center lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace modules"
        >
          {/* Ambient Blurred Backdrop */}
          <div
            className="fixed inset-0 bg-[#050812]/72 backdrop-blur-md transition-opacity"
            onClick={() => setMoreSheetOpen(false)}
            aria-hidden="true"
          />

          {/* Outer Luminous Gradient Rim */}
          <div className="studyos-drawer-rise relative z-10 mb-24 w-[min(396px,calc(100vw-24px))] rounded-[28px] bg-gradient-to-b from-violet-400/55 via-purple-500/25 to-cyan-400/25 p-[1.5px] shadow-[0_26px_65px_-12px_rgba(0,0,0,0.92),0_0_48px_-10px_rgba(139,92,246,0.45)]">
            <div className="relative overflow-hidden rounded-[26.5px] bg-[#0a0e1d]/92 p-4 backdrop-blur-2xl">
              {/* Top Luminous Hairline */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-8 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-violet-300 to-transparent opacity-85"
              />

              {/* Subtle Ambient Corner Orbs */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-violet-600/25 blur-2xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-10 -left-10 h-28 w-28 rounded-full bg-cyan-500/20 blur-2xl"
              />

              {/* Drawer Header */}
              <div className="relative flex items-center justify-between border-b border-white/[0.08] pb-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-violet-400/40 bg-violet-500/20 text-violet-300 shadow-[0_0_16px_rgba(139,92,246,0.35)]">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold tracking-tight text-white">
                      Workspace Modules
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Jump to any StudyOS tool
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setMoreSheetOpen(false)}
                  aria-label="Close modules menu"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-slate-300 transition-colors hover:border-violet-400/45 hover:bg-violet-500/15 hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Frosted Glass Module Cards Grid */}
              <div className="relative mt-3.5 grid grid-cols-2 gap-2.5">
                {MORE_MODULES.map((mod) => {
                  const Icon = mod.icon;
                  const isCurrent =
                    pathname === mod.href ||
                    pathname.startsWith(`${mod.href}/`);

                  return (
                    <Link
                      key={mod.href}
                      href={mod.href}
                      onClick={() => setMoreSheetOpen(false)}
                      className={cn(
                        "group relative flex transition-all active:scale-[0.98]",
                        mod.fullWidth
                          ? "col-span-2 items-center justify-between rounded-2xl border px-3.5 py-3"
                          : "flex-col justify-between rounded-2xl border p-3.5",
                        isCurrent
                          ? "border-violet-400/60 bg-gradient-to-br from-violet-600/35 via-purple-600/25 to-indigo-600/20 shadow-[0_0_24px_rgba(139,92,246,0.35),inset_0_1px_0_rgba(255,255,255,0.2)]"
                          : "border-white/[0.08] bg-white/[0.035] hover:border-violet-400/40 hover:bg-violet-500/[0.08]",
                      )}
                    >
                      {mod.fullWidth ? (
                        <>
                          <div className="flex min-w-0 items-center gap-3">
                            <div
                              className={cn(
                                "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border",
                                mod.squircleClass,
                              )}
                            >
                              <Icon className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white">
                                {mod.label}
                              </p>
                              <p className="truncate text-[10.5px] text-slate-400">
                                {mod.subtitle}
                              </p>
                            </div>
                          </div>

                          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
                        </>
                      ) : (
                        <>
                          <div className="flex items-center justify-between">
                            <div
                              className={cn(
                                "inline-flex h-9 w-9 items-center justify-center rounded-xl border",
                                mod.squircleClass,
                              )}
                            >
                              <Icon className="h-4 w-4" />
                            </div>

                            {isCurrent && (
                              <span className="h-2 w-2 rounded-full bg-violet-400 shadow-[0_0_8px_#a78bfa]" />
                            )}
                          </div>

                          <div className="mt-3">
                            <p className="text-xs font-bold text-white">
                              {mod.label}
                            </p>
                            <p className="mt-0.5 text-[10.5px] leading-snug text-slate-400">
                              {mod.subtitle}
                            </p>
                          </div>
                        </>
                      )}
                    </Link>
                  );
                })}
              </div>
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
