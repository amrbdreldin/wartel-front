import type { SurahData, SurahMeta } from "../types";
import { buildSurahData, type RawAyahPair } from "../utils/surahBuilder";

export const FALLBACK_SURAH_META: SurahMeta[] = [
  {
    number: 1,
    name: "سُورَةُ ٱلْفَاتِحَةِ",
    englishName: "Al-Faatiha",
    englishNameTranslation: "The Opening",
    numberOfAyahs: 7,
    revelationType: "Meccan",
  },
  {
    number: 103,
    name: "سُورَةُ العَصۡرِ",
    englishName: "Al-Asr",
    englishNameTranslation: "The Declining Day",
    numberOfAyahs: 3,
    revelationType: "Meccan",
  },
  {
    number: 108,
    name: "سُورَةُ الكَوۡثَرِ",
    englishName: "Al-Kawthar",
    englishNameTranslation: "Abundance",
    numberOfAyahs: 3,
    revelationType: "Meccan",
  },
  {
    number: 112,
    name: "سُورَةُ الإِخۡلَاصِ",
    englishName: "Al-Ikhlaas",
    englishNameTranslation: "Sincerity",
    numberOfAyahs: 4,
    revelationType: "Meccan",
  },
  {
    number: 113,
    name: "سُورَةُ الفَلَقِ",
    englishName: "Al-Falaq",
    englishNameTranslation: "The Dawn",
    numberOfAyahs: 5,
    revelationType: "Meccan",
  },
  {
    number: 114,
    name: "سُورَةُ النَّاسِ",
    englishName: "An-Naas",
    englishNameTranslation: "Mankind",
    numberOfAyahs: 6,
    revelationType: "Meccan",
  },
];

