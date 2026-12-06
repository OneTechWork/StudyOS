"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronRight,
  ChevronLeft,
  Search,
  LogOut,
  Loader2,
  X,
} from "lucide-react";
import type { SubjectColor } from "@/types";
import { cn } from "@/lib/utils";
import { signOutAction } from "@/lib/actions/auth";
import { NAV_ITEMS } from "./nav-config";
import type { WorkspaceUser, GlobalSearchItem } from "./user-context";

export interface SidebarProps {
  user: WorkspaceUser;
  searchItems: GlobalSearchItem[];
  collapsed: boolean;
  onToggleCollapse: () => void;
  onExpandSidebar: () => void;
}

const AVATAR_RING_CLASSES: Record<SubjectColor, string> = {
  violet:
    "bg-violet-500/25 border-violet-400/55 text-violet-100 shadow-[0_0_18px_rgba(139,92,246,0.48)]",
  blue: "bg-blue-500/20 border-blue-400/50 text-blue-100 shadow-[0_0_16px_rgba(59,130,246,0.38)]",
  emerald:
    "bg-emerald-500/20 border-emerald-400/50 text-emerald-100 shadow-[0_0_16px_rgba(16,185,129,0.38)]",
  amber:
    "bg-amber-500/20 border-amber-400/50 text-amber-100 shadow-[0_0_16px_rgba(245,158,11,0.38)]",
  rose: "bg-rose-500/20 border-rose-400/50 text-rose-100 shadow-[0_0_16px_rgba(244,63,94,0.38)]",
  cyan: "bg-cyan-500/20 border-cyan-400/50 text-cyan-100 shadow-[0_0_16px_rgba(6,182,212,0.38)]",
};

