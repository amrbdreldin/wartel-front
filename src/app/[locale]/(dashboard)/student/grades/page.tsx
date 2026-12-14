"use client";

import { useState } from "react";
import { Award, ClipboardList, Mic, Sparkles, Sprout, Trophy } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslations } from "next-intl";
import { useQueries, useQuery } from "@tanstack/react-query";
import { studentService } from "@/services/student.service";
import { cn } from "@/lib/utils";
import type { ExamResult } from "@/types/student.types";
import { scoreToPercent } from "@/utils/format";
import { ScoreBanner } from "./_components/ScoreBanner";
import { ExamList } from "./_components/ExamList";
import { CreateSelfExamModal } from "./_components/CreateSelfExamModal";

type ExamTabKey = "final" | "other" | "oral" | "personal";

function classifyExamResult(result: ExamResult): ExamTabKey {
  if (Boolean(result.exam?.is_self_exam)) {
    return "personal";
  }
  if (
    Boolean(result.exam?.is_oral) ||
    Boolean(result.is_session_exam) ||
    Boolean(result.session?.id)
  ) {
    return "oral";
  }
  if (Number(result.exam?.exam_percentage ?? 0) > 0) {
    return "final";
  }
  return "other";
}

// ============================================================
// Student Grades & Evaluations Page
// ============================================================

