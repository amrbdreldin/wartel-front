"use client";

import { useTranslations, useLocale } from "next-intl";
import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { teacherService } from "@/services/teacher.service";
import { useTeacherSessionAttendance, useTeacherDashboard } from "@/hooks/api/useTeacherQueries";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import type { SubmitSessionAttendancePayload } from "@/types/teacher.types";
import {
  getSessionDraft,
  saveSessionDraft,
  clearSessionDraft,
  type StudentDraftData,
} from "@/utils/sessionDraftStorage";

import { SessionHeader } from "./_components/SessionHeader";
import { SessionRosterTable } from "./_components/SessionRosterTable";
import { StudentDetailsSidebar } from "./_components/StudentDetailsSidebar";
import { ConfirmSubmitModal } from "./_components/ConfirmSubmitModal";

// ─── Types & Constants ───────────────────────────────────────────────────────

type AttendanceDecision = "present" | "excused" | "absent";

interface StudentRecord {
  id: string;
  name: string;
  loginTime: string | null;
  absenceReason?: string | null;
  decision: AttendanceDecision;
  score: string;
  notes: string;
  secret_note: string;
  group: string;
  subject: string;
}

const MAX_SCORE = 100;
const MEET_LINK = "";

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

// ─── Component ───────────────────────────────────────────────────────────────

