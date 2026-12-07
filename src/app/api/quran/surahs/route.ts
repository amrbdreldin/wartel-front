import { NextResponse } from "next/server";
import { FALLBACK_SURAH_META } from "@/features/tasmee/data/fallbackSurahs";
import type { SurahMeta } from "@/features/tasmee/types";

interface AlQuranSurahListResponse {
  code: number;
  status: string;
  data?: Array<{
    number: number;
    name: string;
    englishName: string;
    englishNameTranslation?: string;
    numberOfAyahs: number;
    revelationType: string;
  }>;
}

export async function GET() {
  try {
    const res = await fetch("https://api.alquran.cloud/v1/surah", {
      next: { revalidate: 604800 },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      throw new Error(`Upstream status ${res.status}`);
    }

    const payload = (await res.json()) as AlQuranSurahListResponse;
    if (!Array.isArray(payload.data) || payload.data.length === 0) {
      throw new Error("Invalid surah list payload");
    }

    const surahs: SurahMeta[] = payload.data.map((s) => ({
      number: s.number,
      name: s.name,
      englishName: s.englishName,
      englishNameTranslation: s.englishNameTranslation,
      numberOfAyahs: s.numberOfAyahs,
      revelationType: s.revelationType,
    }));

    return NextResponse.json({ surahs, isFallback: false });
  } catch {
    return NextResponse.json({ surahs: FALLBACK_SURAH_META, isFallback: true });
  }
}
