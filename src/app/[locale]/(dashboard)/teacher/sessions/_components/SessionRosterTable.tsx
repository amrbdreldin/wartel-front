"use client";

import React from "react";
import {
  AlertTriangle,
  Users,
  CheckCircle2,
  XCircle,
  MessageSquare,
  History,
  Loader2,
  Save,
  Search,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { PaginationMeta } from "@/types/teacher.types";

export interface StudentRecord {
  id: string;
  name: string;
  loginTime: string | null;
  absenceReason?: string | null;
  decision: "present" | "excused" | "absent";
  score: string;
  notes: string;
  secret_note: string;
  group: string;
  subject: string;
}

export type AttendanceStatusFilter = "all" | "present" | "absent" | "excused";

interface SessionRosterTableProps {
  roster: StudentRecord[];
  totalCount: number;
  detectedCount: number;
  presentCount: number;
  locked: boolean;
  isFetching?: boolean;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  statusFilter: AttendanceStatusFilter;
  onStatusFilterChange: (val: AttendanceStatusFilter) => void;
  pagination?: PaginationMeta;
  onPageChange: (page: number) => void;
  isRTL: boolean;
  markAllPresent: () => void;
  setDecision: (id: string, decision: "present" | "excused" | "absent") => void;
  handleScoreChange: (id: string, value: string) => void;
  handleNotesChange: (id: string, value: string) => void;
  handleSecretNoteChange: (id: string, value: string) => void;
  setSelectedStudentDetails: (student: StudentRecord) => void;
  handleConfirm: () => void;
  isPending: boolean;
  maxScore: number;
  t: (key: string, values?: Record<string, string | number>) => string;
  hasPoints: boolean;
  isExam: boolean;
  onIsExamChange: (val: boolean) => void;
}

export function SessionRosterTable({
  roster,
  totalCount,
  detectedCount,
  presentCount,
  locked,
  isFetching = false,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  pagination,
  onPageChange,
  isRTL,
  markAllPresent,
  setDecision,
  handleScoreChange,
  handleNotesChange,
  handleSecretNoteChange,
  setSelectedStudentDetails,
  handleConfirm,
  isPending,
  maxScore,
  t,
  hasPoints,
  isExam,
  onIsExamChange,
}: SessionRosterTableProps) {
  const currentPage = pagination?.current_page ?? 1;
  const lastPage = pagination?.last_page ?? 1;

  const filterTabs: Array<{ key: AttendanceStatusFilter; label: string }> = [
    { key: "all", label: t("filterAll") || "الكل" },
    { key: "present", label: t("present") || "حاضرة" },
    { key: "absent", label: t("absent") || "غائبة" },
    { key: "excused", label: t("excused") || "غائبة بعذر" },
  ];

  return (
    <div className="bg-card border border-border rounded-2xl sm:rounded-3xl overflow-hidden shadow-sm">
      {/* Alert banner */}
      <div className="flex items-start gap-3 bg-warning-500/10 border-b border-warning-500/20 px-4 sm:px-6 py-3.5">
        <AlertTriangle className="w-5 h-5 text-warning-600 dark:text-warning-400 shrink-0 mt-0.5" />
        <p className="text-xs sm:text-sm text-warning-800 dark:text-warning-300 font-bold leading-relaxed">
          {t("smartAttendanceAlert")}
        </p>
      </div>

      {/* Table toolbar */}
      <div className="flex flex-col gap-3.5 px-4 sm:px-6 py-4 bg-muted/30 border-b border-border">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3 sm:gap-4 text-xs sm:text-sm text-muted-foreground font-semibold flex-wrap">
            <span className="flex items-center gap-1.5">
              <Users className="w-4 h-4 text-primary" />
              {t("totalStudentsCount", { count: totalCount })}
            </span>
            <span>•</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-extrabold">
              {t("joinedLinkCount", { count: detectedCount })}
            </span>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Search box for roster (server-side) */}
            <div className="relative flex-1 sm:flex-initial min-w-[180px] sm:min-w-[220px]">
              <Search className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={t("searchStudent") || "بحث عن طالب..."}
                className="w-full min-h-[40px] ps-9 pe-8 py-2 text-xs sm:text-sm bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary text-foreground"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  aria-label="Clear search"
                  className="absolute end-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Exam Attendance Checkbox */}
            <label
              className={cn(
                "flex items-center gap-2 min-h-[40px] px-3 py-2 bg-background border border-border text-xs sm:text-sm font-bold rounded-xl transition-all shadow-xs cursor-pointer select-none group/exam",
                locked && "opacity-40 cursor-not-allowed",
                isExam && "bg-primary/10 border-primary text-primary"
              )}
            >
              <div className="relative">
                <input
                  type="checkbox"
                  checked={isExam}
                  onChange={(e) => onIsExamChange(e.target.checked)}
                  disabled={locked}
                  className="peer sr-only"
                  id="is-exam-checkbox"
                />
                <div
                  className={cn(
                    "w-4 h-4 rounded-md border-2 border-border transition-all flex items-center justify-center",
                    "peer-focus-visible:ring-2 peer-focus-visible:ring-primary/30",
                    "group-hover/exam:border-primary/60",
                    isExam ? "bg-primary border-primary" : "bg-background"
                  )}
                >
                  {isExam && (
                    <svg className="w-2.5 h-2.5 text-primary-foreground" viewBox="0 0 12 12" fill="none">
                      <path d="M2 6L5 9L10 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </div>
              </div>
              <span>{t("isExamAttendance")}</span>
            </label>

            {/* Mark All Present */}
            <button
              type="button"
              onClick={markAllPresent}
              disabled={locked}
              className="flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-black rounded-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-xs active:scale-95 shrink-0 w-full sm:w-auto"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{t("markAllPresent")}</span>
            </button>
          </div>
        </div>

        {/* Status Filter Strip */}
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          {filterTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => onStatusFilterChange(tab.key)}
              className={cn(
                "min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap border transition-all shrink-0",
                statusFilter === tab.key
                  ? "bg-primary text-primary-foreground border-primary shadow-xs"
                  : "bg-background text-muted-foreground border-border hover:text-foreground hover:bg-muted/60"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Fetching progress bar */}
      <div className="relative">
        {isFetching && (
          <div className="absolute top-0 inset-x-0 h-1 bg-primary/20 overflow-hidden z-20">
            <div className="h-full bg-primary animate-pulse w-full" />
          </div>
        )}

        {roster.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-muted-foreground">
              {t("noMatchingRecords") || "لا توجد سجلات مطابقة لهذا الفلتر"}
            </p>
            {(searchQuery || statusFilter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  onSearchChange("");
                  onStatusFilterChange("all");
                }}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-primary/10 text-primary text-xs font-bold hover:bg-primary/20 transition-colors"
              >
                {t("resetFilter") || "عرض جميع السجلات"}
              </button>
            )}
          </div>
        ) : (
          <>
            {/* ════════════════════════════════════════════════════════════════════════
                DESKTOP & TABLET VIEW: Wide Responsive Table (hidden on mobile)
                ════════════════════════════════════════════════════════════════════════ */}
            <div className={cn("hidden md:block overflow-x-auto transition-opacity", isFetching && "opacity-70")}>
              <table className="w-full">
                <thead className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wider font-extrabold border-b border-border/60">
                  <tr>
                    <th className="px-4 py-3.5 text-start">{t("studentName")}</th>
                    <th className="px-2 py-3.5 text-center">{t("group")}</th>
                    <th className="px-2 py-3.5 text-center">{t("subjectExam")}</th>
                    <th className="px-2 py-3.5 text-center">{t("loginTime")}</th>
                    <th className="px-2 py-3.5 text-center min-w-[270px]">{t("finalDecision")}</th>
                    {hasPoints && <th className="px-2 py-3.5 text-center min-w-[90px]">{t("scoreLabel")} / {maxScore}</th>}
                    <th className="px-3 py-3.5 text-start min-w-[140px]">{t("additionalNotes")}</th>
                    <th className="px-3 py-3.5 text-start min-w-[160px]">{t("privateNote")}</th>
                    <th className="px-3 py-3.5 text-center min-w-[110px]">
                      <span className="flex items-center justify-center gap-1">
                        <History className="w-3.5 h-3.5 text-primary" />
                        <span>{t("details") || "التفاصيل"}</span>
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {roster.map((student) => {
                    const isDetected = student.loginTime !== null;
                    return (
                      <tr
                        key={student.id}
                        className={cn(
                          "transition-colors hover:bg-muted/30 group",
                          !isDetected && "opacity-80"
                        )}
                      >
                        {/* Name */}
                        <td className="px-4 py-3.5 align-middle">
                          <div className={cn("font-bold text-sm text-foreground", !isDetected && "text-muted-foreground")}>
                            {student.name}
                          </div>
                          {!isDetected && (
                            <span className="text-[11px] text-muted-foreground block mt-0.5">{t("notDetected")}</span>
                          )}
                        </td>

                        {/* Group */}
                        <td className="px-2 py-3.5 text-center align-middle text-xs font-semibold text-muted-foreground">
                          {student.group}
                        </td>

                        {/* Subject */}
                        <td className="px-2 py-3.5 text-center align-middle text-xs font-semibold text-muted-foreground whitespace-nowrap">
                          {student.subject}
                        </td>

                        {/* Login Time */}
                        <td className="px-2 py-3.5 text-center align-middle">
                          {student.loginTime ? (
                            <span
                              className={cn(
                                "font-extrabold text-xs px-2 py-0.5 rounded-lg border whitespace-nowrap",
                                student.absenceReason
                                  ? "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20"
                                  : "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
                              )}
                            >
                              {student.loginTime}
                            </span>
                          ) : (
                            <span className="text-muted-foreground text-xs">--</span>
                          )}
                        </td>

                        {/* Decision */}
                        <td className="px-2 py-3.5 align-middle">
                          <div className="flex flex-col items-center gap-1.5">
                            <div className="flex bg-muted/60 rounded-xl p-1 w-max mx-auto border border-border/50 shadow-inner gap-1">
                              <button
                                type="button"
                                onClick={() => setDecision(student.id, "present")}
                                disabled={locked}
                                className={cn(
                                  "flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all text-muted-foreground hover:text-emerald-600",
                                  student.decision === "present" &&
                                    "bg-emerald-600 text-white shadow-xs hover:bg-emerald-700 hover:text-white"
                                )}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{t("present")}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setDecision(student.id, "absent")}
                                disabled={locked}
                                className={cn(
                                  "flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all text-muted-foreground hover:text-destructive",
                                  student.decision === "absent" &&
                                    "bg-destructive text-white shadow-xs hover:bg-destructive/90 hover:text-white"
                                )}
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>{t("absent")}</span>
                              </button>
                            </div>
                            {student.absenceReason && (
                              <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded-lg text-center break-words max-w-[240px]">
                                {student.absenceReason}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Score Input */}
                        {hasPoints && (
                          <td className="px-2 py-3.5 text-center align-middle">
                            <input
                              type="text"
                              inputMode="decimal"
                              value={student.score}
                              onChange={(e) => handleScoreChange(student.id, e.target.value)}
                              placeholder={`-- / ${maxScore}`}
                              disabled={locked}
                              className="w-20 text-center font-black text-sm border border-border/60 rounded-xl py-1 px-2 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition-all bg-background mx-auto text-foreground disabled:opacity-60 disabled:cursor-not-allowed shadow-xs"
                            />
                          </td>
                        )}

                        {/* Grade Notes */}
                        <td className="px-3 py-3.5 align-middle">
                          <input
                            type="text"
                            value={student.notes}
                            onChange={(e) => handleNotesChange(student.id, e.target.value)}
                            placeholder={t("notesOptional")}
                            disabled={locked}
                            className="w-full border border-border/60 rounded-xl py-1.5 px-3 text-xs focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all bg-background text-foreground disabled:opacity-60 disabled:cursor-not-allowed shadow-xs"
                          />
                        </td>

                        {/* Teacher's private note */}
                        <td className="px-3 py-3.5 align-middle">
                          <input
                            type="text"
                            value={student.secret_note}
                            onChange={(e) => handleSecretNoteChange(student.id, e.target.value)}
                            placeholder={t("privateNotePlaceholder")}
                            aria-label={`${t("privateNote")} - ${student.name}`}
                            disabled={locked}
                            className="w-full border border-primary/25 rounded-xl py-1.5 px-3 text-xs focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all bg-primary/5 text-foreground disabled:opacity-60 disabled:cursor-not-allowed shadow-xs"
                          />
                        </td>

                        {/* Previous Attendance & Details Column */}
                        <td className="px-3 py-3.5 text-center align-middle">
                          <button
                            type="button"
                            onClick={() => setSelectedStudentDetails(student)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-black rounded-xl transition-all duration-200 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground hover:shadow-md hover:shadow-primary/20 border border-primary/20 hover:border-primary active:scale-95 cursor-pointer"
                            title={t("viewPreviousAttendance") || "عرض سجل الحضور والتفاصيل"}
                            aria-label={`${t("viewPreviousAttendance")} - ${student.name}`}
                          >
                            <History className="w-3.5 h-3.5 shrink-0" />
                            <span className="whitespace-nowrap">{t("attendanceHistory") || "السجل السابق"}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* ════════════════════════════════════════════════════════════════════════
                MOBILE VIEW: Touch-Friendly Responsive Student Cards (shown on mobile)
                ════════════════════════════════════════════════════════════════════════ */}
            <div className={cn("block md:hidden p-3.5 space-y-3.5 transition-opacity", isFetching && "opacity-70")}>
              {roster.map((student) => {
                const isDetected = student.loginTime !== null;
                return (
                  <div
                    key={student.id}
                    className="bg-card border border-border/80 rounded-2xl p-4 shadow-xs space-y-3.5 hover:border-primary/40 transition-all"
                  >
                    {/* Card Top: Avatar, Name, Group & Subject */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-primary to-primary/80 text-white flex items-center justify-center font-black text-sm shrink-0 select-none shadow-xs">
                          {(student.name || "").trim().charAt(0) || "ط"}
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-extrabold text-sm text-foreground break-words">
                            {student.name}
                          </h4>
                          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-0.5 flex-wrap">
                            <span className="font-bold text-primary truncate max-w-[140px]">{student.group}</span>
                            <span>•</span>
                            <span className="truncate">{student.subject}</span>
                          </div>
                        </div>
                      </div>

                      {/* Login Status Badge */}
                      <div className="shrink-0">
                        {isDetected ? (
                          <span
                            className={cn(
                              "text-[10px] font-extrabold px-2 py-0.5 rounded-lg border whitespace-nowrap",
                              student.absenceReason
                                ? "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20"
                                : "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
                            )}
                          >
                            {student.loginTime}
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium text-muted-foreground bg-muted/60 px-2 py-0.5 rounded-lg">
                            {t("notDetected")}
                          </span>
                        )}
                      </div>
                    </div>

                    {student.absenceReason && (
                      <div className="text-[11px] font-bold text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 px-2.5 py-1.5 rounded-xl break-words">
                        {student.absenceReason}
                      </div>
                    )}

                    {/* Attendance Decision Buttons: Touch-Optimized Segment */}
                    <div className="grid grid-cols-2 gap-1.5 bg-muted/50 p-1 rounded-xl border border-border/50">
                      <button
                        type="button"
                        onClick={() => setDecision(student.id, "present")}
                        disabled={locked}
                        className={cn(
                          "flex items-center justify-center gap-1 min-h-[40px] py-2 rounded-lg text-xs font-extrabold transition-all text-muted-foreground hover:text-emerald-600 active:scale-95",
                          student.decision === "present" &&
                            "bg-emerald-600 text-white shadow-xs hover:bg-emerald-700 hover:text-white"
                        )}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{t("present")}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDecision(student.id, "absent")}
                        disabled={locked}
                        className={cn(
                          "flex items-center justify-center gap-1 min-h-[40px] py-2 rounded-lg text-xs font-extrabold transition-all text-muted-foreground hover:text-destructive active:scale-95",
                          student.decision === "absent" &&
                            "bg-destructive text-white shadow-xs hover:bg-destructive/90 hover:text-white"
                        )}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{t("absent")}</span>
                      </button>
                    </div>

                    {/* Score & Notes Inputs */}
                    <div className="flex items-center gap-2 pt-0.5">
                      {hasPoints && (
                        <div className="w-24 shrink-0">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={student.score}
                            onChange={(e) => handleScoreChange(student.id, e.target.value)}
                            placeholder={`${t("scoreLabel") || "الدرجة"} / ${maxScore}`}
                            disabled={locked}
                            className="w-full min-h-[40px] text-center font-black text-xs border border-border/70 rounded-xl py-2 px-2 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition-all bg-background text-foreground disabled:opacity-60 shadow-xs"
                          />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <input
                          type="text"
                          value={student.notes}
                          onChange={(e) => handleNotesChange(student.id, e.target.value)}
                          placeholder={t("notesOptional")}
                          disabled={locked}
                          className="w-full min-h-[40px] border border-border/70 rounded-xl py-2 px-3 text-xs focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all bg-background text-foreground disabled:opacity-60 shadow-xs"
                        />
                      </div>
                    </div>

                    {/* Teacher's private note */}
                    <label className="block space-y-1.5">
                      <span className="flex items-center gap-1.5 text-[11px] font-bold text-primary">
                        <MessageSquare className="w-3.5 h-3.5" />
                        {t("privateNote")}
                      </span>
                      <textarea
                        rows={2}
                        value={student.secret_note}
                        onChange={(e) => handleSecretNoteChange(student.id, e.target.value)}
                        placeholder={t("privateNotePlaceholder")}
                        disabled={locked}
                        className="w-full border border-primary/25 rounded-xl py-2 px-3 text-xs resize-none focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all bg-primary/5 text-foreground disabled:opacity-60 shadow-xs"
                      />
                    </label>

                    {/* Card Footer: Details Button */}
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/40">
                      <button
                        type="button"
                        onClick={() => setSelectedStudentDetails(student)}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-black rounded-xl bg-primary/10 hover:bg-primary text-primary hover:text-white border border-primary/20 transition-all shadow-xs active:scale-95 ms-auto"
                      >
                        <History className="w-3.5 h-3.5" />
                        <span>{t("attendanceHistory") || "السجل السابق"}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Pagination Bar */}
      {lastPage > 1 && (
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-t border-border bg-muted/20 flex-wrap">
          <div className="text-xs sm:text-sm font-semibold text-muted-foreground">
            {currentPage} / {lastPage} ({pagination?.total ?? totalCount})
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onPageChange(Math.max(1, currentPage - 1))}
              disabled={currentPage <= 1 || isFetching}
              aria-label="Previous page"
              className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] px-3 py-2 rounded-xl border border-border bg-background text-foreground font-bold text-xs hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {isRTL ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => onPageChange(Math.min(lastPage, currentPage + 1))}
              disabled={currentPage >= lastPage || isFetching}
              aria-label="Next page"
              className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] px-3 py-2 rounded-xl border border-border bg-background text-foreground font-bold text-xs hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {isRTL ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
          </div>
        </div>
      )}

      {/* Footer Toolbar: Summary & Save */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 sm:p-6 border-t border-border bg-muted/10">
        <div className="text-xs sm:text-sm text-muted-foreground font-semibold">
          {t("attendanceSummary", {
            present: presentCount,
            absent: Math.max(0, totalCount - presentCount),
          })}
        </div>

        {locked ? (
          <div className="flex items-center gap-2 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 px-5 sm:px-6 py-2.5 rounded-2xl font-black text-xs sm:text-sm shadow-xs transition-all animate-in fade-in duration-300">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{t("attendanceLocked") || "تم الاعتماد - لا يمكن التعديل"}</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isPending}
            className="w-full sm:w-auto min-h-[44px] flex items-center justify-center gap-2 bg-primary hover:bg-primary/95 text-primary-foreground font-black px-8 py-3 rounded-2xl shadow-lg shadow-primary/25 hover:shadow-primary/40 transition-all hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer text-sm"
          >
            {isPending ? (
              <>
                <Loader2 className="w-4.5 h-4.5 animate-spin" />
                <span>{t("saving") || "جاري الحفظ..."}</span>
              </>
            ) : (
              <>
                <Save className="w-4.5 h-4.5" />
                <span>{t("confirmAttendance") || "حفظ واعتماد السجل"}</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
