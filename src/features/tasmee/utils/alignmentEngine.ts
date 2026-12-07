import type { TasmeeWord, WordStatus } from "../types";
import { isWordMatch, normalizeArabic } from "./arabicNormalizer";

export interface AlignmentInput {
  words: TasmeeWord[];
  cursor: number;
  wordStatuses: WordStatus[];
  transcriptAlternatives: string[];
  tokenOffset?: number;
  maxLookahead?: number;
  isFinal: boolean;
}

export interface AlignmentResult {
  nextCursor: number;
  updatedStatuses: WordStatus[];
  matchedWordsCount: number;
  skippedAdded: number;
  hadMismatch: boolean;
  consumedTokensCount: number;
}

interface CandidateRun {
  nextCursor: number;
  updatedStatuses: WordStatus[];
  matchedWordsCount: number;
  skippedAdded: number;
  consumedTokensCount: number;
  hasTokens: boolean;
}

function runSingleAlternative(
  tokens: string[],
  words: TasmeeWord[],
  startCursor: number,
  initialStatuses: WordStatus[]
): CandidateRun {
  const statuses = [...initialStatuses];
  let cursor = startCursor;
  let matchedWordsCount = 0;
  let lastConsumedTokenIdx = -1;

  // Advance past any pre-revealed word (e.g. first-word mode) ONLY when the student
  // starts directly on the immediately following word in the same ayah.
  // Never skip hidden words or accept out-of-order words.
  let i = 0;
  while (i < tokens.length && cursor < words.length) {
    const token = tokens[i];
    const currentWord = words[cursor];

    // 1. Direct match on expected cursor word
    if (isWordMatch(token, currentWord.matchVariants)) {
      if (statuses[cursor] === "hidden" || statuses[cursor] === "skipped") {
        statuses[cursor] = "revealed";
      }
      matchedWordsCount += 1;
      cursor += 1;
      lastConsumedTokenIdx = i;
      i += 1;
      continue;
    }

    // 2. Two-token join match (e.g. spoken "يا ايها" vs Uthmani "يَـٰٓأَيُّهَا")
    if (i + 1 < tokens.length) {
      const joined = `${token}${tokens[i + 1]}`;
      if (isWordMatch(joined, currentWord.matchVariants)) {
        if (statuses[cursor] === "hidden" || statuses[cursor] === "skipped") {
          statuses[cursor] = "revealed";
        }
        matchedWordsCount += 1;
        cursor += 1;
        lastConsumedTokenIdx = i + 1;
        i += 2;
        continue;
      }
    }

    // 3. Pre-revealed word pass-through only (e.g. first-word mode):
    // If the word at `cursor` is already revealed on screen, allow matching the
    // very next word in the same ayah without marking anything skipped.
    if (
      statuses[cursor] === "revealed" &&
      cursor + 1 < words.length &&
      words[cursor + 1].ayahNumber === currentWord.ayahNumber &&
      isWordMatch(token, words[cursor + 1].matchVariants, { exactOnly: true })
    ) {
      if (
        statuses[cursor + 1] === "hidden" ||
        statuses[cursor + 1] === "skipped"
      ) {
        statuses[cursor + 1] = "revealed";
      }
      matchedWordsCount += 1;
      cursor += 2;
      lastConsumedTokenIdx = i;
      i += 1;
      continue;
    }

    // Unmatched or out-of-order token — keep cursor locked until expected word is recited
    i += 1;
  }

  return {
    nextCursor: cursor,
    updatedStatuses: statuses,
    matchedWordsCount,
    skippedAdded: 0,
    consumedTokensCount: lastConsumedTokenIdx + 1,
    hasTokens: tokens.length > 0,
  };
}

/**
 * Aligns live or final ASR transcript alternatives against the expected sequence
 * of Quranic words starting at `cursor` in strict sequential word-by-word order.
 */
export function alignSpokenTranscript({
  words,
  cursor,
  wordStatuses,
  transcriptAlternatives,
  tokenOffset = 0,
  isFinal,
}: AlignmentInput): AlignmentResult {
  if (cursor >= words.length || transcriptAlternatives.length === 0) {
    return {
      nextCursor: cursor,
      updatedStatuses: wordStatuses,
      matchedWordsCount: 0,
      skippedAdded: 0,
      hadMismatch: false,
      consumedTokensCount: 0,
    };
  }

  let bestRun: CandidateRun | null = null;
  let anyAlternativeHadTokens = false;

  for (const rawTranscript of transcriptAlternatives) {
    const normalized = normalizeArabic(rawTranscript);
    const allTokens = normalized ? normalized.split(" ").filter(Boolean) : [];
    const tokens = tokenOffset > 0 ? allTokens.slice(tokenOffset) : allTokens;

    if (tokens.length > 0) {
      anyAlternativeHadTokens = true;
    }

    const candidate = runSingleAlternative(
      tokens,
      words,
      cursor,
      wordStatuses
    );

    if (!bestRun) {
      bestRun = candidate;
      continue;
    }

    // Prefer more matched words; break ties by fewer skipped words, then further cursor.
    if (
      candidate.matchedWordsCount > bestRun.matchedWordsCount ||
      (candidate.matchedWordsCount === bestRun.matchedWordsCount &&
        candidate.skippedAdded < bestRun.skippedAdded) ||
      (candidate.matchedWordsCount === bestRun.matchedWordsCount &&
        candidate.skippedAdded === bestRun.skippedAdded &&
        candidate.nextCursor > bestRun.nextCursor)
    ) {
      bestRun = candidate;
    }
  }

  if (!bestRun) {
    return {
      nextCursor: cursor,
      updatedStatuses: wordStatuses,
      matchedWordsCount: 0,
      skippedAdded: 0,
      hadMismatch: false,
      consumedTokensCount: 0,
    };
  }

  return {
    nextCursor: bestRun.nextCursor,
    updatedStatuses: bestRun.updatedStatuses,
    matchedWordsCount: bestRun.matchedWordsCount,
    skippedAdded: bestRun.skippedAdded,
    hadMismatch: isFinal && anyAlternativeHadTokens && bestRun.matchedWordsCount === 0,
    consumedTokensCount: bestRun.consumedTokensCount,
  };
}
