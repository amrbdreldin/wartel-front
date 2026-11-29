"use client";

import { useState } from "react";
import { Formik, Form } from "formik";
import * as Yup from "yup";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  KeyRound,
  Phone,
  CheckCircle2,
  Loader2,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { PhoneFormField } from "@/components/forms/PhoneFormField";
import { Button } from "@/components/ui/button";
import {
  TelegramBotActivationCard,
  TelegramIcon,
} from "@/components/common/TelegramBotActivationCard";
import {
  useResetPasswordRequestMutation,
  useResetPasswordTelegramMutation,
} from "@/hooks/api/useAuthMutations";

// ============================================================
// ResetPasswordDialog – popup for resetting password via
// Telegram (with fallback prompt to activate the Telegram bot)
// ============================================================

interface ResetPasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type DialogStep = "form" | "telegram_required" | "success";

export function ResetPasswordDialog({ open, onOpenChange }: ResetPasswordDialogProps) {
  const t = useTranslations();
  const [step, setStep] = useState<DialogStep>("form");
  const [submittedPhone, setSubmittedPhone] = useState("");
  const [telegramTrackingUrl, setTelegramTrackingUrl] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Kept intact for future use if manual admin reset requests are re-enabled
  const { mutate: resetPasswordRequest, isPending: isManualPending } =
    useResetPasswordRequestMutation();

  const { mutate: resetPasswordTelegram, isPending: isTelegramPending } =
    useResetPasswordTelegramMutation();

  const phoneSchema = Yup.object({
    phone: Yup.string()
      .matches(/^01[0125][0-9]{8}$/, t("validation.phoneInvalid"))
      .required(t("validation.required")),
  });

  const localizeBackendMessage = (message?: string): string | undefined => {
    if (!message) return undefined;
    const trimmed = message.trim();
    const messageMap: Record<string, string> = {
      "A new password has been generated and sent to your Telegram account successfully":
        t("auth.resetPasswordTelegramSuccessToast"),
      "You need to activate the Telegram bot first to receive your new password":
        t("auth.resetPasswordTelegramRequiredToast"),
      "Phone number does not exist in the system":
        t("auth.resetPasswordErrorPhoneNotFound"),
      "Failed to send the new password via Telegram. Please make sure you have not blocked the bot and try again.":
        t("auth.resetPasswordErrorTelegramSendFailed"),
      "An error occurred while resetting your password":
        t("auth.resetPasswordErrorGeneral"),
      "Password reset request submitted successfully":
        t("auth.resetPasswordRequestSuccess"),
      "Account is suspended":
        t("auth.resetPasswordErrorAccountSuspended"),
      "Account is pending approval":
        t("auth.resetPasswordErrorAccountPending"),
      "Account is inactive":
        t("auth.resetPasswordErrorAccountInactive"),
      "Account is banned":
        t("auth.resetPasswordErrorAccountBanned"),
      "Account is not active":
        t("auth.resetPasswordErrorAccountNotActive"),
    };
    return messageMap[trimmed] ?? message;
  };

  const extractErrorMessage = (err: unknown): string => {
    const errorObj = err as {
      response?: { data?: { message?: string; errors?: Record<string, string[]> } };
      message?: string;
    };
    const responseData = errorObj.response?.data;
    const validationErrors = responseData?.errors;
    if (validationErrors && typeof validationErrors === "object") {
      const firstErr = Object.values(validationErrors).flat()[0];
      if (firstErr) {
        const rawErr = String(firstErr);
        return localizeBackendMessage(rawErr) || rawErr;
      }
    }
    return localizeBackendMessage(responseData?.message) || t("common.errorOccurred");
  };

  // Kept intact for future use (button currently commented out below)
  const handleManualResetRequest = (
    phone: string,
    onDone?: () => void
  ) => {
    setFormError(null);
    resetPasswordRequest(phone, {
      onSuccess: (res) => {
        const msg = localizeBackendMessage(res?.message) || t("auth.resetPasswordRequestSuccess");
        setSuccessMessage(msg);
        setStep("success");
        toast.success(msg);
      },
      onError: (err) => {
        const msg = extractErrorMessage(err);
        setFormError(msg);
        toast.error(msg);
      },
      onSettled: () => onDone?.(),
    });
  };
  void handleManualResetRequest;
  void isManualPending;

  const submitTelegramReset = (phone: string, onDone?: () => void) => {
    setFormError(null);
    setSubmittedPhone(phone);

    resetPasswordTelegram(phone, {
      onSuccess: (res) => {
        const data = res?.data;
        if (data && data.telegram_linked === false) {
          setTelegramTrackingUrl(data.telegram_tracking_url ?? null);
          setStep("telegram_required");
          toast.info(t("auth.resetPasswordTelegramRequiredToast"));
          return;
        }

        setSuccessMessage(t("auth.resetPasswordTelegramSuccessTitle"));
        setStep("success");
        toast.success(t("auth.resetPasswordTelegramSuccessToast"));
      },
      onError: (err) => {
        const msg = extractErrorMessage(err);
        setFormError(msg);
        toast.error(msg);
      },
      onSettled: () => onDone?.(),
    });
  };

  const handleSubmit = (
    values: { phone: string },
    { setSubmitting }: { setSubmitting: (isSubmitting: boolean) => void }
  ) => {
    submitTelegramReset(values.phone, () => setSubmitting(false));
  };

  const handleClose = (isOpen: boolean) => {
    if (!isOpen) {
      setTimeout(() => {
        setStep("form");
        setFormError(null);
        setSuccessMessage(null);
        setTelegramTrackingUrl(null);
      }, 300);
    }
    onOpenChange(isOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="w-[calc(100%-2rem)] max-h-[90vh] overflow-y-auto sm:max-w-md rounded-2xl p-5 sm:p-6">
        {step === "form" && (
          <>
            <DialogHeader>
              <div className="flex items-center gap-3 mb-1 text-start">
                <div className="w-11 h-11 rounded-xl bg-[#0088cc]/10 text-[#0088cc] flex items-center justify-center shrink-0">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <DialogTitle className="text-base sm:text-lg font-bold">
                    {t("auth.resetPasswordRequest")}
                  </DialogTitle>
                  <DialogDescription className="text-xs mt-0.5 leading-relaxed">
                    {t("auth.resetPasswordTelegramDesc")}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <Formik
              initialValues={{ phone: submittedPhone }}
              enableReinitialize
              validationSchema={phoneSchema}
              onSubmit={handleSubmit}
            >
              {({ isSubmitting }) => (
                <Form className="space-y-4 mt-2">
                  <PhoneFormField
                    name="phone"
                    label={t("common.phone") || "رقم الهاتف"}
                    placeholder={t("auth.phonePlaceholder") || "010xxxxxxx"}
                    icon={<Phone className="h-4 w-4 text-primary/60" />}
                  />

                  {formError && (
                    <div className="w-full p-3 rounded-xl bg-destructive/10 border border-destructive/25 text-destructive flex items-start gap-2.5 animate-in fade-in slide-in-from-top-1 duration-200">
                      <AlertCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
                      <span className="font-semibold text-xs leading-relaxed text-start break-words min-w-0">
                        {formError}
                      </span>
                    </div>
                  )}

                  <Button
                    type="submit"
                    className="w-full min-h-[44px] rounded-xl text-sm font-bold bg-[#0088cc] hover:bg-[#0077b5] text-white transition-all duration-200 shadow-md shadow-[#0088cc]/20 gap-2"
                    disabled={isSubmitting || isTelegramPending}
                  >
                    {isSubmitting || isTelegramPending ? (
                      <span className="flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {t("common.loading")}
                      </span>
                    ) : (
                      <>
                        <TelegramIcon className="h-4 w-4 shrink-0" />
                        <span>{t("auth.sendPasswordViaTelegram")}</span>
                      </>
                    )}
                  </Button>

                  {/*
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleManualResetRequest(values.phone)}
                    className="w-full min-h-[44px] rounded-xl text-sm font-bold transition-all duration-200 gap-2"
                    disabled={isSubmitting || isManualPending}
                  >
                    {isManualPending ? (
                      <span className="flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {t("common.loading")}
                      </span>
                    ) : (
                      <>
                        <KeyRound className="h-4 w-4" />
                        {t("auth.submitResetRequest")}
                      </>
                    )}
                  </Button>
                  */}
                </Form>
              )}
            </Formik>
          </>
        )}

        {step === "telegram_required" && (
          <div className="space-y-4">
            <DialogHeader className="text-center items-center space-y-2.5">
              <div className="w-14 h-14 rounded-2xl bg-[#0088cc]/15 text-[#0088cc] flex items-center justify-center ring-4 ring-[#0088cc]/10">
                <TelegramIcon className="w-7 h-7" />
              </div>
              <DialogTitle className="text-lg sm:text-xl font-bold text-center">
                {t("auth.resetPasswordTelegramRequiredTitle")}
              </DialogTitle>
            </DialogHeader>

            <TelegramBotActivationCard
              telegramTrackingUrl={telegramTrackingUrl}
              description={t("auth.resetPasswordTelegramRequiredDesc")}
              warning={t("auth.resetPasswordTelegramRequiredWarning")}
            />

            {formError && (
              <div className="w-full p-3 rounded-xl bg-destructive/10 border border-destructive/25 text-destructive flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
                <span className="font-semibold text-xs leading-relaxed text-start break-words min-w-0">
                  {formError}
                </span>
              </div>
            )}

            <div className="flex flex-col gap-2.5 pt-1">
              <Button
                type="button"
                onClick={() => submitTelegramReset(submittedPhone)}
                disabled={isTelegramPending}
                className="w-full min-h-[44px] rounded-xl text-sm font-bold gradient-primary text-white hover:opacity-90 transition-all gap-2"
              >
                {isTelegramPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{t("common.loading")}</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4 shrink-0" />
                    <span>{t("auth.resetPasswordTelegramRetry")}</span>
                  </>
                )}
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setFormError(null);
                  setStep("form");
                }}
                disabled={isTelegramPending}
                className="w-full min-h-[44px] rounded-xl text-sm font-semibold"
              >
                {t("auth.changePhoneNumber")}
              </Button>
            </div>
          </div>
        )}

        {step === "success" && (
          <div className="text-center space-y-4 py-3">
            <div className="w-16 h-16 mx-auto rounded-full bg-success-500/10 border border-success-500/20 flex items-center justify-center animate-in zoom-in-95 duration-500">
              <CheckCircle2 className="w-8 h-8 text-success-600" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-bold text-foreground">
                {successMessage || t("auth.resetPasswordTelegramSuccessTitle")}
              </h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {t("auth.resetPasswordTelegramSuccessDesc")}
              </p>
            </div>

            <Button
              type="button"
              variant="outline"
              className="w-full min-h-[44px] rounded-xl text-sm font-bold transition-all duration-200 gap-2"
              onClick={() => handleClose(false)}
            >
              {t("auth.backToLogin")}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