export function Sidebar({
  user,
  searchItems,
  collapsed,
  onToggleCollapse,
  onExpandSidebar,
}: SidebarProps) {
  const pathname = usePathname();

  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchFocused, setSearchFocused] = React.useState(false);
  const [isPendingSignOut, startSignOutTransition] = React.useTransition();

  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const searchBoxRef = React.useRef<HTMLDivElement>(null);

  const workspaceItems = NAV_ITEMS.filter(
    (item) => item.section === "Workspace",
  );
  const systemItems = NAV_ITEMS.filter((item) => item.section === "System");

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(event.target as Node)
      ) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (collapsed) {
          onExpandSidebar();
          window.setTimeout(() => {
            searchInputRef.current?.focus();
            setSearchFocused(true);
          }, 160);
        } else {
          searchInputRef.current?.focus();
          setSearchFocused(true);
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [collapsed, onExpandSidebar]);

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
      .slice(0, 6);
  }, [searchItems, searchQuery]);

  const handleSearchTrigger = () => {
    if (collapsed) {
      onExpandSidebar();
      window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 160);
    }
    setSearchFocused(true);
  };

  const handleSignOut = () => {
    startSignOutTransition(async () => {
      await signOutAction();
    });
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

  return (
    <aside
      aria-label="Desktop glass navigation rail"
      className={cn(
        "glass-rail hidden lg:fixed lg:inset-y-4 lg:left-4 lg:z-30 lg:flex lg:flex-col rounded-[28px] select-none transition-[width] duration-200 ease-out",
        collapsed ? "lg:w-[68px]" : "lg:w-[244px]",
      )}
    >
      {/* Top Glowing Purple Brand Emblem (33397.jpg Top Squircle) */}
      <div
        className={cn(
          "relative flex shrink-0 items-center pt-4 pb-2",
          collapsed ? "justify-center px-2" : "justify-between px-4",
        )}
      >
        <Link
          href="/dashboard"
          aria-label="StudyOS Overview"
          className="group flex min-w-0 items-center gap-3 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-violet-300/40 bg-gradient-to-br from-violet-500 via-purple-600 to-fuchsia-600 text-white shadow-[0_0_26px_rgba(139,92,246,0.65),inset_0_1px_1px_rgba(255,255,255,0.4)] transition-transform duration-200 group-hover:scale-105">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-5 w-5"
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
          </div>

          {!collapsed && (
            <div className="sidebar-label-reveal flex min-w-0 flex-col">
              <span className="truncate text-[15px] font-bold tracking-tight text-white leading-none">
                Study<span className="text-violet-300">OS</span>
              </span>
              <span className="mt-1 truncate text-[10px] font-medium text-slate-400 leading-none">
                Glass Workspace
              </span>
            </div>
          )}
        </Link>

        {/* Subtle Edge Expand/Collapse Pill Button */}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Expand sidebar" : "Collapse to glass rail"}
          title={collapsed ? "Expand sidebar" : "Collapse to glass rail"}
          className={cn(
            "inline-flex items-center justify-center rounded-full border border-white/15 bg-[#12192e]/90 text-slate-300 shadow-lg backdrop-blur-md transition-all hover:border-violet-400/50 hover:bg-violet-500/20 hover:text-white cursor-pointer",
            collapsed ? "absolute -right-3 top-7 h-6 w-6" : "h-7 w-7 shrink-0",
          )}
        >
          {collapsed ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Expanded Mode Search Bar */}
      {!collapsed && (
        <div ref={searchBoxRef} className="relative px-3.5 pt-2 pb-1">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onFocus={handleSearchTrigger}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Search..."
              aria-label="Search subjects, tasks, and exams"
              className="h-9 w-full rounded-xl border border-white/10 bg-white/[0.04] pl-8 pr-10 text-xs text-white placeholder:text-slate-500 transition-all focus:border-violet-400/60 focus:bg-white/[0.08] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              <span className="pointer-events-none absolute right-2 rounded border border-white/10 bg-white/[0.05] px-1.5 py-0.5 font-mono text-[9px] text-slate-400">
                ⌘K
              </span>
            )}
          </div>

          {searchFocused && searchQuery.trim().length > 0 && (
            <div className="absolute left-3.5 right-3.5 z-50 mt-2 rounded-2xl border border-violet-400/35 bg-[#10172b]/95 p-1.5 shadow-2xl backdrop-blur-xl">
              {filteredSearchResults.length === 0 ? (
                <p className="px-2.5 py-3 text-center text-[11px] text-slate-400">
                  No matches for &ldquo;{searchQuery.trim()}&rdquo;
                </p>
              ) : (
                <ul className="divide-y divide-white/[0.06]">
                  {filteredSearchResults.map((item) => (
                    <li key={`sb-${item.type}-${item.id}`}>
                      <Link
                        href={item.href}
                        onClick={() => {
                          setSearchFocused(false);
                          setSearchQuery("");
                        }}
                        className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 transition-colors hover:bg-white/[0.07]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-white">
                            {item.title}
                          </p>
                          <p className="truncate text-[10px] text-slate-400">
                            {item.subtitle}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-md border border-violet-400/30 bg-violet-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-violet-300">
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
      )}

      {/* Centered Glass Navigation Icons (33397.jpg & 33405.jpg Core Rail) */}
      <nav
        aria-label="Main workspace navigation"
        className={cn(
          "flex flex-1 flex-col justify-center py-2",
          collapsed ? "items-center px-2" : "px-3.5 overflow-y-auto",
        )}
      >
        <ul
          className={cn(
            "flex flex-col",
            collapsed ? "items-center gap-2.5" : "gap-1.5",
          )}
        >
          {workspaceItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "group relative flex items-center transition-all duration-200",
                    collapsed
                      ? "sidebar-collapsed-item h-11 w-11 justify-center rounded-2xl"
                      : "h-10 gap-3 rounded-xl px-3 text-[13px] font-medium",
                    isActive
                      ? "border border-violet-400/50 bg-gradient-to-br from-violet-500/30 via-purple-500/20 to-white/[0.06] text-white shadow-[0_0_24px_rgba(139,92,246,0.45),inset_0_1px_1px_rgba(255,255,255,0.28)]"
                      : "border border-transparent text-slate-400 hover:border-white/10 hover:bg-white/[0.06] hover:text-white",
                  )}
                >
                  <Icon
                    className={cn(
                      "shrink-0 transition-all duration-200",
                      collapsed ? "h-[19px] w-[19px]" : "h-[17px] w-[17px]",
                      isActive
                        ? "text-white drop-shadow-[0_0_8px_rgba(167,139,250,0.9)]"
                        : "text-slate-400 group-hover:text-violet-200",
                    )}
                  />

                  {!collapsed && (
                    <span className="sidebar-label-reveal truncate">
                      {item.label}
                    </span>
                  )}

                  {collapsed && (
                    <span className="sidebar-tooltip-bubble">{item.label}</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Bottom Utility Rail: Settings + Monogram Avatar + Logout (33397.jpg & 33405.jpg Footer) */}
      <div
        className={cn(
          "mt-auto flex flex-col border-t border-white/[0.08] py-3.5",
          collapsed ? "items-center gap-2.5 px-2" : "gap-2.5 px-3.5",
        )}
      >
        {systemItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "group relative flex items-center transition-all duration-200",
                collapsed
                  ? "sidebar-collapsed-item h-10 w-10 justify-center rounded-2xl"
                  : "h-10 gap-3 rounded-xl px-3 text-[13px] font-medium",
                isActive
                  ? "border border-violet-400/50 bg-gradient-to-br from-violet-500/30 to-purple-600/20 text-white shadow-[0_0_20px_rgba(139,92,246,0.4)]"
                  : "border border-transparent text-slate-400 hover:border-white/10 hover:bg-white/[0.06] hover:text-white",
              )}
            >
              <Icon
                className={cn(
                  "shrink-0 transition-colors",
                  collapsed ? "h-[18px] w-[18px]" : "h-[17px] w-[17px]",
                  isActive
                    ? "text-white drop-shadow-[0_0_8px_rgba(167,139,250,0.85)]"
                    : "text-slate-400 group-hover:text-violet-200",
                )}
              />

              {!collapsed && (
                <span className="sidebar-label-reveal truncate">
                  {item.label}
                </span>
              )}

              {collapsed && (
                <span className="sidebar-tooltip-bubble">{item.label}</span>
              )}
            </Link>
          );
        })}

        {/* User Avatar + Sign Out */}
        {collapsed ? (
          <div className="flex flex-col items-center gap-2 pt-1">
            <Link
              href="/settings"
              className="sidebar-collapsed-item relative flex h-10 w-10 items-center justify-center rounded-full transition-transform hover:scale-105"
            >
              <div
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-full border text-xs font-bold",
                  avatarStyle,
                )}
              >
                {initials}
              </div>
              <span className="absolute bottom-0.5 right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0b1020] bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              <span className="sidebar-tooltip-bubble">{user.fullName}</span>
            </Link>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={isPendingSignOut}
              aria-label="Sign out"
              className="sidebar-collapsed-item relative inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-400 disabled:opacity-50 cursor-pointer"
            >
              {isPendingSignOut ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogOut className="h-4 w-4" />
              )}
              <span className="sidebar-tooltip-bubble">Sign Out</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.04] p-2">
            <Link
              href="/settings"
              className="flex min-w-0 flex-1 items-center gap-2.5"
            >
              <div className="relative shrink-0">
                <div
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-full border text-xs font-bold",
                    avatarStyle,
                  )}
                >
                  {initials}
                </div>
                <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full border border-[#0b1020] bg-emerald-400 shadow-[0_0_6px_#34d399]" />
              </div>
              <div className="sidebar-label-reveal min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white leading-tight">
                  {user.fullName}
                </p>
                <p className="mt-0.5 truncate text-[10px] text-slate-400 leading-tight">
                  {user.className || user.email}
                </p>
              </div>
            </Link>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={isPendingSignOut}
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-400 disabled:opacity-50 cursor-pointer"
            >
              {isPendingSignOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LogOut className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
