"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  STUDYOS_TIMEZONE_COOKIE,
  isValidTimeZone,
} from "@/lib/date-utils";
import { Sidebar } from "./sidebar";
import { Header } from "./header";
import { MobileHeader } from "./mobile-header";
import { MobileLiquidDock } from "./mobile-liquid-dock";
import { ToastProvider } from "@/components/ui/toast-provider";
import { PushNotificationsProvider } from "./push-notifications-context";
import {
  WorkspaceUserProvider,
  type WorkspaceUser,
  type GlobalSearchItem,
  type WorkspaceNotificationItem,
} from "./user-context";

export interface AppShellProps {
  user: WorkspaceUser;
  searchItems: GlobalSearchItem[];
  notifications: WorkspaceNotificationItem[];
  subscribedEndpoints: string[];
  children: React.ReactNode;
}

export function AppShell({
  user,
  searchItems,
  notifications,
  subscribedEndpoints,
  children,
}: AppShellProps) {
  const router = useRouter();
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);

  React.useEffect(() => {
    try {
      const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (!detectedTz || !isValidTimeZone(detectedTz)) return;

      const cookieMatch = document.cookie
        .split("; ")
        .find((row) => row.startsWith(`${STUDYOS_TIMEZONE_COOKIE}=`));
      let currentCookieTz: string | null = null;
      if (cookieMatch) {
        try {
          currentCookieTz = decodeURIComponent(
            cookieMatch.split("=").slice(1).join("="),
          );
        } catch {
          currentCookieTz = null;
        }
      }

      if (currentCookieTz !== detectedTz) {
        const secure = window.location.protocol === "https:" ? "; Secure" : "";
        document.cookie = `${STUDYOS_TIMEZONE_COOKIE}=${encodeURIComponent(detectedTz)}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
        router.refresh();
      }
    } catch {
      // Ignore Intl/cookie access issues in restricted environments
    }
  }, [router]);

  return (
    <WorkspaceUserProvider user={user}>
      <PushNotificationsProvider
        subscribedEndpoints={subscribedEndpoints}
        notifications={notifications}
      >
        <ToastProvider>
          <div className="min-h-screen bg-transparent text-primary">
            {/* Desktop Floating Collapsible Sidebar */}
            <Sidebar
              user={user}
              searchItems={searchItems}
              collapsed={sidebarCollapsed}
              onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
              onExpandSidebar={() => setSidebarCollapsed(false)}
            />

            <div
              className={cn(
                "flex min-h-screen min-w-0 flex-col transition-[padding] duration-200 ease-in-out",
                sidebarCollapsed ? "lg:pl-[98px]" : "lg:pl-[272px]",
              )}
            >
              {/* Desktop Top Header */}
              <Header
                user={user}
                searchItems={searchItems}
                notifications={notifications}
                onOpenMobileMenu={() => setSidebarCollapsed(false)}
              />

              {/* Mobile App Top Header */}
              <MobileHeader
                user={user}
                searchItems={searchItems}
                notifications={notifications}
              />

              {/* Main Content */}
              <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-24 pb-28 sm:px-6 lg:px-8 lg:py-6">
                {children}
              </main>
            </div>

            {/* Mobile Floating Liquid Gooey Navigation Dock */}
            <MobileLiquidDock user={user} />
          </div>
        </ToastProvider>
      </PushNotificationsProvider>
    </WorkspaceUserProvider>
  );
}
