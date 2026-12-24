import type { Metadata } from "next";
import { KidsPrayerChart } from "@/components/prayer-chart/KidsPrayerChart";

export const metadata: Metadata = {
  title: "جدول الصلاة للأطفال | براعم ورتل",
};

export default function StudentPrayerChartPage() {
  return <KidsPrayerChart embedded />;
}
