import type { Metadata } from "next";
import { KidsPrayerChart } from "@/components/prayer-chart/KidsPrayerChart";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title:
      locale === "ar"
        ? "جدول الصلاة للأطفال | براعم ورتل"
        : "Kids Prayer Chart | Baraem Wartel",
  };
}

export default function StudentPrayerChartPage() {
  return <KidsPrayerChart embedded />;
}
