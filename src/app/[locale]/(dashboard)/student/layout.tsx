import type { Metadata } from "next";
import { StudentAuthGuard } from "./_components/StudentAuthGuard";

// ============================================================
// Student Layout – server component so it can export metadata
// ============================================================

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === "ar" ? "لوحة تحكم الطالب/ــة" : "Student Dashboard",
  };
}

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return <StudentAuthGuard>{children}</StudentAuthGuard>;
}