const FALLBACK_RAW_AYAHS: Record<number, RawAyahPair[]> = {
  1: [
    {
      numberInSurah: 1,
      uthmaniText: "بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ",
      simpleCleanText: "بسم الله الرحمن الرحيم",
    },
    {
      numberInSurah: 2,
      uthmaniText: "ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ",
      simpleCleanText: "الحمد لله رب العالمين",
    },
    {
      numberInSurah: 3,
      uthmaniText: "ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ",
      simpleCleanText: "الرحمن الرحيم",
    },
    {
      numberInSurah: 4,
      uthmaniText: "مَـٰلِكِ يَوْمِ ٱلدِّينِ",
      simpleCleanText: "مالك يوم الدين",
    },
    {
      numberInSurah: 5,
      uthmaniText: "إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ",
      simpleCleanText: "إياك نعبد وإياك نستعين",
    },
    {
      numberInSurah: 6,
      uthmaniText: "ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ",
      simpleCleanText: "اهدنا الصراط المستقيم",
    },
    {
      numberInSurah: 7,
      uthmaniText:
        "صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ",
      simpleCleanText:
        "صراط الذين أنعمت عليهم غير المغضوب عليهم ولا الضالين",
    },
  ],
  103: [
    {
      numberInSurah: 1,
      uthmaniText: "وَٱلْعَصْرِ",
      simpleCleanText: "والعصر",
    },
    {
      numberInSurah: 2,
      uthmaniText: "إِنَّ ٱلْإِنسَـٰنَ لَفِى خُسْرٍ",
      simpleCleanText: "إن الإنسان لفي خسر",
    },
    {
      numberInSurah: 3,
      uthmaniText:
        "إِلَّا ٱلَّذِينَ ءَامَنُوا۟ وَعَمِلُوا۟ ٱلصَّـٰلِحَـٰتِ وَتَوَاصَوْا۟ بِٱلْحَقِّ وَتَوَاصَوْا۟ بِٱلصَّبْرِ",
      simpleCleanText:
        "إلا الذين آمنوا وعملوا الصالحات وتواصوا بالحق وتواصوا بالصبر",
    },
  ],
  108: [
    {
      numberInSurah: 1,
      uthmaniText: "إِنَّآ أَعْطَيْنَـٰكَ ٱلْكَوْثَرَ",
      simpleCleanText: "إنا أعطيناك الكوثر",
    },
    {
      numberInSurah: 2,
      uthmaniText: "فَصَلِّ لِرَبِّكَ وَٱنْحَرْ",
      simpleCleanText: "فصل لربك وانحر",
    },
    {
      numberInSurah: 3,
      uthmaniText: "إِنَّ شَانِئَكَ هُوَ ٱلْأَبْتَرُ",
      simpleCleanText: "إن شانئك هو الأبتر",
    },
  ],
  112: [
    {
      numberInSurah: 1,
      uthmaniText: "قُلْ هُوَ ٱللَّهُ أَحَدٌ",
      simpleCleanText: "قل هو الله أحد",
    },
    {
      numberInSurah: 2,
      uthmaniText: "ٱللَّهُ ٱلصَّمَدُ",
      simpleCleanText: "الله الصمد",
    },
    {
      numberInSurah: 3,
      uthmaniText: "لَمْ يَلِدْ وَلَمْ يُولَدْ",
      simpleCleanText: "لم يلد ولم يولد",
    },
    {
      numberInSurah: 4,
      uthmaniText: "وَلَمْ يَكُن لَّهُۥ كُفُوًا أَحَدٌۢ",
      simpleCleanText: "ولم يكن له كفوا أحد",
    },
  ],
  113: [
    {
      numberInSurah: 1,
      uthmaniText: "قُلْ أَعُوذُ بِرَبِّ ٱلْفَلَقِ",
      simpleCleanText: "قل أعوذ برب الفلق",
    },
    {
      numberInSurah: 2,
      uthmaniText: "مِن شَرِّ مَا خَلَقَ",
      simpleCleanText: "من شر ما خلق",
    },
    {
      numberInSurah: 3,
      uthmaniText: "وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ",
      simpleCleanText: "ومن شر غاسق إذا وقب",
    },
    {
      numberInSurah: 4,
      uthmaniText: "وَمِن شَرِّ ٱلنَّفَّـٰثَـٰتِ فِى ٱلْعُقَدِ",
      simpleCleanText: "ومن شر النفاثات في العقد",
    },
    {
      numberInSurah: 5,
      uthmaniText: "وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ",
      simpleCleanText: "ومن شر حاسد إذا حسد",
    },
  ],
  114: [
    {
      numberInSurah: 1,
      uthmaniText: "قُلْ أَعُوذُ بِرَبِّ ٱلنَّاسِ",
      simpleCleanText: "قل أعوذ برب الناس",
    },
    {
      numberInSurah: 2,
      uthmaniText: "مَلِكِ ٱلنَّاسِ",
      simpleCleanText: "ملك الناس",
    },
    {
      numberInSurah: 3,
      uthmaniText: "إِلَـٰهِ ٱلنَّاسِ",
      simpleCleanText: "إله الناس",
    },
    {
      numberInSurah: 4,
      uthmaniText: "مِن شَرِّ ٱلْوَسْوَاسِ ٱلْخَنَّاسِ",
      simpleCleanText: "من شر الوسواس الخناس",
    },
    {
      numberInSurah: 5,
      uthmaniText: "ٱلَّذِى يُوَسْوِسُ فِى صُدُورِ ٱلنَّاسِ",
      simpleCleanText: "الذي يوسوس في صدور الناس",
    },
    {
      numberInSurah: 6,
      uthmaniText: "مِنَ ٱلْجِنَّةِ وَٱلنَّاسِ",
      simpleCleanText: "من الجنة والناس",
    },
  ],
};

export function getFallbackSurahData(surahNumber: number): SurahData | null {
  const meta = FALLBACK_SURAH_META.find((s) => s.number === surahNumber);
  const rawAyahs = FALLBACK_RAW_AYAHS[surahNumber];
  if (!meta || !rawAyahs) return null;
  return buildSurahData(meta, rawAyahs, { isFallback: true });
}
