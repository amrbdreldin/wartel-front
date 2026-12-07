import { NextResponse } from "next/server";
import { getFallbackSurahData } from "@/features/tasmee/data/fallbackSurahs";
import type { SurahMeta } from "@/features/tasmee/types";
import { buildSurahData } from "@/features/tasmee/utils/surahBuilder";

interface AlQuranAyah {
  numberInSurah: number;
  text: string;
}

interface AlQuranEdition {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation?: string;
  numberOfAyahs: number;
  revelationType: string;
  ayahs: AlQuranAyah[];
  edition: {
    identifier: string;
  };
}

interface AlQuranEditionsResponse {
  code: number;
  status: string;
  data?: AlQuranEdition[];
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ number: string }> }
) {
  const { number: rawNumber } = await context.params;
  const surahNumber = Number.parseInt(rawNumber, 10);

  if (
    !Number.isInteger(surahNumber) ||
    surahNumber < 1 ||
    surahNumber > 114 ||
    String(surahNumber) !== rawNumber
  ) {
    return NextResponse.json(
      { error: "Surah number must be an integer between 1 and 114." },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(
      `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/quran-uthmani,quran-simple-clean`,
      {
        next: { revalidate: 604800 },
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!res.ok) {
      throw new Error(`Upstream status ${res.status}`);
    }

    const payload = (await res.json()) as AlQuranEditionsResponse;
    const editions = payload.data;

    if (!Array.isArray(editions) || editions.length === 0) {
      throw new Error("Invalid surah editions payload");
    }

    const uthmaniEdition =
      editions.find((e) => e.edition?.identifier === "quran-uthmani") ??
      editions[0];
    const simpleEdition = editions.find(
      (e) => e.edition?.identifier === "quran-simple-clean"
    );

    const meta: SurahMeta = {
      number: uthmaniEdition.number,
      name: uthmaniEdition.name,
      englishName: uthmaniEdition.englishName,
      englishNameTranslation: uthmaniEdition.englishNameTranslation,
      numberOfAyahs: uthmaniEdition.numberOfAyahs,
      revelationType: uthmaniEdition.revelationType,
    };

    const simpleByAyah = new Map<number, string>();
    if (simpleEdition?.ayahs) {
      for (const ayah of simpleEdition.ayahs) {
        simpleByAyah.set(ayah.numberInSurah, ayah.text);
      }
    }

    const rawAyahs = uthmaniEdition.ayahs.map((ayah) => ({
      numberInSurah: ayah.numberInSurah,
      uthmaniText: ayah.text,
      simpleCleanText: simpleByAyah.get(ayah.numberInSurah),
    }));

    const surahData = buildSurahData(meta, rawAyahs);
    return NextResponse.json(surahData);
  } catch {
    const fallback = getFallbackSurahData(surahNumber);
    if (fallback) {
      return NextResponse.json(fallback);
    }

    return NextResponse.json(
      { error: "Unable to load surah data right now." },
      { status: 502 }
    );
  }
}
