"use client";

import { useState, useRef } from "react";
import { useTranslations, useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { FormField } from "@/components/forms/FormField";
import { PhoneFormField } from "@/components/forms/PhoneFormField";
import { SubmitButton } from "@/components/ui/submit-button";
import { guestJoinSchema } from "@/utils/validation";
import { Form, Formik } from "formik";
import { UserPlus, AlertCircle, CheckCircle2, User as UserIcon, Users, Info } from "lucide-react";
import { useJoinGroupMutation } from "@/hooks/api/useGroupQueries";
import { useParentRegisterMutation } from "@/hooks/api/useAuthMutations";
import { requestNotificationToken } from "@/utils/firebaseMessaging";
import { TurnstileWidget, type TurnstileWidgetHandle } from "@/components/common/TurnstileWidget";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { JoinGroupRequest, JoinGroupResponse } from "@/services/group.service";
import type { ApiResponse } from "@/types/api.types";
import type { LoginResponse } from "@/types/auth.types";
import { UserRole } from "@/types/enums";
import { DirectJoinLoginModal } from "./DirectJoinLoginModal";
import { GroupVoiceRecorder, isVoiceValid } from "@/components/groups/GroupVoiceRecorder";
import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import {
  extractDirectJoinError,
  resolveGroupRoles,
  type DirectJoinApiError,
} from "./direct-join-utils";

// ============================================================
// GuestJoinForm – Registration form for unauthenticated users
// ============================================================

type TabKey = "parent" | "student";

export interface GuestJoinSuccessResult {
  telegramTrackingUrl?: string | null;
  redirectPath?: string;
  message?: string;
}

interface GuestJoinFormProps {
  groupId: number;
  allowedRoles?: Array<{ id: number; name: string }>;
  isDirectJoin?: boolean;
  requiresAudio?: boolean;
  onStudentJoinSuccess?: (result: GuestJoinSuccessResult) => void;
}

export function GuestJoinForm({
  groupId,
  allowedRoles,
  isDirectJoin = true,
  requiresAudio = false,
  onStudentJoinSuccess,
}: GuestJoinFormProps) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const { login: handleLoginState } = useAuth();
  const { mutate: joinGroup, isPending: isJoiningGroup } = useJoinGroupMutation();
  const { mutate: registerParent, isPending: isRegisteringParent } = useParentRegisterMutation();
  const recorder = useVoiceRecorder();
  const voiceReady = !requiresAudio || isVoiceValid(recorder);

  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [parentTurnstileToken, setParentTurnstileToken] = useState("");
  const [studentTurnstileToken, setStudentTurnstileToken] = useState("");
  const parentTurnstileRef = useRef<TurnstileWidgetHandle | null>(null);
  const studentTurnstileRef = useRef<TurnstileWidgetHandle | null>(null);

  const { hasParentOrSonRole, hasStudentRole, studentRole } = resolveGroupRoles(allowedRoles);
  const showTabs = hasStudentRole && hasParentOrSonRole;

  // Default active tab: student if student role is allowed, otherwise parent
  const [activeTab, setActiveTab] = useState<TabKey>(() =>
    hasStudentRole ? "student" : "parent"
  );

  const handlePostJoinSuccess = (
    res: ApiResponse<JoinGroupResponse> & Partial<JoinGroupResponse>,
    resetForm: () => void
  ) => {
    const data = res?.data;
    const token = res?.token || res?.access_token || data?.token || data?.access_token;
    const userObj = data?.user || res?.user;
    const telegramTrackingUrl = data?.telegram_tracking_url || res?.telegram_tracking_url || null;

    const successMsg = res?.message || t("directJoin.joinSuccess");
    toast.success(successMsg);

    if (token && userObj) {
      handleLoginState({
        user: {
          ...userObj,
          role: userObj.role as UserRole | undefined,
        },
        accessToken: token,
        refreshToken: res?.refresh_token || data?.refresh_token || "",
      });

      let redirectPath = `/${locale}/dashboard`;
      const roleIdStr = String(userObj.role_id);
      if (roleIdStr === "1" || roleIdStr === "3") {
        redirectPath = `/${locale}/student`;
      } else if (roleIdStr === "2") {
        redirectPath = `/${locale}/teacher`;
      } else if (roleIdStr === "5") {
        redirectPath = `/${locale}/parent`;
      }

      if (onStudentJoinSuccess) {
        onStudentJoinSuccess({ telegramTrackingUrl, redirectPath, message: successMsg });
      } else {
        router.push(redirectPath);
      }
    } else if (onStudentJoinSuccess) {
      resetForm();
      onStudentJoinSuccess({ telegramTrackingUrl, message: successMsg });
    } else {
      setFormSuccess(successMsg);
      resetForm();
    }
  };

  const handleStudentSubmit = async (
    values: { name: string; phone: string; password: string },
    { setSubmitting, resetForm }: { setSubmitting: (isSubmitting: boolean) => void; resetForm: () => void }
  ) => {
    setFormError(null);
    setFormSuccess(null);

    if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && !studentTurnstileToken) {
      setFormError("يرجى إتمام التحقق الأمني أعلاه قبل المتابعة.");
      setSubmitting(false);
      return;
    }

    const firebaseToken = await requestNotificationToken(t("notifications.blocked_guide"));
    const studentRoleId = studentRole ? Number(studentRole.id) : 1;

    const payload: JoinGroupRequest = {
      group_id: groupId,
      role_id: studentRoleId,
      name: values.name,
      phone: values.phone,
      password: values.password,
      recaptcha_token: studentTurnstileToken || undefined,
      firebase_token: firebaseToken || undefined,
      audio: requiresAudio ? recorder.recording?.file : null,
    };

    joinGroup(payload, {
      onSuccess: (res) => handlePostJoinSuccess(res, resetForm),
      onError: (err: DirectJoinApiError) => {
        studentTurnstileRef.current?.reset();
        setFormError(extractDirectJoinError(err, t("directJoin.joinError")));
      },
      onSettled: () => setSubmitting(false),
    });
  };

  const handleParentRegisterSubmit = async (
    values: { name: string; phone: string; password: string },
    { setSubmitting, resetForm }: { setSubmitting: (isSubmitting: boolean) => void; resetForm: () => void }
  ) => {
    setFormError(null);
    setFormSuccess(null);

    if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && !parentTurnstileToken) {
      setFormError("يرجى إتمام التحقق الأمني أعلاه قبل المتابعة.");
      setSubmitting(false);
      return;
    }

    const firebaseToken = await requestNotificationToken(t("notifications.blocked_guide"));

    registerParent(
      {
        full_name: values.name,
        mobile: values.phone,
        password: values.password,
        recaptcha_token: parentTurnstileToken || undefined,
        firebase_token: firebaseToken || undefined,
      },
      {
        onSuccess: (res: LoginResponse) => {
          const successMsg = res.message || t("directJoin.registerParentSuccess");
          toast.success(successMsg);

          const token = res.token || res.access_token;
          const userObj = res.user;

          if (token && userObj) {
            handleLoginState({
              user: userObj,
              accessToken: token,
              refreshToken: res.refresh_token || "",
            });
            // Stay on the direct join course page to show parent and children section
            router.refresh();
          } else {
            setFormSuccess(successMsg);
            resetForm();
          }
        },
        onError: (err: DirectJoinApiError) => {
          parentTurnstileRef.current?.reset();
          setFormError(extractDirectJoinError(err, t("directJoin.joinError")));
        },
        onSettled: () => setSubmitting(false),
      }
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <h2 className="text-lg font-bold text-foreground">
        {activeTab === "parent" && !showTabs
          ? t("directJoin.registerParentToJoin")
          : t("directJoin.registerToJoin")}
      </h2>

      {/* Tabs selection if both Student and Parent roles are allowed */}
      {showTabs && (
        <div className="grid grid-cols-2 p-1.5 bg-muted/60 rounded-xl border border-border/50 gap-1">
          <button
            type="button"
            onClick={() => {
              setActiveTab("student");
              setFormError(null);
              setFormSuccess(null);
            }}
            className={cn(
              "flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-bold transition-all duration-200",
              activeTab === "student"
                ? "bg-background text-foreground shadow-sm border border-border/40"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <UserIcon className="w-4 h-4" />
            <span>{t("directJoin.registerStudent")}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("parent");
              setFormError(null);
              setFormSuccess(null);
            }}
            className={cn(
              "flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-bold transition-all duration-200",
              activeTab === "parent"
                ? "bg-background text-foreground shadow-sm border border-border/40"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Users className="w-4 h-4" />
            <span>{t("directJoin.registerParent")}</span>
          </button>
        </div>
      )}

      {/* Common Alerts */}
      {formError && (
        <div className="w-full p-3.5 rounded-xl bg-destructive/10 border border-destructive/25 text-destructive flex items-start gap-2.5 animate-in fade-in slide-in-from-top-2 duration-300">
          <AlertCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
          <span className="font-semibold text-xs leading-normal text-start">{formError}</span>
        </div>
      )}
      {formSuccess && (
        <div className="w-full p-3.5 rounded-xl bg-success-500/10 border border-success-600/25 text-success-600 flex items-start gap-2.5 animate-in fade-in slide-in-from-top-2 duration-300">
          <CheckCircle2 className="w-4 h-4 text-success-600 shrink-0 mt-0.5" />
          <span className="font-semibold text-xs leading-normal text-start">{formSuccess}</span>
        </div>
      )}

      {/* Parent Registration Form */}
      {activeTab === "parent" && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-primary/5 border border-primary/15 text-primary text-xs leading-relaxed">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{t("directJoin.registerParentDescription")}</span>
          </div>

          <Formik
            initialValues={{ name: "", phone: "", password: "" }}
            validationSchema={guestJoinSchema}
            onSubmit={handleParentRegisterSubmit}
          >
            {({ isSubmitting }) => (
              <Form className="space-y-4">
                <FormField
                  name="name"
                  label={t("directJoin.fullName")}
                  placeholder={t("directJoin.namePlaceholder")}
                />

                <PhoneFormField
                  name="phone"
                  label={t("directJoin.phone")}
                  placeholder={t("directJoin.phonePlaceholder")}
                />

                <FormField
                  name="password"
                  label={t("directJoin.password")}
                  type="password"
                  placeholder={t("directJoin.passwordPlaceholder")}
                />

                <TurnstileWidget
                  ref={parentTurnstileRef}
                  action="register_parent"
                  onToken={setParentTurnstileToken}
                />

                <SubmitButton
                  label={t("directJoin.registerParentBtn")}
                  loadingLabel={t("directJoin.joiningInProgress")}
                  isSubmitting={isRegisteringParent || isSubmitting}
                  icon={<UserPlus className="h-4 w-4" />}
                />
              </Form>
            )}
          </Formik>
        </div>
      )}

      {/* Student Direct Join Form */}
      {activeTab === "student" && (
        <Formik
          initialValues={{ name: "", phone: "", password: "" }}
          validationSchema={guestJoinSchema}
          onSubmit={handleStudentSubmit}
        >
          {({ isSubmitting }) => (
            <Form className="space-y-4 animate-in fade-in duration-200">
              <FormField
                name="name"
                label={t("directJoin.fullName")}
                placeholder={t("directJoin.namePlaceholder")}
              />

              <PhoneFormField
                name="phone"
                label={t("directJoin.phone")}
                placeholder={t("directJoin.phonePlaceholder")}
              />

              <FormField
                name="password"
                label={t("directJoin.password")}
                type="password"
                placeholder={t("directJoin.passwordPlaceholder")}
              />

              {requiresAudio && (
                <GroupVoiceRecorder recorder={recorder} disabled={isJoiningGroup || isSubmitting} />
              )}

              <TurnstileWidget
                ref={studentTurnstileRef}
                action="join_group"
                onToken={setStudentTurnstileToken}
              />

              <SubmitButton
                label={isDirectJoin ? t("directJoin.joinCourse") : t("directJoin.submitApplication")}
                loadingLabel={isDirectJoin ? t("directJoin.joiningInProgress") : t("directJoin.submittingApplication")}
                isSubmitting={isJoiningGroup || isSubmitting}
                disabled={!voiceReady}
                icon={<UserPlus className="h-4 w-4" />}
              />
            </Form>
          )}
        </Formik>
      )}

      {/* Login link for existing users / teachers */}
      <div className="pt-2 text-center text-xs text-muted-foreground border-t border-border/40">
        <span>{t("directJoin.alreadyHaveAccount")} </span>
        <button
          type="button"
          onClick={() => setIsLoginModalOpen(true)}
          className="font-bold text-primary hover:underline transition-colors cursor-pointer inline-block"
        >
          {t("directJoin.login")}
        </button>
      </div>

      {/* Login Modal */}
      <DirectJoinLoginModal
        open={isLoginModalOpen}
        onOpenChange={setIsLoginModalOpen}
      />
    </div>
  );
}
