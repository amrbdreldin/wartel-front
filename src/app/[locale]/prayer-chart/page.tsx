import type { Metadata } from "next";
import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { KidsPrayerChart } from "@/components/prayer-chart/KidsPrayerChart";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const isAr = locale !== "en";
  return {
    title: isAr
      ? "جدول الصلاة للأطفال | براعم ورتل"
      : "Kids Prayer Chart | Wartel Academy",
    description: isAr
      ? "لعبة جدول الصلاة التفاعلي للأطفال من براعم ورتل — سجّل صلوات اليوم بالسحب والإفلات مع بالونات وألعاب نارية وأصوات تشجيع!"
      : "Interactive kids prayer tracker by Wartel Academy — drag and drop today's prayers with balloons, fireworks, and cheerful encouragement!",
  };
}

export default function PrayerChartPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <LandingNavbar />
      <main className="flex-1">
        <KidsPrayerChart />
      </main>
      <LandingFooter />
    </div>
  );
}
