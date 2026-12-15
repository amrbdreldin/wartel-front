"use client";

import { useState } from "react";
import { Video, Calendar, BookOpen, ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import Link from "next/link";
import { studentService } from "@/services/student.service";
import type { DashboardStudentSession } from "@/types/student.types";
import { toast } from "sonner";

interface NextSessionCardProps {
  todaySessions?: DashboardStudentSession[];
  nextSession?: DashboardStudentSession | null;
}

export function NextSessionCard({ todaySessions, nextSession }: NextSessionCardProps) {
  const t = useTranslations();
  const params = useParams();
  const locale = params.locale as string;
  const [joiningSessionId, setJoiningSessionId] = useState<number | null>(null);
  const [joinedSessionIds, setJoinedSessionIds] = useState<Record<number, boolean>>({});

  const sessions: DashboardStudentSession[] =
    Array.isArray(todaySessions) && todaySessions.length > 0
      ? todaySessions
      : nextSession
        ? [nextSession]
        : [];

  const handleJoinSession = async (session: DashboardStudentSession) => {
    const sessionId = session?.id;
    const canJoin = Boolean(session?.can_join);
    const meetingUrl = session?.url;

    if (!sessionId) {
      toast.error(t("student.errorRegisteringAttendance"));
      return;
    }

    if (!canJoin) {
      toast.error(t("student.buttonActiveBefore"));
      return;
    }

    if (!meetingUrl) {
      toast.error(t("student.meetingInstructionsNotReady") || "No meeting link available.");
      return;
    }

    setJoiningSessionId(Number(sessionId));
    try {
      const payload = {
        session_id: Number(sessionId),
      };
      const response = await studentService.submitSessionAttendance(payload);

      if (response && response.success !== false) {
        if (response?.data?.status_id === 2 && response?.data?.absence_reason) {
          toast.warning(response.data.absence_reason);
        } else {
          toast.success(t("student.attendanceRegistered") || "Attendance recorded successfully!");
        }
        setJoinedSessionIds((prev) => ({ ...prev, [Number(sessionId)]: true }));
        window.open(meetingUrl, "_blank", "noopener,noreferrer");
      } else {
        toast.error(response?.message || t("student.errorRegisteringAttendance") || "Failed to record attendance.");
      }
    } catch (error: any) {
      console.error("Failed to register attendance", error);
      toast.error(t("student.errorRegisteringAttendance") || "Failed to record attendance.");
    } finally {
      setJoiningSessionId(null);
    }
  };

  return (
    <div className="bg-card rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-border/50 shadow-[0_8px_30px_rgb(0,0,0,0.02)] hover:shadow-[0_20px_40px_rgb(0,0,0,0.05)] dark:hover:shadow-[0_20px_40px_rgb(0,0,0,0.25)] hover:-translate-y-1.5 transition-all duration-500 group flex flex-col h-full relative overflow-hidden">

      {/* Premium glow effects */}
      <div className="hidden md:block absolute -end-20 -top-20 w-44 h-44 bg-success-500/5 rounded-full blur-3xl pointer-events-none group-hover:bg-success-500/10 transition-colors duration-500" />
      <div className="hidden md:block absolute -start-20 -bottom-20 w-44 h-44 bg-primary/5 rounded-full blur-3xl pointer-events-none group-hover:bg-primary/10 transition-colors duration-500" />

      {/* Header: Icon + Title + Count Badge */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-tr from-success-500/20 to-success-500/5 text-success-600 flex items-center justify-center text-2xl mb-3 group-hover:rotate-12 group-hover:scale-115 transition-all duration-500 border border-success-500/15 shadow-[0_8px_20px_rgba(16,185,129,0.05)]">
            <Video className="h-6 w-6" />
          </div>
          <h3 className="font-extrabold text-base sm:text-lg text-foreground tracking-tight text-start">
            {sessions.length > 1 ? t("student.todaySessions") : t("student.nextSession")}
          </h3>
        </div>

        {sessions.length > 1 && (
          <span className="inline-flex items-center justify-center min-w-[2rem] h-7 px-2.5 rounded-full bg-success-500/10 text-success-600 text-xs font-extrabold border border-success-500/20 shrink-0">
            {sessions.length}
          </span>
        )}
      </div>

      {/* Sessions List or Empty State */}
      {sessions.length > 0 ? (
        <div
          className={`space-y-3 my-3 flex-1 ${
            sessions.length > 1 ? "lg:max-h-[420px] lg:overflow-y-auto lg:pe-1" : "flex flex-col justify-center"
          }`}
        >
          {sessions.map((session) => {
            const sessionId = Number(session.id);
            const meetingUrl = session.url;
            const canJoin = Boolean(session.can_join);
            const isJoining = joiningSessionId === sessionId;
            const hasJoined = Boolean(joinedSessionIds[sessionId]);

            return (
              <div
                key={sessionId}
                className="bg-muted/40 border border-border/30 rounded-2xl p-3.5 sm:p-4 space-y-3 flex flex-col justify-between text-start"
              >
                <div className="space-y-2 min-w-0">
                  {session.group_name && (
                    <div className="flex items-start gap-2 min-w-0">
                      <BookOpen className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                      <span className="text-xs sm:text-sm font-extrabold text-foreground leading-snug break-words min-w-0">
                        {session.group_name}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground min-w-0">
                    <Calendar className="w-4 h-4 text-primary shrink-0" />
                    <span className="break-words min-w-0" dir="ltr">
                      {session.scheduled_at}
                    </span>
                  </div>

                  {canJoin ? (
                    <div className="relative flex items-center gap-2 text-[11px] font-extrabold text-success-600 uppercase tracking-wider">
                      <span className="relative flex w-2 h-2 shrink-0">
                        <span className="w-2 h-2 rounded-full bg-success-500 animate-ping absolute inset-0" />
                        <span className="w-2 h-2 rounded-full bg-success-500 relative" />
                      </span>
                      <span>{t("student.availableNow") || "متاح الآن"}</span>
                    </div>
                  ) : (
                    <p className="text-[11px] font-bold text-muted-foreground leading-relaxed">
                      {t("student.buttonActiveBefore")}
                    </p>
                  )}
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => handleJoinSession(session)}
                    disabled={isJoining || !meetingUrl || !canJoin}
                    className="w-full min-h-[44px] py-2.5 sm:py-3 px-3 rounded-xl bg-gradient-to-r from-success-600 to-[#047857] hover:from-[#047857] hover:to-success-600 hover:shadow-[0_8px_20px_rgba(16,185,129,0.3)] hover:-translate-y-0.5 active:translate-y-0 text-white text-center text-sm font-extrabold transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-md disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:translate-y-0"
                  >
                    {isJoining ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    ) : (
                      <Video className={`w-4 h-4 shrink-0 ${meetingUrl && canJoin ? "animate-pulse" : ""}`} />
                    )}
                    <span className={isJoining ? "text-xs font-bold leading-normal px-1" : ""}>
                      {isJoining
                        ? t("student.joiningSession") || "Joining..."
                        : t("student.joinSession")}
                    </span>
                  </button>

                  {meetingUrl && (
                    <div
                      className={`mt-2.5 transition-all duration-500 overflow-hidden ${
                        hasJoined ? "max-h-24 opacity-100" : "max-h-0 opacity-0"
                      }`}
                    >
                      <p className="text-[10px] text-muted-foreground text-center mb-1.5 font-medium">
                        {t("student.meetingLinkFallback") || "إذا لم تُحوَّل تلقائياً؟ اضغط على الرابط أدناه:"}
                      </p>
                      <a
                        href={meetingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block w-full min-h-[40px] flex items-center justify-center text-center text-xs font-bold text-[#007070] dark:text-[#00b3b3] border border-primary/20 hover:border-primary/40 px-3 py-2 rounded-xl bg-primary/5 hover:bg-primary/10 transition-all duration-300 truncate"
                      >
                        🔗 {meetingUrl}
                      </a>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <>
          <div className="flex-1 flex flex-col justify-between my-3 min-h-[160px]">
            <div className="flex flex-col items-center justify-center p-6 text-center border border-dashed border-border/80 rounded-2xl bg-muted/20 flex-grow transition-all duration-300 hover:bg-muted/30">
              <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-success-500/20 to-success-500/5 text-success-600 flex items-center justify-center mb-3 shadow-[0_4px_12px_rgba(16,185,129,0.05)] border border-success-500/10 group-hover:scale-105 transition-transform duration-300">
                <Video className="w-5 h-5" />
              </div>
              <p className="text-xs font-extrabold text-foreground leading-relaxed">
                {t("student.noUpcomingSession")}
              </p>
              <p className="text-[10px] text-muted-foreground/80 mt-1 max-w-[200px] leading-relaxed">
                {t("student.noUpcomingSessionDesc")}
              </p>
            </div>
          </div>

          <div className="mt-auto pt-2">
            <Link
              href={`/${locale}/student/excuses`}
              className="text-xs font-extrabold text-[#007070] dark:text-[#00b3b3] hover:text-primary-dark inline-flex items-center justify-center gap-2 group/link border border-primary/20 hover:border-primary/40 px-4 min-h-[44px] py-3 rounded-xl bg-primary/5 hover:bg-primary/10 w-full transition-all duration-300 shadow-sm"
            >
              <span>{t("student.submitExcuse")}</span>
              {locale === "ar" ? (
                <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover/link:-translate-x-1" />
              ) : (
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover/link:translate-x-1" />
              )}
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
