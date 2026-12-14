"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useParams, useRouter } from "next/navigation";
import { BookOpen, CheckCircle2, Loader2, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { studentService } from "@/services/student.service";
import { cn } from "@/lib/utils";

interface CreateSelfExamModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PRESET_COUNTS = [5, 10, 15, 20];

export function CreateSelfExamModal({ isOpen, onClose }: CreateSelfExamModalProps) {
  const t = useTranslations();
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const locale = params.locale as string;

  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const [selectedLessonId, setSelectedLessonId] = useState<number | null>(null);
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [customTitle, setCustomTitle] = useState<string>("");

  const { data: optionsRes, isLoading, isError, refetch } = useQuery({
    queryKey: ["student-self-exam-options"],
    queryFn: () => studentService.getSelfExamOptions(),
    enabled: isOpen,
  });

  const courses = optionsRes?.data?.courses ?? [];

  useEffect(() => {
    if (isOpen && courses.length > 0 && selectedCourseId === null) {
      const firstAvailable = courses.find((c) => c.unanswered_questions_count > 0) || courses[0];
      setSelectedCourseId(firstAvailable.course_id);
      if (firstAvailable.unanswered_questions_count > 0 && firstAvailable.unanswered_questions_count < questionCount) {
        setQuestionCount(Math.min(10, firstAvailable.unanswered_questions_count));
      }
    }
  }, [isOpen, courses, selectedCourseId, questionCount]);

  const selectedCourse = courses.find((c) => c.course_id === selectedCourseId) || null;
  const courseLessons = selectedCourse?.lessons ?? [];
  const selectedLesson = courseLessons.find((l) => l.lesson_id === selectedLessonId) || null;
  const maxAvailable = selectedLesson
    ? selectedLesson.unanswered_questions_count
    : (selectedCourse?.unanswered_questions_count ?? 0);
  const effectiveMax = Math.min(50, maxAvailable);

  const createMutation = useMutation({
    mutationFn: () =>
      studentService.createSelfExam({
        course_id: selectedCourseId!,
        lesson_id: selectedLessonId ?? undefined,
        question_count: Math.min(Math.max(1, questionCount), effectiveMax),
        title: customTitle.trim() || undefined,
      }),
    onSuccess: (res) => {
      if (res?.success && res.data?.exam_id) {
        toast.success(t("student.selfExamCreatedSuccess"));
        queryClient.invalidateQueries({ queryKey: ["student-dashboard"] });
        queryClient.invalidateQueries({ queryKey: ["student-self-exam-options"] });
        onClose();
        router.push(`/${locale}/student/exams/${res.data.exam_id}`);
      } else {
        toast.error(res?.message || t("common.errorOccurred"));
      }
    },
    onError: (err: unknown) => {
      const errObj = err as { response?: { data?: { message?: string } }; message?: string };
      toast.error(errObj.response?.data?.message || errObj.message || t("common.errorOccurred"));
    },
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full max-w-lg max-h-[90vh] flex flex-col bg-card rounded-3xl shadow-2xl border border-border/60 overflow-hidden z-10">
        {/* Header */}
        <div className="shrink-0 bg-primary/10 border-b border-primary/20 px-4 py-3.5 sm:p-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-primary/15 text-primary flex items-center justify-center shrink-0 border border-primary/25">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-foreground text-sm sm:text-base truncate">
                {t("student.createSelfExamTitle")}
              </h3>
              <p className="text-xs text-muted-foreground font-medium truncate">
                {t("student.createSelfExamSubtitle")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full hover:bg-muted flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            aria-label={t("common.close")}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-5">
          {isLoading ? (
            <div className="py-10 flex flex-col items-center justify-center gap-3 text-muted-foreground">
              <Loader2 className="w-7 h-7 animate-spin text-primary" />
              <span className="text-xs font-bold">{t("common.loading")}</span>
            </div>
          ) : isError ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm font-bold text-destructive">{t("common.errorOccurred")}</p>
              <button
                type="button"
                onClick={() => refetch()}
                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold min-h-[44px]"
              >
                {t("common.retry")}
              </button>
            </div>
          ) : courses.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground font-medium">
              {t("student.noSelfExamQuestionsAvailable")}
            </div>
          ) : (
            <>
              {/* Subject Selection */}
              <div className="space-y-2.5">
                <label className="block text-xs sm:text-sm font-extrabold text-foreground">
                  {t("student.selectSelfExamSubject")}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {courses.map((course) => {
                    const isSelected = course.course_id === selectedCourseId;
                    const noRemaining = course.unanswered_questions_count === 0;
                    return (
                      <button
                        key={course.course_id}
                        type="button"
                        disabled={noRemaining}
                        onClick={() => {
                          setSelectedCourseId(course.course_id);
                          setSelectedLessonId(null);
                          if (course.unanswered_questions_count < questionCount) {
                            setQuestionCount(Math.max(1, Math.min(10, course.unanswered_questions_count)));
                          }
                        }}
                        className={cn(
                          "flex flex-col items-start gap-1.5 p-3.5 rounded-2xl border text-start transition-all min-h-[44px] cursor-pointer",
                          isSelected
                            ? "border-primary bg-primary/10 shadow-sm"
                            : "border-border/60 bg-background hover:bg-muted/40",
                          noRemaining && "opacity-50 cursor-not-allowed"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2 w-full">
                          <span className="font-extrabold text-sm text-foreground flex items-center gap-1.5">
                            <BookOpen className="w-4 h-4 text-primary shrink-0" />
                            <span>{course.course_name}</span>
                          </span>
                          {isSelected && <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />}
                        </div>
                        <span className="text-[11px] font-bold text-muted-foreground">
                          {t("student.remainingUnansweredQuestions", {
                            count: course.unanswered_questions_count,
                          })}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Lesson Dropdown */}
              {selectedCourse && courseLessons.length > 0 && (
                <div className="space-y-2">
                  <label
                    htmlFor="self-exam-lesson-select"
                    className="block text-xs sm:text-sm font-extrabold text-foreground"
                  >
                    {t("student.selectSelfExamLessonLabel")}
                  </label>
                  <select
                    id="self-exam-lesson-select"
                    value={selectedLessonId ?? ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      const nextLessonId = val === "" ? null : Number(val);
                      setSelectedLessonId(nextLessonId);
                      const nextLesson = courseLessons.find((l) => l.lesson_id === nextLessonId) || null;
                      const newMax = nextLesson
                        ? nextLesson.unanswered_questions_count
                        : selectedCourse.unanswered_questions_count;
                      if (newMax > 0 && questionCount > newMax) {
                        setQuestionCount(Math.min(50, newMax));
                      }
                    }}
                    className="w-full min-h-[44px] border border-border rounded-xl px-3.5 py-2 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                  >
                    <option value="">
                      {t("student.allCourseLessonsOption")} (
                      {t("student.lessonUnansweredQuestions", {
                        count: selectedCourse.unanswered_questions_count,
                      })}
                      )
                    </option>
                    {courseLessons.map((lesson) => (
                      <option
                        key={lesson.lesson_id}
                        value={lesson.lesson_id}
                        disabled={lesson.unanswered_questions_count === 0}
                      >
                        {lesson.lesson_name} (
                        {t("student.lessonUnansweredQuestions", {
                          count: lesson.unanswered_questions_count,
                        })}
                        )
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Question Count */}
              {selectedCourse && effectiveMax > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs sm:text-sm font-extrabold text-foreground">
                      {t("student.selfExamQuestionsCount")}
                    </label>
                    <span className="text-[11px] font-bold text-muted-foreground">
                      {t("student.maxAvailableCount", { count: effectiveMax })}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {PRESET_COUNTS.filter((n) => n <= effectiveMax).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setQuestionCount(n)}
                        className={cn(
                          "min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-black border transition-all cursor-pointer",
                          questionCount === n
                            ? "bg-primary text-primary-foreground border-primary shadow-sm"
                            : "bg-background text-foreground border-border hover:bg-muted/40"
                        )}
                      >
                        {n}
                      </button>
                    ))}
                    <input
                      type="number"
                      min={1}
                      max={effectiveMax}
                      value={questionCount}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        if (!Number.isNaN(val)) {
                          setQuestionCount(Math.min(effectiveMax, Math.max(1, val)));
                        }
                      }}
                      className="w-24 min-h-[44px] text-center font-black text-sm border border-border rounded-xl px-2 bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                      aria-label={t("student.selfExamQuestionsCount")}
                    />
                  </div>
                </div>
              )}

              {/* Optional Custom Title */}
              <div className="space-y-2">
                <label className="block text-xs sm:text-sm font-extrabold text-foreground">
                  {t("student.selfExamCustomTitleLabel")}
                </label>
                <input
                  type="text"
                  maxLength={150}
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder={t("student.selfExamCustomTitlePlaceholder")}
                  className="w-full min-h-[44px] border border-border rounded-xl px-3.5 py-2 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              {/* Info note */}
              <div className="rounded-2xl bg-primary/5 border border-primary/20 p-3.5 text-xs font-semibold text-foreground/80 leading-relaxed">
                {t("student.selfExamNewQuestionsNotice")}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 p-4 sm:p-5 border-t border-border/50 bg-muted/20 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2.5 rounded-xl border border-border bg-card text-foreground font-bold text-sm hover:bg-muted/60 transition-colors cursor-pointer"
          >
            {t("common.cancel")}
          </button>
          <button
            type="button"
            disabled={!selectedCourse || effectiveMax === 0 || createMutation.isPending}
            onClick={() => createMutation.mutate()}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-black text-sm shadow-md shadow-primary/20 flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {createMutation.isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t("student.processing")}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>{t("student.startSelfExamBtn")}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
