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
      ? "تواصل معنا - الرسائل والدعم الفني | أكاديمية ورتل"
      : "Contact Us - Messages & Support | Wartel Academy",
    description: isAr
      ? "تواصل مع إدارة أكاديمية ورتل واستفسر عن الحلقات وتابع رسائل الدعم الفني بكل سهولة."
      : "Contact Wartel Academy administration, ask about classes, and track support messages easily.",
  };
}

export default function StudentContactUsPage() {
  return <ContactUsView />;
}