export default function GradesPage() {
  const t = useTranslations();
  const [showSelfExamModal, setShowSelfExamModal] = useState(false);
  const [selectedTab, setSelectedTab] = useState<ExamTabKey | null>(null);

  const { data, isLoading: isGradesLoading, isError, error } = useQuery({
    queryKey: ["student-exam-grades"],
    queryFn: () => studentService.getExamGrades(),
  });

  const examResults = data?.data?.exam_results || [];

  // /exam-grades may omit total_marks on older endpoints; only fetch per-exam result
  // when exam.id is present and total_marks is missing (skip session oral exams).
  const examIds = [
    ...new Set(
      examResults
        .filter((r) => r.exam?.id != null && r.exam.total_marks == null)
        .map((r) => r.exam!.id!)
    ),
  ];
  const resultQueries = useQueries({
    queries: examIds.map((examId) => ({
      queryKey: ["student-exam-result", String(examId)],
      queryFn: () => studentService.getExamResult(String(examId)),
    })),
  });
  const isTotalsLoading = resultQueries.some((q) => q.isLoading);
  const totalMarksByExam: Record<string, string> = {};
  examIds.forEach((examId, i) => {
    const total = resultQueries[i]?.data?.data?.total_marks;
    if (total) totalMarksByExam[String(examId)] = total;
  });

  const isLoading = isGradesLoading || isTotalsLoading;

  if (isLoading) {
    return (
      <div className="space-y-10 animate-in fade-in duration-500">
        {/* Page Header */}
        <div className="pb-6 border-b border-border/50">
          <div className="flex items-center gap-3">
            <Skeleton className="h-7 w-7 rounded-lg" />
            <Skeleton className="h-8 w-48" />
          </div>
        </div>

        {/* ScoreBanner Skeleton */}
        <div className="bg-card border border-border/50 rounded-3xl p-8 mb-12 shadow-sm space-y-6">
          <div className="flex flex-col md:flex-row items-center gap-10">
            <div className="flex-grow space-y-4">
              <Skeleton className="h-8 w-64" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-3 w-full rounded-full" />
              <Skeleton className="h-4 w-48" />
            </div>
            <div className="md:border-s border-border/50 md:ps-10 flex flex-col items-center shrink-0 space-y-3">
              <Skeleton className="h-16 w-24" />
              <Skeleton className="h-10 w-36 rounded-full" />
            </div>
          </div>
        </div>

        {/* ExamList Skeleton */}
        <div className="space-y-6 pb-16">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-card border border-border/50 rounded-3xl p-6 md:p-8 shadow-sm space-y-6">
              <div className="flex flex-wrap justify-between items-center gap-4">
                <div className="flex items-center gap-5">
                  <Skeleton className="w-16 h-16 md:w-20 md:h-20 rounded-full animate-pulse" />
                  <div className="space-y-2">
                    <Skeleton className="h-6 w-48" />
                    <div className="flex gap-4">
                      <Skeleton className="h-4 w-24" />
                      <Skeleton className="h-4 w-28" />
                      <Skeleton className="h-4 w-20" />
                    </div>
                  </div>
                </div>
                <Skeleton className="w-24 h-10 rounded-full" />
              </div>
              <div className="bg-muted/30 rounded-2xl p-5 space-y-2">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-4 w-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    const err = error as { response?: { data?: { message?: string } } };
    const apiErrorMsg = err.response?.data?.message || (error as Error)?.message;
    return (
      <div className="text-center py-12 text-destructive">
        {apiErrorMsg || t("common.errorOccurred")}
      </div>
    );
  }

  const percentages = examResults.map((r) =>
    scoreToPercent(
      r.score,
      (r.exam?.id != null ? totalMarksByExam[String(r.exam.id)] : undefined) ?? r.exam?.total_marks
    )
  );
  const averageScore = percentages.length
    ? Math.round(percentages.reduce((sum, p) => sum + p, 0) / percentages.length)
    : 0;

  const groupedExams: Record<ExamTabKey, ExamResult[]> = {
    final: [],
    other: [],
    oral: [],
    personal: [],
  };
  for (const result of examResults) {
    groupedExams[classifyExamResult(result)].push(result);
  }

  const defaultTab: ExamTabKey =
    (["final", "oral", "other", "personal"] as const).find(
      (k) => groupedExams[k].length > 0
    ) ?? "final";
  const activeTab = selectedTab ?? defaultTab;

  const tabs: { key: ExamTabKey; label: string; icon: typeof Award; count: number }[] = [
    { key: "final", label: t("student.examTabFinal"), icon: Award, count: groupedExams.final.length },
    { key: "other", label: t("student.examTabOther"), icon: ClipboardList, count: groupedExams.other.length },
    { key: "oral", label: t("student.examTabOral"), icon: Mic, count: groupedExams.oral.length },
    { key: "personal", label: t("student.examTabPersonal"), icon: Sparkles, count: groupedExams.personal.length },
  ];

  return (
    <div className="space-y-10 animate-in fade-in duration-500">
      <CreateSelfExamModal
        isOpen={showSelfExamModal}
        onClose={() => setShowSelfExamModal(false)}
      />

      {/* Page Header */}
      <div className="pb-6 border-b border-border/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h3 className="text-xl sm:text-2xl font-bold flex items-center gap-3 text-foreground">
          <Trophy className="h-7 w-7 text-accent shrink-0" />
          {t("student.gradesAndEvaluationsRecord")}
        </h3>

        <button
          type="button"
          onClick={() => setShowSelfExamModal(true)}
          className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground font-black text-sm shadow-md shadow-primary/20 transition-all cursor-pointer shrink-0"
        >
          <Sparkles className="w-4 h-4" />
          <span>{t("student.createSelfExamBtn")}</span>
        </button>
      </div>

      {examResults.length === 0 ? (
        <div className="flex flex-col items-center justify-center text-center py-16 px-6 border border-dashed border-border/80 rounded-3xl bg-muted/20">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-accent/20 to-accent/5 text-accent border border-accent/15 flex items-center justify-center mb-5">
            <Sprout className="h-8 w-8" />
          </div>
          <h4 className="text-lg font-extrabold text-foreground mb-2">{t("student.noExamsTakenYet")}</h4>
          <p className="text-sm text-muted-foreground max-w-md leading-relaxed mb-6">
            {t("student.noExamsTakenYetDesc")}
          </p>
          <button
            type="button"
            onClick={() => setShowSelfExamModal(true)}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground font-black text-sm shadow-md shadow-primary/20 transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{t("student.createSelfExamBtn")}</span>
          </button>
        </div>
      ) : (
        <div className="pb-16">
          <ScoreBanner averageScore={averageScore} />

          {/* Exam Category Tabs */}
          <div
            role="tablist"
            aria-label={t("student.gradesAndEvaluationsRecord")}
            className="mt-8 grid grid-cols-2 sm:flex sm:flex-wrap gap-2.5"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedTab(tab.key)}
                  className={cn(
                    "min-h-[44px] px-3.5 py-2.5 rounded-2xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer",
                    isActive
                      ? "bg-primary text-primary-foreground border-primary shadow-md shadow-primary/20"
                      : "bg-card text-foreground/80 border-border/60 hover:bg-muted/50 hover:text-foreground"
                  )}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                  <span
                    className={cn(
                      "px-2 py-0.5 rounded-full text-[11px] font-black shrink-0",
                      isActive
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <ExamList
            examResults={groupedExams[activeTab]}
            totalMarksByExam={totalMarksByExam}
            emptyMessage={t("student.noExamsInTab")}
            emptyAction={
              activeTab === "personal" ? (
                <button
                  type="button"
                  onClick={() => setShowSelfExamModal(true)}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground font-black text-sm shadow-md shadow-primary/20 transition-all cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{t("student.createSelfExamBtn")}</span>
                </button>
              ) : undefined
            }
          />
        </div>
      )}
    </div>
  );
}
