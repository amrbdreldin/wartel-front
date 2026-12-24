import { ContactUsView } from "@/components/contact/ContactUsView";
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
      ? "تواصل معنا - الرسائل والدعم الفني للمعلمين | أكاديمية ورتل"
      : "Contact Us - Teacher Support | Wartel Academy",
    description: isAr
      ? "تواصل مع إدارة أكاديمية ورتل واستفسر عن الحلقات والطلبات وتابع رسائل الدعم الفني بكل سهولة."
      : "Contact Wartel Academy administration, ask about classes and requests, and track support messages easily.",
  };
}

export default function TeacherContactUsPage() {
  return <ContactUsView />;
}
