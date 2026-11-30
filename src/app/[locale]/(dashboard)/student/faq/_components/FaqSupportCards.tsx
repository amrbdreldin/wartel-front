"use client";

import { Headphones, HelpCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";

export function FaqSupportCards() {
  const t = useTranslations("student.faq");
  const tNav = useTranslations("nav");
  const locale = useLocale();

  return (
    <div className="space-y-6">
      {/* Need More Help Card */}
      <div className="relative overflow-hidden bg-primary/5 border border-primary/20 rounded-3xl p-6 shadow-xs space-y-4">
        <div className="w-10 h-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center font-bold">
          <HelpCircle className="w-5 h-5" />
        </div>

        <div className="space-y-1">
          <h3 className="font-bold text-foreground text-base">
            {t("needMoreHelp")}
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t("needMoreHelpDesc")}
          </p>
        </div>

        <div className="space-y-2.5 pt-2">
          {/* Tickets System Button */}
          <Link
            href={`/${locale}/student/contact-us`}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs md:text-sm font-bold shadow-xs hover:bg-primary/90 transition-all"
          >
            <Headphones className="w-4 h-4" />
            <span>{tNav("contactUs")}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
