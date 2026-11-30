"use client";

import { studentService } from "@/services/student.service";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
    AlertCircle, Calendar, CheckCircle2, Heart, Info, Loader2,
    Users, UserCheck, X, Phone
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { WhatsAppLink } from "@/components/common/WhatsAppLink";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import type { TamamSubmissionRequest } from "@/types/student.types";

interface TamamModalProps {
  isOpen: boolean;
  onClose: () => void;
  companionName?: string | null;
  companionPhone?: string | null;
  presentStatus?: string;
  isStudentChild?: boolean;
  hasBuddy?: boolean;
  isSessionDay?: boolean;
  groupName?: string;
  groupId?: number | string;
  studentId?: number | string;
}

export function TamamModal({
  isOpen,
  onClose,
  companionName,
  companionPhone,
  presentStatus,
  isStudentChild,
  hasBuddy,
  isSessionDay,
  groupName,
  groupId,
  studentId,
}: TamamModalProps) {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const [pastChecked, setPastChecked] = useState(false);
  const [presentChecked, setPresentChecked] = useState(false);
  const [withoutBuddyChecked, setWithoutBuddyChecked] = useState(false);
  const [withoutBuddySelfExcuseChecked, setWithoutBuddySelfExcuseChecked] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const effectiveStudentId = studentId ?? user?.id;

  const isPending = !presentStatus || presentStatus.toLowerCase() === "pending";
  const hasSelection = pastChecked || presentChecked || withoutBuddyChecked || withoutBuddySelfExcuseChecked;
  const isButtonDisabled = isSubmitting || !isPending;

  // If companion name is missing or explicitly has no buddy -> perform self tamam
  const isSelfTamam = !companionName || hasBuddy === false;

  // "Recited without companion" options are exclusive with past/present and with each other
  const toggleWithoutBuddy = (selfExcuse: boolean) => {
    setValidationError(null);
    if (selfExcuse) {
      setWithoutBuddySelfExcuseChecked(prev => !prev);
      setWithoutBuddyChecked(false);
    } else {
      setWithoutBuddyChecked(prev => !prev);
      setWithoutBuddySelfExcuseChecked(false);
    }
    setPastChecked(false);
    setPresentChecked(false);
  };

  // Mutation for submitting Tamam
  const submitTamamMutation = useMutation({
    mutationFn: (data: TamamSubmissionRequest) =>
      studentService.submitTamam(data),
    onSuccess: (res: { success?: boolean; errors?: Record<string, string[]>; message?: string }) => {
      if (res?.success) {
        setShowSuccess(true);
        queryClient.invalidateQueries({ queryKey: ["student-dashboard"] });
        queryClient.invalidateQueries({ queryKey: ["student-tamam-history"] });
      } else {
        if (res?.errors) {
          Object.values(res.errors).flat().forEach((msg) => toast.error(String(msg)));
        } else {
          toast.error(res?.message || t("common.error"));
        }
      }
    },
    onError: (err: unknown) => {
      console.error("Tamam submission error:", err);
      toast.error(t("common.errorOccurred"));
    },
    onSettled: () => {
      setIsSubmitting(false);
    }
  });

  const handleConfirmTamam = () => {
    if (!hasSelection) {
      const msg = t("student.tamamSelectAtLeastOne");
      setValidationError(msg);
      toast.error(msg);
      return;
    }
    if (!groupId) {
      toast.error(t("common.errorOccurred"));
      return;
    }
    if (!effectiveStudentId) {
      toast.error(t("common.errorOccurred"));
      return;
    }

    setValidationError(null);
    setIsSubmitting(true);
    submitTamamMutation.mutate({
      group_id: Number(groupId) || groupId,
      student_id: Number(effectiveStudentId) || effectiveStudentId,
      past_status_id: pastChecked ? 2 : 3,
      persent_status_id: presentChecked ? 2 : 3,
      present_status_id: presentChecked ? 2 : 3,
      recited_without_buddy: !isSelfTamam && (withoutBuddyChecked || withoutBuddySelfExcuseChecked),
      recited_without_buddy_self_excuse: !isSelfTamam && withoutBuddySelfExcuseChecked,
    });
  };

  const handleClose = () => {
    onClose();
    setTimeout(() => {
        setShowSuccess(false);
        setIsSubmitting(false);
        setPastChecked(false);
        setPresentChecked(false);
        setWithoutBuddyChecked(false);
        setWithoutBuddySelfExcuseChecked(false);
        setValidationError(null);
    }, 300);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-300">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={handleClose}
      />

      <div className="relative w-full max-w-lg max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-2rem)] flex flex-col bg-card rounded-3xl sm:rounded-[2.5rem] shadow-2xl border border-border/50 overflow-hidden animate-in zoom-in-95 slide-in-from-bottom-4 duration-400 z-10">
        {/* Top Header */}
        <div className="shrink-0 bg-primary/5 border-b border-border/50 px-4 py-3 sm:p-6 flex justify-between items-center gap-3">
            <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0">
                    <Users className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                    <h3 className="font-black text-foreground text-sm sm:text-base truncate">
                        {t("student.weeklyTamam") || "التمام اليومي"}
                        {groupName ? ` • ${groupName}` : ""}
                    </h3>
                    <p className="text-xs text-muted-foreground font-bold">{t("student.confirmYourTamam") || "تأكيد تمام ورد هذا اليوم"}</p>
                </div>
            </div>
            <button
                onClick={handleClose}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full hover:bg-muted flex items-center justify-center transition-colors shrink-0"
                aria-label={t("common.close")}
            >
                <X className="w-5 h-5" />
            </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-8">
            {isSessionDay ? (
                <div className="text-center py-6 sm:py-10 space-y-5">
                    <div className="w-16 h-16 bg-primary/10 border border-primary/20 rounded-full flex items-center justify-center text-primary mx-auto">
                        <Calendar className="h-8 w-8" />
                    </div>
                    <div className="space-y-2">
                        <h5 className="text-lg sm:text-xl font-black text-foreground">{t("student.noTamamOnSessionDay")}</h5>
                        <p className="text-sm text-muted-foreground leading-relaxed">{t("student.noTamamOnSessionDayDesc")}</p>
                    </div>
                    <button
                        type="button"
                        onClick={handleClose}
                        className="px-8 py-3 rounded-xl bg-primary text-primary-foreground font-bold hover:bg-primary/90 transition-all min-h-[44px]"
                    >
                        {t("common.close")}
                    </button>
                </div>
            ) : showSuccess ? (
                <div className="animate-in zoom-in-95 fade-in duration-400 text-center py-6 sm:py-10 space-y-6">
                    <div className="relative">
                        <div className="absolute inset-0 bg-success-500 blur-3xl opacity-20 animate-pulse" />
                        <Heart className="h-16 w-16 sm:h-20 sm:w-20 text-success-500 mx-auto relative z-10 animate-bounce" />
                    </div>
                    <div className="space-y-2">
                            <h5 className="text-2xl sm:text-3xl font-black text-success-600">{t("student.tamamRecordedSuccessfully") || "تم تسجيل التمام بنجاح"}</h5>
                            <p className="text-base sm:text-xl text-muted-foreground font-medium">
                                {isSelfTamam
                                    ? (t("student.tamamCompletedDescChild") || "لقد قمتِ بتأكيد التسميع والتمام بنجاح لهذا اليوم. نسأل الله لكِ التوفيق والسداد.")
                                    : (t("student.mayAllahBlessYou") || "بارك الله فيك ونفع بك")}
                            </p>
                    </div>
                    <button 
                        onClick={handleClose}
                        className="px-10 py-3 rounded-xl bg-success-600 text-white font-bold hover:bg-success-700 transition-all shadow-lg shadow-success-500/20"
                    >
                        {t("common.close")}
                    </button>
                </div>
            ) : (
                <div className="space-y-5 sm:space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
                    {/* Highlight Section */}
                    {isSelfTamam ? (
                        <div className="bg-primary/5 rounded-2xl sm:rounded-[2rem] p-4 sm:p-6 border border-primary/10 flex flex-col items-center text-center">
                            <div className="w-12 h-12 sm:w-16 sm:h-16 bg-white rounded-2xl shadow-sm flex items-center justify-center mb-3 sm:mb-4 border border-primary/10">
                                <CheckCircle2 className="h-6 w-6 sm:h-8 sm:w-8 text-primary" />
                            </div>
                            <h4 className="text-lg sm:text-xl font-bold text-foreground mb-1 break-words">{t("student.tamamHeaderChild") || "تأكيد تسميع الورد"}</h4>
                            <p className="text-primary font-bold text-sm tracking-wide">{t("student.confirmYourTamam") || "تأكيد تمام ورد هذا اليوم"}</p>
                        </div>
                    ) : (
                        <div className="bg-primary/5 rounded-2xl sm:rounded-[2rem] p-4 sm:p-6 border border-primary/10 flex flex-col items-center text-center">
                            <div className="w-12 h-12 sm:w-16 sm:h-16 bg-white rounded-2xl shadow-sm flex items-center justify-center mb-3 sm:mb-4 border border-primary/10">
                                <UserCheck className="h-6 w-6 sm:h-8 sm:w-8 text-primary" />
                            </div>
                            <h4 className="text-lg sm:text-xl font-bold text-foreground mb-1 break-words">{t("student.rafeqaName")}: {companionName}</h4>
                            {companionPhone && (
                              <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs text-muted-foreground font-semibold mt-1">
                                <Phone className="w-3.5 h-3.5 text-primary" />
                                <a href={`tel:${companionPhone}`} dir="ltr" className="hover:text-primary transition-colors font-bold">
                                  {companionPhone}
                                </a>
                                <WhatsAppLink
                                  phone={companionPhone}
                                  className="inline-flex items-center gap-1 ms-1 px-2 py-0.5 rounded-full font-bold"
                                />
                              </div>
                            )}
                            <p className="text-primary font-bold text-sm tracking-wide mt-2">{t("student.confirmAttendance") || "تأكيد حضور الرفيقة"}</p>
                        </div>
                    )}

                    <div className="space-y-4 sm:space-y-6">
                        <div className="bg-muted/30 p-4 sm:p-5 rounded-2xl border border-border/50 text-xs sm:text-sm text-muted-foreground font-medium leading-relaxed flex items-start gap-3 sm:gap-4">
                            <Info className="h-5 w-5 sm:h-6 sm:w-6 text-primary shrink-0" />
                            <span>
                                {isSelfTamam
                                    ? (t("student.tamamInstructionChild") || "الرجاء تأكيد إتمام ورد الحفظ والتسميع لهذا اليوم، ثم الضغط على زر التأكيد أدناه لتوثيق التمام في نظامكِ.")
                                    : (t("student.tamamInstruction") || "الرجاء تأكيد حضور الرفيقة لهذا اليوم وتوثيق إتمام ورد المراجعة.")}
                            </span>
                        </div>

                        {/* Confirmation Checkboxes */}
                        <div className={cn(
                            "space-y-3 sm:space-y-4 rounded-2xl p-3 sm:p-5 border transition-colors",
                            validationError
                                ? "bg-destructive/5 border-destructive/60"
                                : "bg-muted/20 border-border/40"
                        )}>
                            <h6 className="font-bold text-sm text-foreground flex items-center gap-2">
                                <span className="w-1.5 h-3 bg-primary rounded-full"></span>
                                {isSelfTamam ? (t("student.tamamHeaderChild") || "تأكيد تسميع الورد") : (t("student.tamamCompanionHeader") || "تأكيد سماع الرفيقة")}
                            </h6>
                            
                            <p className="text-xs text-muted-foreground">
                                {isSelfTamam ? (t("student.tamamInstructionCheckChild") || "يرجى تأكيد تسميع ورد الماضي والحاضر لتتمكني من إرسال التمام:") : (t("student.tamamCompanionInstructionCheck") || "يرجى تأكيد سماع الرفيقة لورد الماضي والحاضر لتتمكني من إرسال التمام:")}
                            </p>
                            
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
                                {/* Past Checkbox Card */}
                                <button
                                    type="button"
                                    role="checkbox"
                                    aria-checked={pastChecked}
                                    disabled={!isPending}
                                    onClick={() => { setValidationError(null); setPastChecked(prev => !prev); setWithoutBuddyChecked(false); setWithoutBuddySelfExcuseChecked(false); }}
                                    className={cn(
                                        "flex items-center gap-3 p-3 sm:p-4 rounded-xl border text-start transition-all duration-200 outline-none focus:ring-2 focus:ring-primary/20 select-none",
                                        pastChecked
                                            ? "border-primary bg-primary/5 text-foreground shadow-sm"
                                            : "border-border/60 bg-card hover:bg-muted/10 text-muted-foreground",
                                        !isPending && "opacity-60 cursor-not-allowed"
                                    )}
                                >
                                    <div className={cn(
                                        "w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all",
                                        pastChecked
                                            ? "border-primary bg-primary text-primary-foreground"
                                            : "border-muted-foreground/40 bg-transparent"
                                    )}>
                                        {pastChecked && (
                                            <svg className="w-3 h-3 stroke-current stroke-[3]" fill="none" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                            </svg>
                                        )}
                                    </div>
                                    <span className="text-sm font-bold text-foreground">
                                        {isSelfTamam ? (t("student.tamamPastConfirmationChild") || "أؤكد أنني قمت بتسميع ورد الماضي") : (t("student.tamamPastConfirmation") || "أؤكد أن الرفيقة سمعت ورد الماضي")}
                                    </span>
                                </button>

                                {/* Present Checkbox Card */}
                                <button
                                    type="button"
                                    role="checkbox"
                                    aria-checked={presentChecked}
                                    disabled={!isPending}
                                    onClick={() => { setValidationError(null); setPresentChecked(prev => !prev); setWithoutBuddyChecked(false); setWithoutBuddySelfExcuseChecked(false); }}
                                    className={cn(
                                        "flex items-center gap-3 p-3 sm:p-4 rounded-xl border text-start transition-all duration-200 outline-none focus:ring-2 focus:ring-primary/20 select-none",
                                        presentChecked
                                            ? "border-primary bg-primary/5 text-foreground shadow-sm"
                                            : "border-border/60 bg-card hover:bg-muted/10 text-muted-foreground",
                                        !isPending && "opacity-60 cursor-not-allowed"
                                    )}
                                >
                                    <div className={cn(
                                        "w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all",
                                        presentChecked
                                            ? "border-primary bg-primary text-primary-foreground"
                                            : "border-muted-foreground/40 bg-transparent"
                                    )}>
                                        {presentChecked && (
                                            <svg className="w-3 h-3 stroke-current stroke-[3]" fill="none" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                            </svg>
                                        )}
                                    </div>
                                    <span className="text-sm font-bold text-foreground">
                                        {isSelfTamam ? (t("student.tamamPresentConfirmationChild") || "أؤكد أنني قمت بتسميع ورد الحاضر") : (t("student.tamamPresentConfirmation") || "أؤكد أن الرفيقة سمعت ورد الحاضر")}
                                    </span>
                                </button>

                                {/* Recited Without Companion Cards */}
                                {!isSelfTamam && [
                                    {
                                        key: "buddy-excuse",
                                        checked: withoutBuddyChecked,
                                        selfExcuse: false,
                                        label: t("student.tamamWithoutBuddyConfirmation") || "تم التسميع بدون الرفيقة لوجود عذر لديها",
                                    },
                                    {
                                        key: "self-excuse",
                                        checked: withoutBuddySelfExcuseChecked,
                                        selfExcuse: true,
                                        label: t("student.tamamWithoutBuddySelfExcuseConfirmation") || "تم التسميع بدون الرفيقة لوجود عذر لدي",
                                    },
                                ].map((option) => (
                                    <button
                                        key={option.key}
                                        type="button"
                                        role="checkbox"
                                        aria-checked={option.checked}
                                        disabled={!isPending}
                                        onClick={() => toggleWithoutBuddy(option.selfExcuse)}
                                        className={cn(
                                            "sm:col-span-2 flex items-center gap-3 p-3 sm:p-4 rounded-xl border text-start transition-all duration-200 outline-none focus:ring-2 focus:ring-primary/20 select-none min-h-[44px]",
                                            option.checked
                                                ? "border-primary bg-primary/5 text-foreground shadow-sm"
                                                : "border-border/60 bg-card hover:bg-muted/10 text-muted-foreground",
                                            !isPending && "opacity-60 cursor-not-allowed"
                                        )}
                                    >
                                        <div className={cn(
                                            "w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all",
                                            option.checked
                                                ? "border-primary bg-primary text-primary-foreground"
                                                : "border-muted-foreground/40 bg-transparent"
                                        )}>
                                            {option.checked && (
                                                <svg className="w-3 h-3 stroke-current stroke-[3]" fill="none" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                                </svg>
                                            )}
                                        </div>
                                        <span className="text-sm font-bold text-foreground">
                                            {option.label}
                                        </span>
                                    </button>
                                ))}
                            </div>

                            {validationError && (
                                <div role="alert" className="flex items-center gap-2 rounded-xl bg-destructive/10 border border-destructive/30 px-3 py-2.5 text-xs sm:text-sm font-bold text-destructive">
                                    <AlertCircle className="h-4 w-4 shrink-0" />
                                    <span>{validationError}</span>
                                </div>
                            )}
                        </div>

                        <button
                            onClick={handleConfirmTamam}
                            disabled={isButtonDisabled}
                            className={cn(
                                "w-full bg-primary hover:bg-primary/90 text-primary-foreground font-black py-4 sm:py-5 px-6 rounded-2xl transition-all hover:-translate-y-0.5 active:translate-y-0 flex items-center justify-center gap-3 shadow-xl shadow-primary/20",
                                isButtonDisabled && "opacity-50 cursor-not-allowed transform-none"
                            )}
                        >
                            {isSubmitting ? (
                                <><Loader2 className="h-6 w-6 animate-spin" /> {t("student.processing")}</>
                            ) : (
                                <><CheckCircle2 className="h-6 w-6" /> {t("student.confirmTamam")}</>
                            )}
                        </button>
                    </div>
                </div>
            )}
        </div>
      </div>
    </div>
  );
}
