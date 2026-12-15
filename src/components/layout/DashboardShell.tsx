"use client";

import { cn } from "@/lib/utils";
import { useState, useEffect, useRef } from "react";
import { MobileSidebar } from "./MobileSidebar";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { LiveSessionBanner } from "./LiveSessionBanner";
import { TelegramActivationModal } from "./TelegramActivationModal";
import { LogoutConfirmDialog } from "@/components/common/LogoutConfirmDialog";
import { useAuth } from "@/hooks/useAuth";
import { requestNotificationToken } from "@/utils/firebaseMessaging";
import { authService } from "@/services/auth.service";
import { studentService } from "@/services/student.service";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";

// ============================================================
// DashboardShell – Main layout wrapper
// ============================================================

interface DashboardShellProps {
  children: React.ReactNode;
  locale: string;
}

export function DashboardShell({ children, locale }: DashboardShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const { isAuthenticated } = useAuth();
  const tNotifications = useTranslations("notifications");
  const pathname = usePathname();
  const fcmSyncedRef = useRef(false);

  useEffect(() => {
    if (isAuthenticated) {
      // Clean locale prefix (e.g. /ar/parent -> /parent, /ar/student/profile-details -> /student/profile-details)
      const cleanPath = pathname.replace(/^\/[a-z]{2}(?=\/|$)/, "");
      const isDashboardOrProfile =
        cleanPath === "/parent" ||
        cleanPath === "/student" ||
        cleanPath === "/teacher" ||
        cleanPath.includes("profile-details");

      requestNotificationToken(tNotifications("blocked_guide"), isDashboardOrProfile);
    }
  }, [isAuthenticated, tNotifications, pathname]);

  // ── FCM token sync: check /auth/user once per browser session and register token if missing ──
  useEffect(() => {
    if (!isAuthenticated || fcmSyncedRef.current) return;
    if (typeof window !== "undefined") {
      try {
        if (sessionStorage.getItem("wartel_fcm_synced") === "1") {
          fcmSyncedRef.current = true;
          return;
        }
      } catch {
        // Ignore storage errors
      }
    }

    const syncFcmToken = async () => {
      try {
        const deviceToken = await requestNotificationToken(tNotifications("blocked_guide"));
        if (!deviceToken) return;

        const userData = await authService.getAuthUser();
        const existingTokens: string[] = userData?.fcm_token || [];

        if (!existingTokens.includes(deviceToken)) {
          await studentService.updateProfile({ firebase_token: deviceToken });
        }

        fcmSyncedRef.current = true;
        if (typeof window !== "undefined") {
          try {
            sessionStorage.setItem("wartel_fcm_synced", "1");
          } catch {
            // Ignore storage errors
          }
        }
      } catch (err) {
        // Non-critical background sync – retried on next mount, so don't surface as an error
        console.warn("[FCM Sync] Failed to sync FCM token:", err);
      }
    };

    syncFcmToken();
  }, [isAuthenticated, tNotifications]);

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <div className="hidden lg:block">
        <Sidebar
          collapsed={collapsed}
          locale={locale}
          onLogoutClick={() => setLogoutDialogOpen(true)}
        />
      </div>

      {/* Mobile Sidebar */}
      <MobileSidebar
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        locale={locale}
        onLogoutClick={() => setLogoutDialogOpen(true)}
      />

      {/* Main Content */}
      <div
        className={cn(
          "flex min-w-0 flex-col transition-all duration-300",
          collapsed ? "lg:ps-[72px]" : "lg:ps-[260px]"
        )}
      >
        <LiveSessionBanner />

        <Topbar
          onMenuClick={() => setMobileOpen(true)}
          sidebarCollapsed={collapsed}
          onToggleCollapse={() => setCollapsed(!collapsed)}
        />

        <main className="flex-1 px-4 py-6 lg:px-6 lg:py-8">
          {children}
        </main>
      </div>

      <TelegramActivationModal />
      <LogoutConfirmDialog
        open={logoutDialogOpen}
        onOpenChange={setLogoutDialogOpen}
      />
    </div>
  );
}
