"use client";

import { useAuth } from "@/hooks/useAuth";
import { DashboardSkeleton } from "@/components/common/DashboardSkeleton";
import { useState, useEffect } from "react";
import Cookies from "js-cookie";
import { PARENT_TOKEN_KEY, TOKEN_KEY, USER_KEY } from "@/lib/constants";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";

export function ParentAuthGuard({ children }: { children: React.ReactNode }) {
  const { restoreParentSession } = useAuth();
  const [mounted, setMounted] = useState(false);
  const router = useRouter();
  const locale = useLocale();

  useEffect(() => {
    const hadParentBackup = !!Cookies.get(PARENT_TOKEN_KEY);

    if (hadParentBackup) {
      restoreParentSession();
    }

    const token = Cookies.get(TOKEN_KEY);
    if (!token) {
      Cookies.remove(USER_KEY, { path: "/" });
      router.replace(`/${locale}/login`);
      return;
    }

    setMounted(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!mounted) {
    return <DashboardSkeleton />;
  }

  return <>{children}</>;
}

