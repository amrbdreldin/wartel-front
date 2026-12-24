import { AvailableGroupsView } from "@/components/groups/AvailableGroupsView";
import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const isAr = locale === "ar";
  return {
    title: isAr
      ? "المجموعات المتاحة للتقديم - لوحة المعلم/ة | أكاديمية ورتل"
      : "Available Groups - Teacher Dashboard | Wartel Academy",
    description: isAr
      ? "استعرض المجموعات المتاحة للتقديم في أكاديمية ورتل ومواعيدها وقدّم طلب التحقق للانضمام."
      : "Browse available groups to apply for at Wartel Academy, view schedules, and submit your join request.",
  };
}

export default function TeacherAvailableGroupsPage() {
  return <AvailableGroupsView />;
}
