import type { Metadata } from "next";
import { TasmeeAiView } from "@/features/tasmee/components/TasmeeAiView";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title:
      locale === "ar"
        ? "التسميع الذكي بالصوت (تجريبي)"
        : "AI Voice Recitation (Beta)",
  };
}

export default function StudentTasmeeAiPage() {
  return <TasmeeAiView />;
}
