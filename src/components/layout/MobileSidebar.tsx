"use client";

import { Logo } from "@/components/common/Logo";
import { Separator } from "@/components/ui/separator";
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle
} from "@/components/ui/sheet";
import { getNavigationByRole, isNavItemActive } from "@/config/navigation";
import { useRole } from "@/hooks/useRole";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import { UserRole } from "@/types/enums";
import { useTranslations } from "next-intl";
import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { RTL_LOCALES, type Locale } from "@/lib/constants";
import { useSelector } from "react-redux";
import { selectNotifications } from "@/store/slices/notificationSlice";
import type { RootState } from "@/store";
import { LogOut } from "lucide-react";

// ============================================================
// MobileSidebar – Sheet-based sidebar for mobile
// ============================================================

interface MobileSidebarProps {
  open: boolean;
  onClose: () => void;
  locale: string;
  onLogoutClick?: () => void;
}

export function MobileSidebar({ open, onClose, locale, onLogoutClick }: MobileSidebarProps) {
  const t = useTranslations();
  const pathname = usePathname();
  const { role } = useRole();
  const [lastVisitedMessages, setLastVisitedMessages] = useState(0);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setLastVisitedMessages(Number(localStorage.getItem("last_visited_messages") || 0));
    }
  }, [pathname]);

  // Dynamically resolve role based on path since auth login is bypassed for testing
  const pathSegment = pathname.split('/')[2] as UserRole;
  const activeRole = Object.values(UserRole).includes(pathSegment) ? pathSegment : (role || UserRole.STUDENT);

  const { user } = useAuth();
  const navGroups = getNavigationByRole(activeRole, user?.role_id);
  
  const isRTL = RTL_LOCALES.includes(locale as Locale);

  // Read notifications and compute unread counts
  const notifications = useSelector((state: RootState) => selectNotifications(state));
  const unreadMessagesCount = notifications.filter((n) => {
    if ((n.type as string) !== "chat" || n.is_read) return false;
    const createdAtTime = new Date(n.created_at).getTime();
    return createdAtTime > lastVisitedMessages;
  }).length;
  const unreadNotificationsCount = notifications.filter((n) => (n.type as string) !== "chat" && !n.is_read).length;

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent side={isRTL ? "right" : "left"} className="flex w-[280px] flex-col p-0">
        <SheetHeader className="px-4 pt-4 pb-0">
          <SheetTitle>
            <Logo size="sm" />
          </SheetTitle>
        </SheetHeader>

        <Separator className="my-3" />

        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          {navGroups.map((group, groupIdx) => (
            <div key={groupIdx} className="mb-4">
              {group.titleKey && (
                <p className="mb-2 px-3 text-xs font-semibold uppercase text-muted-foreground tracking-wider">
                  {t(group.titleKey)}
                </p>
              )}
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const resolvedHref = item.href.replace("[userId]", String(user?.id || ""));
                  const href = `/${locale}${resolvedHref}`;
                  const isActive = isNavItemActive(pathname, href, resolvedHref);

                  // Compute dynamic badge and red dot
                  const isMessagesLink = item.labelKey === "nav.messages";
                  const isNotificationsLink = item.labelKey === "nav.notifications";
                  
                  const isMessagesPage = pathname.includes("/messages");
                  
                  const badgeCount = isMessagesLink 
                    ? (isMessagesPage ? 0 : unreadMessagesCount)
                    : isNotificationsLink 
                    ? unreadNotificationsCount 
                    : 0;
                  
                  const hasRedDot = badgeCount > 0;

                  const isPrayer = item.featured === "prayer";
                  const isAi = item.featured === "ai";
                  const isFeatured = isPrayer || isAi;

                  return (
                    <li key={item.href}>
                      <Link
                        href={href}
                        onClick={onClose}
                        className={cn(
                          "flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2 text-sm transition-all",
                          isPrayer
                            ? isActive
                              ? "bg-gradient-to-l from-amber-500 to-orange-500 font-bold text-white shadow-sm ring-1 ring-amber-400"
                              : "border border-amber-300/70 bg-gradient-to-l from-amber-50 to-orange-50/60 font-bold text-amber-900 hover:border-amber-400 hover:from-amber-100 hover:to-orange-50 dark:border-amber-700/60 dark:from-amber-950/50 dark:to-orange-950/30 dark:text-amber-200"
                            : isAi
                              ? isActive
                                ? "bg-gradient-to-l from-teal-600 to-cyan-600 font-bold text-white shadow-sm ring-1 ring-teal-400"
                                : "border border-teal-300/70 bg-gradient-to-l from-teal-50 to-cyan-50/60 font-bold text-teal-900 hover:border-teal-400 hover:from-teal-100 hover:to-cyan-50 dark:border-teal-700/60 dark:from-teal-950/50 dark:to-cyan-950/30 dark:text-teal-200"
                              : isActive
                                ? "bg-accent font-medium text-accent-foreground"
                                : "font-medium text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                        )}
                      >
                        <div className={cn(
                          "relative shrink-0",
                          isFeatured && "flex h-7 w-7 items-center justify-center rounded-lg",
                          isPrayer && (isActive ? "bg-white/20" : "bg-amber-400/25 text-amber-600 dark:text-amber-300"),
                          isAi && (isActive ? "bg-white/20" : "bg-teal-500/20 text-teal-600 dark:text-teal-300")
                        )}>
                          <item.icon
                            className={cn(
                              "shrink-0",
                              isFeatured ? "h-4 w-4" : "h-5 w-5",
                              isFeatured
                                ? isActive
                                  ? "text-white"
                                  : isPrayer
                                    ? "text-amber-600 dark:text-amber-300"
                                    : "text-teal-600 dark:text-teal-300"
                                : isActive
                                  ? "text-primary"
                                  : "text-muted-foreground"
                            )}
                          />
                          {hasRedDot && (
                            <span
                              className={cn(
                                "absolute -top-1 -end-1 flex h-2 w-2 rounded-full bg-dark-red ring-2 transition-all duration-300",
                                isActive ? "ring-accent" : "ring-background"
                              )}
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <span className="truncate">{t(item.labelKey)}</span>
                        {item.badgeText && (
                          <span
                            className={cn(
                              "ms-auto rounded-full px-2 py-0.5 text-[10px] font-black tracking-wide",
                              isActive
                                ? "bg-white/25 text-white"
                                : "bg-teal-600 text-white"
                            )}
                          >
                            {item.badgeText}
                          </span>
                        )}
                        {!item.badgeText && badgeCount > 0 && (
                          <span
                            className="ms-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-dark-red px-1.5 text-xs font-bold text-dark-red-foreground animate-in zoom-in duration-300"
                            aria-label={t("unread", { count: badgeCount })}
                          >
                            {badgeCount}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {onLogoutClick && (
          <div className="border-t border-border p-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onLogoutClick();
              }}
              className="flex w-full min-h-[44px] items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10 cursor-pointer"
            >
              <LogOut className="h-5 w-5 shrink-0" />
              <span>{t("common.logout")}</span>
            </button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
