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
      ? "تواصل معنا - الرسائل والدعم الفني لأولياء الأمور | أكاديمية ورتل"
      : "Contact Us - Parent Support | Wartel Academy",
    description: isAr
      ? "تواصل مع إدارة أكاديمية ورتل واستفسر عن حلقات الأبناء وتابع رسائل الدعم الفني بكل سهولة."
      : "Contact Wartel Academy administration, ask about your children's classes, and track support messages easily.",
  };
}

export default function ParentContactUsPage() {
  return <ContactUsView />;
}
