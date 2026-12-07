import type { Metadata } from "next";
import { TasmeeAiView } from "@/features/tasmee/components/TasmeeAiView";

export const metadata: Metadata = {
  title: "التسميع الذكي بالصوت (تجريبي)",
};

export default function StudentTasmeeAiPage() {
  return <TasmeeAiView />;
}
