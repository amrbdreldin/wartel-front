"use client";

import { DashboardSkeleton } from "@/components/common/DashboardSkeleton";
import { TOKEN_KEY, USER_KEY } from "@/lib/constants";
import Cookies from "js-cookie";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";

export function StudentAuthGuard({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const router = useRouter();
  const locale = useLocale();

  useEffect(() => {
    // Clean up legacy switching flag if still present
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("switching_to_student");
    }

    const token = Cookies.get(TOKEN_KEY);
    if (!token) {
      Cookies.remove(USER_KEY, { path: "/" });
      router.replace(`/${locale}/login`);
      return;
    }

    setMounted(true);
  }, [locale, router]);

  if (!mounted) {
    return <DashboardSkeleton />;
  }

  return <>{children}</>;
}

