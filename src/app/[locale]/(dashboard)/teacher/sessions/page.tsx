"use client";

import { useTranslations, useLocale } from "next-intl";
import { useState, useEffect, useRef, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { teacherService } from "@/services/teacher.service";
import { useTeacherSessionAttendancePaginated, useTeacherDashboard } from "@/hooks/api/useTeacherQueries";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import type { SubmitSessionAttendancePayload, SubmitSessionAttendanceItem } from "@/types/teacher.types";
import {
  getSessionDraft,
  saveSessionDraft,
  clearSessionDraft,
  type StudentDraftData,
} from "@/utils/sessionDraftStorage";

import { SessionHeader } from "./_components/SessionHeader";
import { SessionRosterTable, type StudentRecord, type AttendanceStatusFilter } from "./_components/SessionRosterTable";
import { StudentDetailsSidebar } from "./_components/StudentDetailsSidebar";
import { ConfirmSubmitModal } from "./_components/ConfirmSubmitModal";

// ─── Types & Constants ───────────────────────────────────────────────────────

type AttendanceDecision = "present" | "excused" | "absent";

const MAX_SCORE = 100;
const MEET_LINK = "";
const PAGE_SIZE = 25;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getGradeLabel(
  score: string,
  max: number,
  t: (key: string) => string
): { label: string; color: string } {
  if (!score || score.trim() === "") return { label: t("gradeNotRecorded"), color: "text-muted-foreground" };
  const pct = (parseFloat(score) / max) * 100;
  if (pct >= 90) return { label: t("gradeExcellent"), color: "text-success-600" };
  if (pct >= 75) return { label: t("gradeVeryGood"), color: "text-warning-600" };
  if (pct >= 65) return { label: t("gradeGood"), color: "text-amber-600" };
  if (pct >= 50) return { label: t("gradePass"), color: "text-info-600" };
  return { label: t("gradeFail"), color: "text-orange-600" };
}

function resolveDecision(statusId: string | number | null, statusName?: string | null): AttendanceDecision {
  if (statusId === "2" || statusId === 2 || statusName === "absent") return "absent";
  if (statusId === "3" || statusId === 3 || statusName === "excused") return "excused";
  return "present";
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function TeacherSessionsPage() {
  const t = useTranslations("teacherBoard");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const isRTL = locale === "ar";
  const searchParams = useSearchParams();

  const { data: dashboardData, isLoading: isDashboardLoading } = useTeacherDashboard();

  const rawSessionId = searchParams.get("session") || searchParams.get("sessionId");
  const urlSessionId = rawSessionId === "undefined" || rawSessionId === "null" ? "" : rawSessionId || "";

  const rawGroupId = searchParams.get("group") || searchParams.get("groupId");
  const groupId = rawGroupId === "undefined" || rawGroupId === "null" ? "" : rawGroupId || "";

  // Resolve session ID
  let resolvedSessionId = urlSessionId || "";
  if (!resolvedSessionId && groupId && dashboardData?.today_sessions) {
    const matchingSession = dashboardData.today_sessions.find((s) => {
      const isGroupIdMatch = s.group_id ? String(s.group_id) === String(groupId) : false;
      const isIdMatch = String(s.id) === String(groupId);

      let isNameMatch = false;
      if (dashboardData.groups) {
        const matchingGroup = dashboardData.groups.find((g) => String(g.id) === String(groupId));
        if (matchingGroup) {
          isNameMatch = s.group_name === matchingGroup.name || s.name === matchingGroup.name;
        }
      }
      return isGroupIdMatch || isIdMatch || isNameMatch;
    });

    if (matchingSession) {
      const foundId = matchingSession.session_id || matchingSession.id;
      if (foundId && String(foundId) !== "undefined" && String(foundId) !== "null") {
        resolvedSessionId = String(foundId);
      }
    }
  }

  const sessionId = resolvedSessionId || (isDashboardLoading ? "" : "2");

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<AttendanceStatusFilter>("all");

  const [meetingUrl, setMeetingUrl] = useState(MEET_LINK);
  const [isEditingUrl, setIsEditingUrl] = useState(false);
  const [tempUrl, setTempUrl] = useState(MEET_LINK);
  const [savingUrl, setSavingUrl] = useState(false);

  const [editsByStudentId, setEditsByStudentId] = useState<Record<string, StudentDraftData>>({});
  const [markAllPresentFlag, setMarkAllPresentFlag] = useState(false);
  const [locked, setLocked] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [isExam, setIsExam] = useState(false);

  const isUserModified = useRef(false);
  const hasRestoredDraft = useRef(false);
  const baselineDecisionsRef = useRef<Record<string, AttendanceDecision>>({});

  const [selectedStudentDetails, setSelectedStudentDetails] = useState<StudentRecord | null>(null);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Reset state when sessionId changes
  useEffect(() => {
    setPage(1);
    setSearchInput("");
    setDebouncedSearch("");
    setStatusFilter("all");
    setEditsByStudentId({});
    setMarkAllPresentFlag(false);
    setLocked(false);
    setIsExam(false);
    isUserModified.current = false;
    hasRestoredDraft.current = false;
    baselineDecisionsRef.current = {};
  }, [sessionId]);

  const {
    data: attendanceData,
    isLoading: isAttendanceLoading,
    isFetching: isAttendanceFetching,
    refetch: refetchAttendance,
  } = useTeacherSessionAttendancePaginated(
    sessionId,
    {
      page,
      per_page: PAGE_SIZE,
      search: debouncedSearch,
      status: statusFilter,
    },
    {
      refetchInterval: 120000,
      refetchIntervalInBackground: false,
    }
  );

  // Cache server baseline decisions for accurate presentCount calculation across pages
  useEffect(() => {
    if (!attendanceData?.records) return;
    for (const rec of attendanceData.records) {
      if (rec?.student_id != null) {
        baselineDecisionsRef.current[String(rec.student_id)] = resolveDecision(rec.status_id, rec.status?.name);
      }
    }
  }, [attendanceData]);

  // Lock & draft restoration
  useEffect(() => {
    if (!attendanceData) return;

    if (attendanceData.summary?.is_locked) {
      setLocked(true);
      if (sessionId) {
        clearSessionDraft(sessionId);
      }
      return;
    }

    if (!hasRestoredDraft.current && sessionId) {
      hasRestoredDraft.current = true;
      const draft = getSessionDraft(sessionId);
      if (draft) {
        const hasStudents = draft.students && Object.keys(draft.students).length > 0;
        if (typeof draft.isExam === "boolean") {
          setIsExam(draft.isExam);
        }
        if (typeof draft.markAllPresent === "boolean") {
          setMarkAllPresentFlag(draft.markAllPresent);
        }
        if (hasStudents) {
          setEditsByStudentId(draft.students);
        }
        if (hasStudents || draft.markAllPresent) {
          toast.info(t("draftRestored") || "تمت استعادة المسودة المحفوظة لهذا اليوم بنجاح");
        }
      } else if (attendanceData.session?.is_exam === 1) {
        setIsExam(true);
      }
    }
  }, [attendanceData, sessionId, t]);

  // Resolve group ID, name, track, hasPoints
  const sessionMeta = attendanceData?.session;
  let resolvedGroupId = groupId || (sessionMeta?.group_id ? String(sessionMeta.group_id) : "");
  if ((!resolvedGroupId || resolvedGroupId === sessionId) && dashboardData) {
    const matchingSession = (dashboardData.today_sessions || []).find(
      (s) => String(s.session_id || s.id) === String(sessionId)
    );
    if (matchingSession) {
      const gId = matchingSession.group_id || matchingSession.group?.id;
      if (gId) {
        resolvedGroupId = String(gId);
      }
    }
  }

  let resolvedGroupName = sessionMeta?.group_name || "";
  if (!resolvedGroupName && dashboardData) {
    if (resolvedGroupId) {
      const matchingGroup = (dashboardData.groups || []).find(
        (g) => String(g.id) === String(resolvedGroupId)
      );
      if (matchingGroup) resolvedGroupName = matchingGroup.name;
    }
    if (!resolvedGroupName) {
      const matchingSession = (dashboardData.today_sessions || []).find(
        (s) =>
          String(s.session_id || s.id) === String(sessionId) ||
          String(s.group_id || s.group?.id) === String(resolvedGroupId)
      );
      if (matchingSession) {
        resolvedGroupName = matchingSession.group_name || matchingSession.name || matchingSession.group?.name || "";
      }
    }
  }

  let hasPoints = sessionMeta?.has_points === "yes" || sessionMeta?.has_points === true;
  if (!hasPoints && dashboardData?.today_sessions) {
    const sessionMatch = dashboardData.today_sessions.find(
      (s) => String(s.session_id || s.id) === String(sessionId)
    );
    if (sessionMatch?.has_points === "yes" || sessionMatch?.has_points === true) {
      hasPoints = true;
    }
  }
  const showPoints = hasPoints || isExam;

  const groupName = resolvedGroupName
    ? resolvedGroupName === "مجموعة النور" || resolvedGroupName === "Al-Noor Group"
      ? t("groupNoor")
      : resolvedGroupName
    : resolvedGroupId === "24711"
    ? t("groupNoor")
    : resolvedGroupId
    ? t("groupNo", { id: resolvedGroupId })
    : t("allGroups");
  const trackName = sessionMeta?.track_name || t("trackTajweed");

  const today = new Date();
  const formattedDate = today.toLocaleDateString(locale === "ar" ? "ar-EG" : "en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const subtitle = t("sessionSubtitle", { date: formattedDate, track: trackName });

  // Sync Meeting URL
  useEffect(() => {
    let resolvedUrl = sessionMeta?.url || "";
    if (!resolvedUrl && dashboardData?.today_sessions) {
      const matchingSession = dashboardData.today_sessions.find(
        (s) => String(s.session_id || s.id) === String(sessionId)
      );
      if (matchingSession) {
        resolvedUrl = matchingSession.url || matchingSession.meeting_link || "";
      }
    }
    if (resolvedUrl) {
      setMeetingUrl(resolvedUrl);
      setTempUrl(resolvedUrl);
    }
  }, [sessionMeta?.url, dashboardData, sessionId]);

  // Merge current page server records with local unsaved edits in O(N)
  const currentPageRoster: StudentRecord[] = useMemo(() => {
    const records = attendanceData?.records || [];
    return records
      .filter((record) => record && record.student_id != null)
      .map((record) => {
        const sid = String(record.student_id);
        const rawPoints = parseFloat(String(record.points ?? ""));
        const points = Number.isFinite(rawPoints) ? Math.round(rawPoints * 100) / 100 : 0;
        const baseDecision = markAllPresentFlag
          ? "present"
          : resolveDecision(record.status_id, record.status?.name);

        const edit = editsByStudentId[sid];

        return {
          id: sid,
          name:
            record.student?.full_name ||
            (locale === "ar" ? `طالب #${record.student_id}` : `Student #${record.student_id}`),
          loginTime:
            record.joined_at_formatted ||
            (record.status_id === 1 || record.status_id === "1" || record.status?.name === "present"
              ? "دخلن للرابط"
              : null),
          absenceReason: record.absence_reason || null,
          decision: edit?.decision ?? baseDecision,
          score:
            edit?.score !== undefined && edit.score !== "0"
              ? edit.score
              : points
              ? points.toString()
              : "",
          notes: edit?.notes !== undefined ? edit.notes : record.comment || "",
          secret_note: edit?.secret_note !== undefined ? edit.secret_note : record.secret_note || "",
          group: groupName,
          subject: "التلاوة والتجويد",
        };
      });
  }, [attendanceData?.records, editsByStudentId, markAllPresentFlag, groupName, locale]);

  // Debounced auto-save to localStorage (only stores modified student deltas)
  useEffect(() => {
    if (!isUserModified.current || !sessionId || locked) return;

    const timer = setTimeout(() => {
      saveSessionDraft(sessionId, {
        students: editsByStudentId,
        isExam,
        markAllPresent: markAllPresentFlag,
      });
    }, 300);

    return () => clearTimeout(timer);
  }, [editsByStudentId, isExam, markAllPresentFlag, sessionId, locked]);

  // Synchronous flush before page unload
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (isUserModified.current && sessionId && !locked) {
        saveSessionDraft(sessionId, {
          students: editsByStudentId,
          isExam,
          markAllPresent: markAllPresentFlag,
        });
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [editsByStudentId, isExam, markAllPresentFlag, sessionId, locked]);

  // Submit Attendance Mutation
  const queryClient = useQueryClient();
  const submitAttendanceMutation = useMutation({
    mutationFn: (payload: SubmitSessionAttendancePayload) =>
      teacherService.submitSessionAttendance(sessionId, payload),
    onSuccess: (res) => {
      if (sessionId) {
        clearSessionDraft(sessionId);
        isUserModified.current = false;
      }
      toast.success(res?.message || t("gradesSaved") || "تم الحفظ بنجاح");
      queryClient.invalidateQueries({ queryKey: ["teacher", "sessionAttendance", sessionId] });
      refetchAttendance();
      setLocked(true);
      setShowConfirmModal(false);
    },
    onError: (error: unknown) => {
      console.error(error);
      toast.error(error instanceof Error ? error.message : tCommon("errorOccurred"));
      setShowConfirmModal(false);
    },
  });

  const handleSaveUrl = async () => {
    if (!tempUrl.trim()) return;
    setSavingUrl(true);
    try {
      await teacherService.updateSessionUrl(sessionId, tempUrl);
      setMeetingUrl(tempUrl);
      toast.success(t("sessionUrlUpdated"));
      setIsEditingUrl(false);
    } catch (error) {
      console.error("Failed to update session URL", error);
      toast.error(t("sessionUrlUpdateError"));
    } finally {
      setSavingUrl(false);
    }
  };

  const upsertEdit = (id: string, patch: Partial<StudentDraftData>) => {
    if (locked) return;
    isUserModified.current = true;
    const currentRow = currentPageRoster.find((s) => s.id === id);
    setEditsByStudentId((prev) => {
      const existing = prev[id] ?? {
        decision: currentRow?.decision ?? "present",
        score: currentRow?.score ?? "",
        notes: currentRow?.notes ?? "",
        secret_note: currentRow?.secret_note ?? "",
      };
      return {
        ...prev,
        [id]: { ...existing, ...patch },
      };
    });
  };

  const handleScoreChange = (id: string, value: string) => {
    if (value !== "" && (!/^\d*\.?\d{0,2}$/.test(value) || parseFloat(value) > MAX_SCORE)) return;
    upsertEdit(id, { score: value });
  };

  const handleNotesChange = (id: string, value: string) => {
    upsertEdit(id, { notes: value });
  };

  const handleSecretNoteChange = (id: string, value: string) => {
    upsertEdit(id, { secret_note: value });
  };

  const setDecision = (id: string, decision: AttendanceDecision) => {
    upsertEdit(id, { decision });
  };

  const markAllPresent = () => {
    if (locked) return;
    isUserModified.current = true;
    setMarkAllPresentFlag(true);
    setEditsByStudentId((prev) => {
      const next: Record<string, StudentDraftData> = {};
      for (const [sid, data] of Object.entries(prev)) {
        next[sid] = { ...data, decision: "present" };
      }
      return next;
    });
  };

  const handleIsExamChange = (val: boolean) => {
    if (locked) return;
    isUserModified.current = true;
    setIsExam(val);
  };

  const handleConfirm = () => {
    setShowConfirmModal(true);
  };

  const handleActualSubmit = () => {
    const statusIdMap = {
      present: 1,
      absent: 2,
      excused: 3,
    };

    const editedItems: SubmitSessionAttendanceItem[] = Object.entries(editsByStudentId).map(
      ([sid, edit]) => ({
        student_id: Number(sid),
        status_id: statusIdMap[edit.decision ?? "present"],
        comment: edit.notes || null,
        secret_note: edit.secret_note || null,
        points: showPoints
          ? Math.min(MAX_SCORE, Math.max(0, Math.round((parseFloat(edit.score || "0") || 0) * 100) / 100))
          : 0,
      })
    );

    const payload: SubmitSessionAttendancePayload = {
      attendance:
        !markAllPresentFlag && editedItems.length === 0
          ? currentPageRoster.map((s) => ({
              student_id: Number(s.id),
              status_id: statusIdMap[s.decision],
              comment: s.notes || null,
              secret_note: s.secret_note || null,
              points: showPoints
                ? Math.min(MAX_SCORE, Math.max(0, Math.round((parseFloat(s.score) || 0) * 100) / 100))
                : 0,
            }))
          : editedItems,
      is_exam: isExam ? 1 : 0,
      ...(markAllPresentFlag ? { mark_all_present: true } : {}),
    };

    submitAttendanceMutation.mutate(payload);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(meetingUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (isAttendanceLoading) {
    return (
      <div className="space-y-8 w-full pb-10">
        <div className="flex flex-col md:flex-row justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <Skeleton className="w-10 h-10 rounded-2xl" />
              <Skeleton className="h-8 w-48" />
            </div>
            <Skeleton className="h-4 w-72 ms-[52px]" />
          </div>
          <Skeleton className="w-48 h-10 rounded-2xl self-start" />
        </div>

        <div className="bg-card border border-border/50 rounded-[2rem] p-6 md:p-8 shadow-sm">
          <div className="flex justify-between items-center flex-wrap gap-4 mb-6 border-b border-border/50 pb-6">
            <div className="space-y-2">
              <Skeleton className="h-6 w-36" />
              <Skeleton className="h-4 w-48" />
            </div>
            <div className="flex gap-3">
              <Skeleton className="w-32 h-10 rounded-full" />
              <Skeleton className="w-24 h-10 rounded-full" />
            </div>
          </div>
          <div className="space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center p-4 border border-border/40 rounded-2xl">
                <div className="col-span-1 md:col-span-3 flex items-center gap-3">
                  <Skeleton className="w-8 h-8 rounded-full" />
                  <Skeleton className="h-5 w-32" />
                </div>
                <div className="col-span-1 md:col-span-3 flex gap-2">
                  <Skeleton className="h-8 w-16 rounded-lg" />
                  <Skeleton className="h-8 w-16 rounded-lg" />
                </div>
                <div className="col-span-1 md:col-span-2">
                  <Skeleton className="h-10 w-20 rounded-xl" />
                </div>
                <div className="col-span-1 md:col-span-4">
                  <Skeleton className="h-10 w-full rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const totalCount = attendanceData?.summary?.total ?? 0;
  const detectedCount = attendanceData?.summary?.detected_count ?? 0;
  const basePresentCount = markAllPresentFlag
    ? totalCount
    : attendanceData?.summary?.present_count ?? 0;

  let presentDelta = 0;
  for (const [sid, edit] of Object.entries(editsByStudentId)) {
    if (!edit.decision) continue;
    const baseline = markAllPresentFlag ? "present" : (baselineDecisionsRef.current[sid] ?? "present");
    if (baseline !== "present" && edit.decision === "present") presentDelta += 1;
    if (baseline === "present" && edit.decision !== "present") presentDelta -= 1;
  }
  const presentCount = Math.max(0, Math.min(totalCount, basePresentCount + presentDelta));

  return (
    <div className="animate-in fade-in duration-500 space-y-6 sm:space-y-8 w-full pb-10">
      {/* ── Page Header ─────────────────────────────────────────────────── */}
      <SessionHeader
        groupName={groupName}
        subtitle={subtitle}
        isEditingUrl={isEditingUrl}
        meetingUrl={meetingUrl}
        tempUrl={tempUrl}
        setTempUrl={setTempUrl}
        setIsEditingUrl={setIsEditingUrl}
        handleSaveUrl={handleSaveUrl}
        handleCopyLink={handleCopyLink}
        copied={copied}
        savingUrl={savingUrl}
        t={t}
      />

      {/* ── Smart Attendance & Grades Table (Paginated) ─────────────────── */}
      <SessionRosterTable
        roster={currentPageRoster}
        totalCount={totalCount}
        detectedCount={detectedCount}
        presentCount={presentCount}
        locked={locked}
        isFetching={isAttendanceFetching}
        searchQuery={searchInput}
        onSearchChange={setSearchInput}
        statusFilter={statusFilter}
        onStatusFilterChange={(val) => {
          setStatusFilter(val);
          setPage(1);
        }}
        pagination={attendanceData?.pagination}
        onPageChange={setPage}
        isRTL={isRTL}
        markAllPresent={markAllPresent}
        setDecision={setDecision}
        handleScoreChange={handleScoreChange}
        handleNotesChange={handleNotesChange}
        handleSecretNoteChange={handleSecretNoteChange}
        setSelectedStudentDetails={setSelectedStudentDetails}
        handleConfirm={handleConfirm}
        isPending={submitAttendanceMutation.isPending}
        maxScore={MAX_SCORE}
        t={t}
        hasPoints={showPoints}
        isExam={isExam}
        onIsExamChange={handleIsExamChange}
      />

      {/* Confirm Submit Dialog */}
      <ConfirmSubmitModal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        onConfirm={handleActualSubmit}
        isPending={submitAttendanceMutation.isPending}
      />

      {/* Student Details Sidebar */}
      <StudentDetailsSidebar
        student={selectedStudentDetails}
        sessionId={sessionId}
        setSelectedStudentDetails={setSelectedStudentDetails}
        maxScore={MAX_SCORE}
        getGradeLabel={(score, max) => getGradeLabel(score, max, t)}
        t={t}
      />
    </div>
  );
}
