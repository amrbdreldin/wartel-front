/**
 * useTeacherQueries.ts – READ hooks for teacher role.
 * Mutations (forms) → useTeacherMutations.ts
 */
import type { Locale } from "@/lib/constants";
import { STALE_TIME } from "@/lib/constants";
import { teacherService } from "@/services/teacher.service";
import type { QueryParams } from "@/types/api.types";
import { useQuery, useMutation, keepPreviousData } from "@tanstack/react-query";
import { useLocale } from "next-intl";

export const teacherKeys = {
  all: ["teacher"] as const,
  dashboard: () => [...teacherKeys.all, "dashboard"] as const,
  groups: () => [...teacherKeys.all, "groups"] as const,
  groupsWithStudents: () => [...teacherKeys.all, "groupsWithStudents"] as const,
  groupStudents: (groupId: string | number) => [...teacherKeys.all, "groupStudents", groupId] as const,
  groupStudentsPaginated: (
    groupId: string | number,
    params: { page?: number; per_page?: number; search?: string }
  ) => [...teacherKeys.all, "groupStudents", groupId, "paginated", params] as const,
  groupPreviousSessions: (groupId: string | number) => [...teacherKeys.all, "groupPreviousSessions", groupId] as const,
  sessionAttendancePaginated: (
    sessionId: string | number,
    params: { page?: number; per_page?: number; search?: string; status?: string }
  ) => [...teacherKeys.all, "sessionAttendance", sessionId, "paginated", params] as const,
  attendance: (groupId: string, date: string) =>
    [...teacherKeys.all, "attendance", groupId, date] as const,
  requests: (params?: QueryParams) => [...teacherKeys.all, "requests", params] as const,
  notifications: (params?: QueryParams) => [...teacherKeys.all, "notifications", params] as const,
  warnings: () => [...teacherKeys.all, "warnings"] as const,
  studentPreviousAttendance: (sessionId: string | number, studentId: string | number) =>
    [...teacherKeys.all, "studentPreviousAttendance", sessionId, studentId] as const,
};

export function useTeacherDashboard() {
  const lang = useLocale() as Locale;
  return useQuery({
    queryKey: teacherKeys.dashboard(),
    queryFn: () => teacherService.getDashboard({ lang }),
  });
}

export function useTeacherGroups() {
  const lang = useLocale() as Locale;
  return useQuery({
    queryKey: teacherKeys.groups(),
    queryFn: () => teacherService.getGroups({ lang }),
  });
}

export function useTeacherGroupsWithStudents() {
  const lang = useLocale() as Locale;
  return useQuery({
    queryKey: teacherKeys.groupsWithStudents(),
    queryFn: () => teacherService.getGroupsWithStudents({ lang }),
  });
}

export function useTeacherGroupStudents(groupId: string | number) {
  const lang = useLocale() as Locale;
  return useQuery({
    queryKey: teacherKeys.groupStudents(groupId),
    queryFn: () => teacherService.getGroupStudents(groupId, { lang }),
    enabled: !!groupId,
  });
}

export function useTeacherGroupStudentsPaginated(
  groupId: string | number,
  params: { page: number; per_page: number; search?: string }
) {
  const lang = useLocale() as Locale;
  const cleanParams = {
    page: params.page,
    per_page: params.per_page,
    ...(params.search?.trim() ? { search: params.search.trim() } : {}),
  };
  return useQuery({
    queryKey: teacherKeys.groupStudentsPaginated(groupId, cleanParams),
    queryFn: () => teacherService.getGroupStudentsPaginated(groupId, cleanParams, { lang }),
    enabled: !!groupId,
    placeholderData: keepPreviousData,
  });
}

export function useTeacherGroupPreviousSessions(groupId: string | number, enabled: boolean = true) {
  const lang = useLocale() as Locale;
  return useQuery({
    queryKey: teacherKeys.groupPreviousSessions(groupId),
    queryFn: () => teacherService.getGroupPreviousSessions(groupId, { lang }),
    enabled: !!groupId && enabled,
  });
}

export function useTeacherAttendance(groupId: string, date: string) {
  const lang = useLocale() as Locale;
  return useQuery({
    queryKey: teacherKeys.attendance(groupId, date),
    queryFn: () => teacherService.getAttendance(groupId, date, { lang }),
    enabled: !!groupId && !!date,
  });
}

export function useTeacherRequests(params?: QueryParams) {
  const lang = useLocale() as Locale;
  return useQuery({
    queryKey: teacherKeys.requests(params),
    queryFn: () => teacherService.getLeaves(params, { lang }),
  });
}
export function useTeacherSessionAttendance(
  sessionId: string | number,
  options?: { refetchInterval?: number | false; refetchIntervalInBackground?: boolean }
) {
  const lang = useLocale() as Locale;
  return useQuery({
    queryKey: [...teacherKeys.all, "sessionAttendance", sessionId],
    queryFn: () => teacherService.getSessionAttendance(sessionId, { lang }),
    enabled: !!sessionId,
    retry: 0, // Don't hammer a potentially broken session endpoint
    ...options,
  });
}

export function useTeacherSessionAttendancePaginated(
  sessionId: string | number,
  params: { page: number; per_page: number; search?: string; status?: string },
  options?: { refetchInterval?: number | false; refetchIntervalInBackground?: boolean }
) {
  const lang = useLocale() as Locale;
  const cleanParams = {
    page: params.page,
    per_page: params.per_page,
    ...(params.search?.trim() ? { search: params.search.trim() } : {}),
    ...(params.status && params.status !== "all" ? { status: params.status } : {}),
  };
  return useQuery({
    queryKey: teacherKeys.sessionAttendancePaginated(sessionId, cleanParams),
    queryFn: () => teacherService.getSessionAttendancePaginated(sessionId, cleanParams, { lang }),
    enabled: !!sessionId,
    retry: 0,
    placeholderData: keepPreviousData,
    ...options,
  });
}

export function useTeacherStudentPreviousAttendance(
  sessionId: string | number,
  studentId: string | number | null | undefined,
  enabled: boolean = true
) {
  const lang = useLocale() as Locale;
  return useQuery({
    queryKey: teacherKeys.studentPreviousAttendance(sessionId, studentId || ""),
    queryFn: () => teacherService.getStudentPreviousAttendance(sessionId, studentId!, { lang }),
    enabled: !!sessionId && !!studentId && enabled,
    staleTime: STALE_TIME.SHORT,
  });
}

export function useTeacherNotifications(params?: QueryParams) {
  const lang = useLocale() as Locale;
  return useQuery({
    queryKey: teacherKeys.notifications(params),
    queryFn: () => teacherService.getNotifications(params, { lang }),
    retry: 2,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 10000),
    refetchInterval: 300000, // Poll REST API every 5 minutes
    refetchIntervalInBackground: false, // Pause when tab is hidden
    staleTime: 0,
  });
}

export function useTeacherWarnings() {
  const lang = useLocale() as Locale;
  return useQuery({
    queryKey: teacherKeys.warnings(),
    queryFn: () => teacherService.getWarnings({ lang }),
  });
}

export function useTeacherLoginAsStudent() {
  const lang = useLocale() as Locale;
  return useMutation({
    mutationFn: (studentId: number) => teacherService.loginAsStudent(studentId, { lang }),
  });
}
