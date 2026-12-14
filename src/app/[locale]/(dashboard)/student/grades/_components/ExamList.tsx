"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BookOpen, Calendar, MessageSquareQuote, Sparkles, User } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { ExamResult } from "@/types/student.types";
import { formatMark, scoreToPercent } from "@/utils/format";

export function ExamList({
  examResults,
  totalMarksByExam = {},
  emptyMessage,
  emptyAction,
}: {
  examResults: ExamResult[];
  totalMarksByExam?: Record<string, string>;
  emptyMessage?: string;
  emptyAction?: ReactNode;
}) {
  const t = useTranslations();
  const params = useParams();
  const locale = params.locale as string;

  return (
    <div className="mt-8">
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-400">
        {examResults.length > 0 ? (
          examResults.map((result) => {
            const totalMarks =
              (result.exam?.id != null ? totalMarksByExam[String(result.exam.id)] : undefined) ??
              result.exam?.total_marks;
            const percentage = scoreToPercent(result.score, totalMarks);
            const isFailed = percentage < 50;
            const examId = result.exam?.id;
            const isSelfExam = Boolean(result.exam?.is_self_exam);
            const isOral =
              Boolean(result.exam?.is_oral) ||
              Boolean(result.is_session_exam) ||
              Boolean(result.session?.id);
            const examPercentage = Number(result.exam?.exam_percentage ?? 0);

            return (
              <div
                key={result.exam_result_id}
                className={cn(
                  "bg-card rounded-3xl p-6 md:p-8 border shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 mb-6 group relative overflow-hidden",
                  isSelfExam
                    ? "border-primary/35 border-s-4 border-s-primary"
                    : "border-border/50"
                )}
              >
                
                {/* Overlay link to result page */}
                {examId && (
                  <Link 
                    href={`/${locale}/student/exams/${examId}/result`} 
                    className="absolute inset-0 z-10" 
                    aria-label={t("student.viewDetails") || "View Details"} 
                  />
                )}

                <div className="flex flex-wrap justify-between items-center gap-4 mb-6 relative z-0">
                  <div className="flex items-center gap-5">
                    <div className={cn(
                      "w-16 h-16 md:w-20 md:h-20 shrink-0 rounded-full border-4 flex items-center justify-center text-xl md:text-2xl font-black transition-colors",
                      isFailed
                        ? "border-destructive/20 bg-destructive/10 text-destructive group-hover:bg-destructive group-hover:text-white"
                        : "border-primary/20 bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white"
                    )}>
                      {totalMarks ? (
                        <span dir="ltr" className="text-lg md:text-xl">
                          {formatMark(result.score)}/{formatMark(totalMarks)}
                        </span>
                      ) : (
                        `${percentage.toFixed(0)}%`
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <h6 className="font-bold text-lg text-foreground">{result.exam?.title}</h6>
                        {isSelfExam && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-primary/15 text-primary border border-primary/30">
                            <Sparkles className="w-3 h-3 shrink-0" />
                            <span>{t("student.selfExamBadge")}</span>
                          </span>
                        )}
                        {!isSelfExam && !isOral && examPercentage > 0 && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-primary/10 text-primary border border-primary/20">
                            {t("student.examWeightLabel", { percent: examPercentage })}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground font-medium flex items-center gap-4 flex-wrap">
                        {result.exam?.course?.name && (
                          <span className="flex items-center gap-1.5" title={t("student.subjectName")}>
                            <BookOpen className="w-4 h-4" /> {result.exam.course.name}
                          </span>
                        )}
                        {result.session?.group?.name && (
                          <span className="flex items-center gap-1.5" title={t("student.group")}>
                            <User className="w-4 h-4" /> {result.session.group.name}
                          </span>
                        )}
                        <span className="flex items-center gap-1.5" title={t("common.date")}>
                          <Calendar className="w-4 h-4" /> {result.created_at ? new Date(result.created_at).toLocaleDateString() : "-"}
                        </span>
                      </p>
                    </div>
                  </div>
                  <span className={cn(
                    "px-4 py-2 font-bold rounded-full text-sm border relative z-20",
                    isFailed
                      ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                      : "bg-primary/10 text-primary border-primary/20"
                  )}>
                     {percentage >= 90 ? t("student.excellentHigh") : percentage >= 50 ? t("student.passed") : t("student.fail")}
                  </span>
                </div>
                
                {result.comment && (
                  <div className="bg-muted/50 rounded-2xl p-5 border-s-4 border-primary rtl:border-s-4 rtl:border-r-0 ltr:border-l-4 ltr:border-r-0 relative z-20">
                    <div className="flex items-center gap-2 mb-2">
                      <MessageSquareQuote className="w-4 h-4 text-primary shrink-0" />
                      <strong className="text-sm text-primary">{t("student.teacherComment")}</strong>
                    </div>
                    <p className="text-sm text-foreground/80 font-medium leading-relaxed mb-0">
                      {result.comment}
                    </p>
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <div className="flex flex-col items-center justify-center text-center py-12 px-6 text-muted-foreground border border-dashed border-border rounded-3xl bg-muted/10 gap-4">
            <p className="text-sm font-semibold">{emptyMessage || t("common.noData")}</p>
            {emptyAction}
          </div>
        )}
      </div>
    </div>
  );
}

