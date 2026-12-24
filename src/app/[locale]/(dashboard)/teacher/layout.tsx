import type { Metadata } from "next";
import { TeacherAuthGuard } from "./_components/TeacherAuthGuard";

// ============================================================
// Teacher Layout – server component so it can export metadata
// ============================================================

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === "ar" ? "لوحة تحكم الأستاذ/ة" : "Teacher Dashboard",
  };
}

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  return <TeacherAuthGuard>{children}</TeacherAuthGuard>;
}

