import { UserRole } from "@/types/enums";
import {
  AlertTriangle, Baby, Bell, CalendarCheck, ClipboardCheck, FileText, Headphones, HelpCircle, LayoutDashboard, Library, MessageSquare, Mic, MoonStar, User, UserPlus, Users, Scroll,
  type LucideIcon
} from "lucide-react";

// ============================================================
// Navigation Config – Sidebar items per role
// ============================================================

export interface NavItem {
  labelKey: string; // i18n key from nav namespace
  href: string;
  icon: LucideIcon;
  badge?: number;
  badgeText?: string;
  featured?: "prayer" | "ai";
  children?: NavItem[];
}

export interface NavGroup {
  titleKey?: string;
  items: NavItem[];
}

/**
 * Whether a nav item is active for the current pathname.
 * Root dashboard items like "/teacher" must match exactly; others also match nested routes.
 */
export function isNavItemActive(pathname: string, href: string, resolvedHref: string): boolean {
  if (pathname === href) return true;
  const isRootItem = resolvedHref.split("/").filter(Boolean).length <= 1;
  return !isRootItem && pathname.startsWith(`${href}/`);
}

/**
 * Get sidebar navigation items for a given role
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function getNavigationByRole(role: UserRole, roleId?: string | number): NavGroup[] {
  switch (role) {
    case UserRole.STUDENT:
      return studentNavigation;
    case UserRole.TEACHER:
      return teacherNavigation;
    case UserRole.PARENT:
      return parentNavigation;
    default:
      return [];
  }
}

// ── Student Navigation ──────────────────────────────────────

const studentNavigation: NavGroup[] = [
  {
    items: [
      { labelKey: "nav.dashboard", href: "/student", icon: LayoutDashboard },
      { labelKey: "nav.prayerChart", href: "/student/prayer-chart", icon: MoonStar, featured: "prayer" },
      { labelKey: "nav.tasmeeAi", href: "/student/tasmee-ai", icon: Mic, featured: "ai", badgeText: "AI" },
      { labelKey: "common.profile", href: "/student/[userId]/profile-details", icon: User },
      // { labelKey: "nav.tamam", href: "/student/tamam", icon: BookOpen },
      { labelKey: "nav.werd", href: "/student/werd", icon: Scroll },
      { labelKey: "nav.examsAndGrades", href: "/student/grades", icon: ClipboardCheck },
      { labelKey: "nav.myGroups", href: "/student/my-groups", icon: Users },
      { labelKey: "nav.availableGroups", href: "/student/available-groups", icon: UserPlus },
      { labelKey: "nav.previousSessions", href: "/student/previous-sessions", icon: CalendarCheck },
      { labelKey: "nav.excuses", href: "/student/excuses", icon: FileText },
      { labelKey: "nav.warnings", href: "/student/warnings", icon: AlertTriangle },
      { labelKey: "nav.notifications", href: "/student/notifications", icon: Bell },
      { labelKey: "nav.messages", href: "/student/messages", icon: MessageSquare },
      { labelKey: "nav.library", href: "/student/library", icon: Library },
      { labelKey: "nav.faq", href: "/student/faq", icon: HelpCircle },
      { labelKey: "nav.contactUs", href: "/student/contact-us", icon: Headphones },
    ],
  },
];

// ── Teacher Navigation ──────────────────────────────────────

const teacherNavigation: NavGroup[] = [
  {
    items: [
      { labelKey: "nav.dashboard", href: "/teacher", icon: LayoutDashboard },
      { labelKey: "nav.availableGroups", href: "/teacher/available-groups", icon: UserPlus },
      { labelKey: "nav.werd", href: "/teacher/werd", icon: Scroll },
      { labelKey: "nav.warnings", href: "/teacher/warnings", icon: AlertTriangle },
      { labelKey: "nav.notifications", href: "/teacher/notifications", icon: Bell },
      { labelKey: "nav.messages", href: "/teacher/messages", icon: MessageSquare },
      { labelKey: "nav.excuses", href: "/teacher/excuses", icon: FileText },
      { labelKey: "nav.children", href: "/teacher/children", icon: Baby },
      { labelKey: "nav.contactUs", href: "/teacher/contact-us", icon: Headphones },
    ],
  },
];

// ── Parent Navigation ───────────────────────────────────────

const parentNavigation: NavGroup[] = [
  {
    items: [
      { labelKey: "nav.dashboard", href: "/parent", icon: LayoutDashboard },
      { labelKey: "nav.prayerChart", href: "/parent/prayer-chart", icon: MoonStar, featured: "prayer" },
      { labelKey: "nav.tasmeeAi", href: "/parent/tasmee-ai", icon: Mic, featured: "ai", badgeText: "AI" },
      { labelKey: "nav.availableGroups", href: "/parent/available-groups", icon: UserPlus },
      { labelKey: "nav.contactUs", href: "/parent/contact-us", icon: Headphones },
    ],
  },
];
