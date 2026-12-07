import type { SurahData, SurahMeta, TasmeeAyah, TasmeeWord } from "../types";
import {
  buildWordMatchVariants,
  normalizeArabic,
  splitAyahIntoDisplayWords,
} from "./arabicNormalizer";

export interface RawAyahPair {
  numberInSurah: number;
  uthmaniText: string;
  simpleCleanText?: string;
}

const BASMALA_NORMALIZED = ["بسم", "الله", "الرحمن", "الرحيم"];

function stripLeadingBasmalaTokens(tokens: string[]): string[] {
  if (tokens.length < 4) return tokens;
  const firstFour = tokens.slice(0, 4).map((t) => normalizeArabic(t));
  const matchesBasmala = BASMALA_NORMALIZED.every(
    (expected, idx) => firstFour[idx] === expected
  );
  return matchesBasmala ? tokens.slice(4) : tokens;
}

/**
 * Converts raw Uthmani & simple-clean ayah texts into structured TasmeeAyah[]
 * with per-word match variants and clean Basmala handling for Surahs 2..114 (except 9).
 */
export function buildSurahData(
  meta: SurahMeta,
  rawAyahs: RawAyahPair[],
  options: { isFallback?: boolean } = {}
): SurahData {
  const shouldStripBasmala = meta.number !== 1 && meta.number !== 9;
  const showBasmalaHeader = shouldStripBasmala;

  let globalIndex = 0;
  const ayahs: TasmeeAyah[] = rawAyahs.map((raw) => {
    let uthmaniWords = splitAyahIntoDisplayWords(raw.uthmaniText);
    let simpleWords = raw.simpleCleanText
      ? raw.simpleCleanText.trim().split(/\s+/).filter(Boolean)
      : [];

    if (shouldStripBasmala && raw.numberInSurah === 1) {
      uthmaniWords = stripLeadingBasmalaTokens(uthmaniWords);
      simpleWords = stripLeadingBasmalaTokens(simpleWords);
    }

    const useAlignedSimple = simpleWords.length === uthmaniWords.length;

    const words: TasmeeWord[] = uthmaniWords.map((uthmaniText, wordIdx) => {
      const simpleCleanWord = useAlignedSimple ? simpleWords[wordIdx] : undefined;
      const word: TasmeeWord = {
        id: `${meta.number}:${raw.numberInSurah}:${wordIdx}`,
        ayahNumber: raw.numberInSurah,
        wordIndexInAyah: wordIdx,
        globalIndex,
        uthmaniText,
        matchVariants: buildWordMatchVariants(uthmaniText, simpleCleanWord),
      };
      globalIndex += 1;
      return word;
    });

    return {
      numberInSurah: raw.numberInSurah,
      words,
    };
  });

  return {
    meta,
    showBasmalaHeader,
    ayahs,
    isFallback: options.isFallback,
  };
}
