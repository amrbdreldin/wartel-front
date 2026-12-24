import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { Button } from "@/components/ui/button";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";

// ============================================================
// 404 – Not Found Page
// ============================================================

export default async function NotFound() {
  const locale = await getLocale();
  const t = await getTranslations("common");

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 pt-24 pb-12 text-center">
      <LandingNavbar solid />
      <h1 className="text-6xl font-bold text-primary mb-4">404</h1>
      <p className="text-xl text-muted-foreground mb-8">
        {t("notFoundDesc")}
      </p>
      <Link href={`/${locale}`}>
        <Button>{t("backToHome")}</Button>
      </Link>
    </div>
  );
}