export default function TeacherSessionsPage() {
  const t = useTranslations("teacherBoard");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const searchParams = useSearchParams();

  const { data: dashboardData, isLoading: isDashboardLoading } = useTeacherDashboard();

  const rawSessionId = searchParams.get("session") || searchParams.get("sessionId");
  const urlSessionId = (rawSessionId === "undefined" || rawSessionId === "null") ? "" : (rawSessionId || "");

  const rawGroupId = searchParams.get("group") || searchParams.get("groupId");
  const groupId = (rawGroupId === "undefined" || rawGroupId === "null") ? "" : (rawGroupId || "");

  // Resolve session ID
  let resolvedSessionId = urlSessionId || "";
  if (!resolvedSessionId && groupId && dashboardData?.today_sessions) {
    const matchingSession = dashboardData.today_sessions.find((s) => {
      const isGroupIdMatch = s.group_id ? String(s.group_id) === String(groupId) : false;
      const isIdMatch = String(s.id) === String(groupId);
      
      // Fallback matching by comparing names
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

  // Final fallback to "2" only if dashboard has loaded and we still have no session ID
  const sessionId = resolvedSessionId || (isDashboardLoading ? "" : "2");

  const [meetingUrl, setMeetingUrl] = useState(MEET_LINK);
  const [isEditingUrl, setIsEditingUrl] = useState(false);
  const [tempUrl, setTempUrl] = useState(MEET_LINK);
  const [savingUrl, setSavingUrl] = useState(false);



  const [roster, setRoster] = useState<StudentRecord[]>([]);
  const [locked, setLocked] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [isExam, setIsExam] = useState(false);

  const isUserModified = useRef(false);
  const hasNotifiedDraftRestored = useRef(false);

  const [selectedStudentDetails, setSelectedStudentDetails] = useState<StudentRecord | null>(null);

  const { data: attendanceRes, isLoading: isAttendanceLoading, refetch: refetchAttendance } = useTeacherSessionAttendance(sessionId, {
    refetchInterval: 120000, // Poll every 2 minutes
    refetchIntervalInBackground: false, // Pause when tab is hidden
  });

  // Resolve group ID from dashboard or attendance API if query param is session ID or empty
  let resolvedGroupId = groupId;
  if ((!resolvedGroupId || resolvedGroupId === sessionId) && dashboardData) {
    const matchingSession = (dashboardData.today_sessions || []).find(
      (s) => String(s.session_id || s.id) === String(sessionId)
    );
    if (matchingSession) {
      const gId = matchingSession.group_id || matchingSession.group?.id;
      if (gId) {
        resolvedGroupId = String(gId);
      } else {
        // Fallback: match by group name
        const matchingGroup = (dashboardData.groups || []).find(
          (g) => g.name === matchingSession.group_name || g.name === matchingSession.name
        );
        if (matchingGroup) {
          resolvedGroupId = String(matchingGroup.id);
        }
      }
    }
  }
  if (!resolvedGroupId || resolvedGroupId === sessionId) {
    const sessionObj = attendanceRes?.[0]?.session;
    const apiGroupId = sessionObj?.group_id || sessionObj?.group?.id;
    if (apiGroupId) {
      resolvedGroupId = String(apiGroupId);
    }
  }

  // Resolve group name from dashboard, group details or attendance data
  let resolvedGroupName = "";

  if (dashboardData) {
    // 1. Try to find the matching group in groups list by resolvedGroupId
    if (resolvedGroupId) {
      const matchingGroup = (dashboardData.groups || []).find(
        (g) => String(g.id) === String(resolvedGroupId)
      );
      if (matchingGroup) {
        resolvedGroupName = matchingGroup.name;
      }
    }

    // 2. Try to find in today_sessions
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

  // 3. Try to get it from the attendance API response
  if (!resolvedGroupName && attendanceRes && attendanceRes.length > 0) {
    const sessionObj = attendanceRes[0].session;
    if (sessionObj) {
      resolvedGroupName = sessionObj.group?.name || sessionObj.group_name || sessionObj.name || "";
    }
  }

  // 4. Determine if this session has points (or is marked as an exam, always out of 100)
  let hasPoints = false;
  if (dashboardData?.today_sessions) {
    const sessionMatch = dashboardData.today_sessions.find(
      (s) => String(s.session_id || s.id) === String(sessionId)
    );
    if (sessionMatch?.has_points === "yes" || sessionMatch?.has_points === true) {
      hasPoints = true;
    }
  }
  const showPoints = hasPoints || isExam;

  const groupName = resolvedGroupName
    ? (resolvedGroupName === "مجموعة النور" || resolvedGroupName === "Al-Noor Group" ? t("groupNoor") : resolvedGroupName)
    : (resolvedGroupId === "24711"
        ? t("groupNoor")
        : (resolvedGroupId
            ? t("groupNo", { id: resolvedGroupId })
            : t("allGroups")
          )
      );
  const trackName = t("trackTajweed");
  
  const today = new Date();
  const formattedDate = today.toLocaleDateString(locale === "ar" ? "ar-EG" : "en-US", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });

  const subtitle = t("sessionSubtitle", { date: formattedDate, track: trackName });

  // Reset roster, locked, and draft state when session ID changes to avoid leaking states across sessions
  useEffect(() => {
    setRoster([]);
    setLocked(false);
    isUserModified.current = false;
    hasNotifiedDraftRestored.current = false;
  }, [sessionId]);

  // Auto-lock table if attendance has already been recorded in database
  useEffect(() => {
    if (Array.isArray(attendanceRes) && attendanceRes.length > 0) {
      const isAlreadyRecorded = attendanceRes.some(
        (record) => record?.recorded_by !== null && record?.recorded_by !== undefined
      );
      if (isAlreadyRecorded) {
        setLocked(true);
        if (sessionId) {
          clearSessionDraft(sessionId);
        }
      }
    }
  }, [attendanceRes, sessionId]);

  // Sync state when attendance API responds
  useEffect(() => {
    if (Array.isArray(attendanceRes)) {
      const isAlreadyRecorded = attendanceRes.some(
        (record) => record?.recorded_by !== null && record?.recorded_by !== undefined
      );

      const mapped = attendanceRes
        .filter((record) => record && record.student_id != null)
        .map((record) => {
          const rawPoints = parseFloat(String(record.points ?? ""));
          const points = Number.isFinite(rawPoints) ? Math.round(rawPoints * 100) / 100 : 0;
          let decision: AttendanceDecision = "present";
          if (record.status_id === "2" || record.status_id === 2 || record.status?.name === "absent") {
            decision = "absent";
          } else if (record.status_id === "3" || record.status_id === 3 || record.status?.name === "excused") {
            decision = "excused";
          }

          return {
            id: String(record.student_id),
            name: record.student?.full_name || (locale === "ar" ? `طالب #${record.student_id}` : `Student #${record.student_id}`),
          loginTime:
            record.joined_at_formatted ||
            ((record.status_id === 1 || record.status_id === "1" || record.status?.name === "present")
              ? "دخلن للرابط"
              : null),
          absenceReason: record.absence_reason || null,
          decision,
          // API returns points like "0.00"; show 0 as an empty field (empty is submitted as 0)
          score: points ? points.toString() : "",
          notes: record.comment || "",
          secret_note: record.secret_note || "",
          group: resolvedGroupName 
            ? (resolvedGroupName === "مجموعة النور" || resolvedGroupName === "Al-Noor Group" ? t("groupNoor") : resolvedGroupName) 
            : (resolvedGroupId === "24711" 
                ? t("groupNoor") 
                : (resolvedGroupId 
                    ? t("groupNo", { id: resolvedGroupId }) 
                    : t("sessionNo", { id: record.session_id })
                  )
              ),
          subject: "التلاوة والتجويد",
        };
      });

      setRoster((prevRoster) => {
        // Initial load or after session reset
        if (!prevRoster || prevRoster.length === 0) {
          if (!isAlreadyRecorded && sessionId) {
            const draft = getSessionDraft(sessionId);
            if (draft && draft.students && Object.keys(draft.students).length > 0) {
              if (typeof draft.isExam === "boolean") {
                setIsExam(draft.isExam);
              }
              if (!hasNotifiedDraftRestored.current) {
                hasNotifiedDraftRestored.current = true;
                toast.info(t("draftRestored") || "تمت استعادة المسودة المحفوظة لهذا اليوم بنجاح");
              }
              return mapped.map((student) => {
                const studentDraft = draft.students[student.id];
                if (!studentDraft) return student;
                return {
                  ...student,
                  decision: studentDraft.decision ?? student.decision,
                  score: studentDraft.score !== undefined && studentDraft.score !== "0" ? studentDraft.score : student.score,
                  notes: studentDraft.notes !== undefined ? studentDraft.notes : student.notes,
                  secret_note: studentDraft.secret_note !== undefined ? studentDraft.secret_note : student.secret_note,
                };
              });
            }
          }
          return mapped;
        }

        // Merge incoming records to preserve unsaved teacher modifications while capturing new student check-ins
        return mapped.map((newStudent) => {
          const existingStudent = prevRoster.find((s) => s.id === newStudent.id);
          if (!existingStudent) {
            return newStudent;
          }

          // Check if student newly checked in on the backend
          const hasNewLogin = newStudent.loginTime !== null && existingStudent.loginTime === null;

          return {
            ...existingStudent,
            group: newStudent.group,
            loginTime: newStudent.loginTime || existingStudent.loginTime,
            decision: hasNewLogin ? "present" : existingStudent.decision,
          };
        });
      });
    }
  }, [attendanceRes, resolvedGroupId, resolvedGroupName, sessionId, t, locale]);

  // Sync Meeting URL if present (with fallbacks if roster is empty)
  useEffect(() => {
    // 1. Try to get it from attendance records
    const sessionData = attendanceRes?.[0]?.session;
    let resolvedUrl = sessionData?.url || sessionData?.meeting_link;

    // 2. Try to get it from the matching session in dashboard today_sessions
    if (!resolvedUrl && dashboardData?.today_sessions) {
      const matchingSession = dashboardData.today_sessions.find(
        (s) => String(s.session_id || s.id) === String(sessionId)
      );
      if (matchingSession) {
        resolvedUrl = matchingSession.url || matchingSession.meeting_link;
      }
    }

    if (resolvedUrl) {
      setMeetingUrl(resolvedUrl);
      setTempUrl(resolvedUrl);
    }
  }, [attendanceRes, dashboardData, sessionId]);

  // Submit Attendance Mutation
  const queryClient = useQueryClient();
  const submitAttendanceMutation = useMutation({
    mutationFn: (payload: SubmitSessionAttendancePayload) => teacherService.submitSessionAttendance(sessionId, payload),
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

  const buildStudentsDraft = (currentRoster: StudentRecord[]): Record<string, StudentDraftData> => {
    const draft: Record<string, StudentDraftData> = {};
    for (const s of currentRoster) {
      draft[s.id] = {
        decision: s.decision,
        score: s.score,
        notes: s.notes,
        secret_note: s.secret_note,
      };
    }
    return draft;
  };

  // Debounced auto-save to localStorage when teacher modifies anything
  useEffect(() => {
    if (!isUserModified.current || !sessionId || locked || roster.length === 0) return;

    const timer = setTimeout(() => {
      saveSessionDraft(sessionId, {
        students: buildStudentsDraft(roster),
        isExam,
      });
    }, 300);

    return () => clearTimeout(timer);
  }, [roster, isExam, sessionId, locked]);

  // Synchronous flush before page unload or refresh
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (isUserModified.current && sessionId && !locked && roster.length > 0) {
        saveSessionDraft(sessionId, {
          students: buildStudentsDraft(roster),
          isExam,
        });
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [roster, isExam, sessionId, locked]);

  const handleScoreChange = (id: string, value: string) => {
    if (value !== "" && (!/^\d*\.?\d{0,2}$/.test(value) || parseFloat(value) > MAX_SCORE)) return;
    isUserModified.current = true;
    setRoster((prev) => prev.map((s) => (s.id === id ? { ...s, score: value } : s)));
  };

  const handleNotesChange = (id: string, value: string) => {
    isUserModified.current = true;
    setRoster((prev) => prev.map((s) => (s.id === id ? { ...s, notes: value } : s)));
  };

  const handleSecretNoteChange = (id: string, value: string) => {
    isUserModified.current = true;
    setRoster((prev) => prev.map((s) => (s.id === id ? { ...s, secret_note: value } : s)));
  };

  const setDecision = (id: string, decision: AttendanceDecision) => {
    if (locked) return;
    isUserModified.current = true;
    setRoster((prev) => prev.map((s) => (s.id === id ? { ...s, decision } : s)));
  };

  const markAllPresent = () => {
    if (locked) return;
    isUserModified.current = true;
    setRoster((prev) => prev.map((s) => ({ ...s, decision: "present" })));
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

    const payload: SubmitSessionAttendancePayload = {
      attendance: roster.map((s) => ({
        student_id: Number(s.id),
        status_id: statusIdMap[s.decision],
        comment: s.notes || null,
        secret_note: s.secret_note || null,
        points: showPoints ? Math.min(MAX_SCORE, Math.max(0, Math.round((parseFloat(s.score) || 0) * 100) / 100)) : 0,
      })),
      is_exam: isExam ? 1 : 0,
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
        {/* Header Skeleton */}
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


        {/* Table Skeleton */}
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
            <div className="grid grid-cols-12 gap-4 pb-2 border-b border-border/50 hidden md:grid">
              <Skeleton className="col-span-3 h-4" />
              <Skeleton className="col-span-3 h-4" />
              <Skeleton className="col-span-2 h-4" />
              <Skeleton className="col-span-3 h-4" />
              <Skeleton className="col-span-1 h-4" />
            </div>
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center p-4 border border-border/40 rounded-2xl">
                <div className="col-span-1 md:col-span-3 flex items-center gap-3">
                  <Skeleton className="w-8 h-8 rounded-full" />
                  <Skeleton className="h-5 w-32" />
                </div>
                <div className="col-span-1 md:col-span-3 flex gap-2">
                  <Skeleton className="h-8 w-16 rounded-lg" />
                  <Skeleton className="h-8 w-16 rounded-lg" />
                  <Skeleton className="h-8 w-16 rounded-lg" />
                </div>
                <div className="col-span-1 md:col-span-2">
                  <Skeleton className="h-10 w-20 rounded-xl" />
                </div>
                <div className="col-span-1 md:col-span-3">
                  <Skeleton className="h-10 w-full rounded-xl" />
                </div>
                <div className="col-span-1 md:col-span-1 flex justify-end">
                  <Skeleton className="w-8 h-8 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const filteredRoster = roster;

  const detectedCount = filteredRoster.filter((s) => s.loginTime !== null).length;
  const presentCount = filteredRoster.filter((s) => s.decision === "present").length;

  return (
    <div className="animate-in fade-in duration-500 space-y-8 w-full pb-10">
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

      {/* ── Smart Attendance & Grades Table ─────────────────────────────── */}
      <SessionRosterTable
        filteredRoster={filteredRoster}
        detectedCount={detectedCount}
        presentCount={presentCount}
        locked={locked}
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
