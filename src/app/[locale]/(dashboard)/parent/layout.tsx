import type { Metadata } from "next";
import { ParentAuthGuard } from "./_components/ParentAuthGuard";

// ============================================================
// Parent Layout – server component so it can export metadata
// ============================================================

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === "ar" ? "لوحة تحكم ولي الأمر" : "Parent Dashboard",
  };
}

export default function ParentLayout({ children }: { children: React.ReactNode }) {
  return <ParentAuthGuard>{children}</ParentAuthGuard>;
}

