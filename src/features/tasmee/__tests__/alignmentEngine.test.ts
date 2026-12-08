import { describe, expect, it } from "vitest";
import { getFallbackSurahData } from "../data/fallbackSurahs";
import type { TasmeeWord, WordStatus } from "../types";
import { alignSpokenTranscript } from "../utils/alignmentEngine";
import {
  buildWordMatchVariants,
  isMuqattaatWord,
  isWordMatch,
  normalizeArabic,
  splitAyahIntoDisplayWords,
} from "../utils/arabicNormalizer";

describe("arabicNormalizer", () => {
  it("normalizes harakat, hamzas, and Uthmani dagger alif forms", () => {
    expect(normalizeArabic("بِسْمِ ٱللَّهِ")).toBe("بسم الله");
    expect(normalizeArabic("ٱلصَّلَوٰةَ")).toBe("الصلاه");
    expect(
      normalizeArabic("ٱلرَّحْمَـٰنِ", { expandDaggerAlif: true })
    ).toBe("الرحمان");
    expect(
      normalizeArabic("ٱلرَّحْمَـٰنِ", { expandDaggerAlif: false })
    ).toBe("الرحمن");
  });

  it("attaches standalone waqf marks to the preceding word", () => {
    const words = splitAyahIntoDisplayWords("ذَٰلِكَ ٱلْكِتَـٰبُ لَا رَيْبَ ۛ فِيهِ ۛ");
    expect(words).toEqual(["ذَٰلِكَ", "ٱلْكِتَـٰبُ", "لَا", "رَيْبَ ۛ", "فِيهِ ۛ"]);
  });

  it("builds both dagger-alif and expanded variants", () => {
    const variants = buildWordMatchVariants("ٱلرَّحْمَـٰنِ");
    expect(variants).toContain("الرحمن");
    expect(variants).toContain("الرحمان");
  });

  it("identifies Quranic Muqatta'at opening words accurately", () => {
    expect(isMuqattaatWord(buildWordMatchVariants("الٓمٓ", "الم"))).toBe(true);
    expect(isMuqattaatWord(buildWordMatchVariants("كٓهيعٓصٓ", "كهيعص"))).toBe(true);
    expect(isMuqattaatWord(buildWordMatchVariants("ٱلرَّحْمَـٰنِ", "الرحمن"))).toBe(false);
  });

  it("includes spoken letter-name variants for Muqatta'at and aligns them", () => {
    const ysVariants = buildWordMatchVariants("يسٓ", "يس");
    expect(ysVariants).toContain("ياسين");
    expect(isWordMatch("ياسين", ysVariants)).toBe(true);

    const hmVariants = buildWordMatchVariants("حمٓ", "حم");
    expect(hmVariants).toContain("حاميم");

    const hmWord: TasmeeWord[] = [
      {
        id: "40:1:0",
        ayahNumber: 1,
        wordIndexInAyah: 0,
        globalIndex: 0,
        uthmaniText: "حمٓ",
        matchVariants: hmVariants,
      },
    ];
    const alignedHm = alignSpokenTranscript({
      words: hmWord,
      cursor: 0,
      wordStatuses: ["hidden"],
      transcriptAlternatives: ["حا ميم"],
      isFinal: true,
    });
    expect(alignedHm.nextCursor).toBe(1);
    expect(alignedHm.updatedStatuses).toEqual(["revealed"]);
  });
});

describe("alignSpokenTranscript", () => {
  const fatihah = getFallbackSurahData(1)!;
  const fatihahWords = fatihah.ayahs.flatMap((a) => a.words);

  it("reveals Al-Fatihah words sequentially on exact recitation", () => {
    const initialStatuses: WordStatus[] = fatihahWords.map(() => "hidden");

    const step1 = alignSpokenTranscript({
      words: fatihahWords,
      cursor: 0,
      wordStatuses: initialStatuses,
      transcriptAlternatives: ["بسم الله الرحمن الرحيم"],
      isFinal: true,
    });

    expect(step1.nextCursor).toBe(4);
    expect(step1.matchedWordsCount).toBe(4);
    expect(step1.skippedAdded).toBe(0);
    expect(step1.hadMismatch).toBe(false);
    expect(step1.updatedStatuses.slice(0, 4)).toEqual([
      "revealed",
      "revealed",
      "revealed",
      "revealed",
    ]);

    const step2 = alignSpokenTranscript({
      words: fatihahWords,
      cursor: step1.nextCursor,
      wordStatuses: step1.updatedStatuses,
      transcriptAlternatives: ["الحمد لله رب العالمين"],
      isFinal: true,
    });

    expect(step2.nextCursor).toBe(8);
    expect(step2.matchedWordsCount).toBe(4);
    expect(step2.updatedStatuses.slice(4, 8)).toEqual([
      "revealed",
      "revealed",
      "revealed",
      "revealed",
    ]);
  });

  it("matches fuzzy orthographic variants like الرحمان and مالك", () => {
    const initialStatuses: WordStatus[] = fatihahWords.map(() => "hidden");
    const result = alignSpokenTranscript({
      words: fatihahWords,
      cursor: 8, // Ayah 3: الرحمن الرحيم
      wordStatuses: initialStatuses,
      transcriptAlternatives: ["الرحمان الرحيم مالك يوم الدين"],
      isFinal: true,
    });

    expect(result.matchedWordsCount).toBe(5);
    expect(result.nextCursor).toBe(13);
    expect(result.skippedAdded).toBe(0);
  });

  it("joins two spoken tokens to match a single Uthmani word (يا + ايها)", () => {
    const customWords: TasmeeWord[] = [
      {
        id: "109:1:0",
        ayahNumber: 1,
        wordIndexInAyah: 0,
        globalIndex: 0,
        uthmaniText: "قُلْ",
        matchVariants: buildWordMatchVariants("قُلْ", "قل"),
      },
      {
        id: "109:1:1",
        ayahNumber: 1,
        wordIndexInAyah: 1,
        globalIndex: 1,
        uthmaniText: "يَـٰٓأَيُّهَا",
        matchVariants: buildWordMatchVariants("يَـٰٓأَيُّهَا", "ياأيها"),
      },
      {
        id: "109:1:2",
        ayahNumber: 1,
        wordIndexInAyah: 2,
        globalIndex: 2,
        uthmaniText: "ٱلْكَـٰفِرُونَ",
        matchVariants: buildWordMatchVariants("ٱلْكَـٰفِرُونَ", "الكافرون"),
      },
    ];

    const result = alignSpokenTranscript({
      words: customWords,
      cursor: 0,
      wordStatuses: ["hidden", "hidden", "hidden"],
      transcriptAlternatives: ["قل يا ايها الكافرون"],
      isFinal: true,
    });

    expect(result.nextCursor).toBe(3);
    expect(result.matchedWordsCount).toBe(3);
    expect(result.updatedStatuses).toEqual(["revealed", "revealed", "revealed"]);
  });

  it("passes through pre-revealed first-word cleanly without skipping hidden words", () => {
    const statuses: WordStatus[] = fatihahWords.map(() => "hidden");
    // Simulate first-word mode where ayah 2's first word ("الحمد") is already revealed
    statuses[4] = "revealed";

    // Starting directly at "لله" works cleanly
    const valid = alignSpokenTranscript({
      words: fatihahWords,
      cursor: 4,
      wordStatuses: statuses,
      transcriptAlternatives: ["لله رب العالمين"],
      isFinal: true,
    });
    expect(valid.updatedStatuses[4]).toBe("revealed");
    expect(valid.updatedStatuses[5]).toBe("revealed");
    expect(valid.updatedStatuses[6]).toBe("revealed");
    expect(valid.updatedStatuses[7]).toBe("revealed");
    expect(valid.skippedAdded).toBe(0);
    expect(valid.nextCursor).toBe(8);

    // Skipping hidden word "لله" by saying "رب العالمين" is NOT allowed
    const skippedAttempt = alignSpokenTranscript({
      words: fatihahWords,
      cursor: 4,
      wordStatuses: statuses,
      transcriptAlternatives: ["رب العالمين"],
      isFinal: true,
    });
    expect(skippedAttempt.updatedStatuses[5]).toBe("hidden");
    expect(skippedAttempt.nextCursor).toBe(4);
    expect(skippedAttempt.hadMismatch).toBe(true);
    expect(skippedAttempt.skippedAdded).toBe(0);
  });

  it("rejects out-of-order words strictly (الرحيم الرحمن and الرحمن الرحيم الله باسم)", () => {
    const statuses: WordStatus[] = fatihahWords.map(() => "hidden");

    // Ayah 3: "الرحمن الرحيم" — saying "الرحيم الرحمن" must NOT reveal "الرحيم" first
    const ayah3Start = fatihahWords.findIndex((w) => w.ayahNumber === 3);
    const reversedAyah3 = alignSpokenTranscript({
      words: fatihahWords,
      cursor: ayah3Start,
      wordStatuses: statuses,
      transcriptAlternatives: ["الرحيم الرحمن"],
      isFinal: true,
    });
    expect(reversedAyah3.nextCursor).toBe(ayah3Start + 1);
    expect(reversedAyah3.updatedStatuses[ayah3Start]).toBe("revealed");
    expect(reversedAyah3.updatedStatuses[ayah3Start + 1]).toBe("hidden");

    // Ayah 1: "بسم الله الرحمن الرحيم" — saying "الرحمن الرحيم الله باسم" reveals 0 words
    const reversedBasmala = alignSpokenTranscript({
      words: fatihahWords,
      cursor: 0,
      wordStatuses: statuses,
      transcriptAlternatives: ["الرحمن الرحيم الله باسم"],
      isFinal: true,
    });
    expect(reversedBasmala.nextCursor).toBe(0);
    expect(reversedBasmala.matchedWordsCount).toBe(0);
    expect(reversedBasmala.hadMismatch).toBe(true);

    // Saying "الرحمن الرحيم الله بسم" reveals ONLY "بسم" (index 0), leaving the rest hidden
    const trailingBasmala = alignSpokenTranscript({
      words: fatihahWords,
      cursor: 0,
      wordStatuses: statuses,
      transcriptAlternatives: ["الرحمن الرحيم الله بسم"],
      isFinal: true,
    });
    expect(trailingBasmala.nextCursor).toBe(1);
    expect(trailingBasmala.updatedStatuses[0]).toBe("revealed");
    expect(trailingBasmala.updatedStatuses[1]).toBe("hidden");
    expect(trailingBasmala.updatedStatuses[2]).toBe("hidden");
    expect(trailingBasmala.updatedStatuses[3]).toBe("hidden");
  });

  it("flags hadMismatch only when isFinal is true and zero words matched", () => {
    const statuses: WordStatus[] = fatihahWords.map(() => "hidden");

    const interim = alignSpokenTranscript({
      words: fatihahWords,
      cursor: 0,
      wordStatuses: statuses,
      transcriptAlternatives: ["كلام مختلف"],
      isFinal: false,
    });
    expect(interim.hadMismatch).toBe(false);

    const final = alignSpokenTranscript({
      words: fatihahWords,
      cursor: 0,
      wordStatuses: statuses,
      transcriptAlternatives: ["كلام مختلف"],
      isFinal: true,
    });
    expect(final.hadMismatch).toBe(true);
    expect(final.nextCursor).toBe(0);
  });

  it("does not fuzzy-match 3-letter لله to 4-letter الله", () => {
    expect(isWordMatch("الله", ["لله"])).toBe(false);
    expect(isWordMatch("لله", ["الله"])).toBe(false);
  });

  it("never jumps across ayahs on similar words (e.g. Ayah 6 الصراط vs Ayah 7 صراط)", () => {
    const statuses: WordStatus[] = fatihahWords.map(() => "hidden");
    // Cursor at Ayah 6 start (index 17: اهدنا الصراط المستقيم)
    const ayah6Start = fatihahWords.findIndex((w) => w.ayahNumber === 6);
    const result = alignSpokenTranscript({
      words: fatihahWords,
      cursor: ayah6Start,
      wordStatuses: statuses,
      transcriptAlternatives: ["اهدنا الصراط الصراط"],
      isFinal: true,
    });

    // Should match "اهدنا" and "الصراط" in Ayah 6 and stop at "المستقيم" (NOT jump to Ayah 7)
    expect(result.nextCursor).toBe(ayah6Start + 2);
    expect(fatihahWords[result.nextCursor].ayahNumber).toBe(6);
    expect(result.skippedAdded).toBe(0);
  });

  it("never jumps to Ayah 2 or 3 during Ayah 1 interim frames", () => {
    const statuses: WordStatus[] = fatihahWords.map(() => "hidden");

    const interim = alignSpokenTranscript({
      words: fatihahWords,
      cursor: 0,
      wordStatuses: statuses,
      transcriptAlternatives: ["بسم الله لله الرحمن الرحيم"],
      isFinal: false,
    });

    // Cursor stays inside Ayah 1, never marks hidden words as skipped on interim
    expect(interim.skippedAdded).toBe(0);
    expect(fatihahWords[interim.nextCursor - 1].ayahNumber).toBe(1);
    expect(interim.updatedStatuses[4]).toBe("hidden");
    expect(interim.updatedStatuses[8]).toBe("hidden");
  });

  it("never skips a hidden word on swapped words (e.g. يوم الدين مالك at Ayah 4)", () => {
    const ayah4Start = fatihahWords.findIndex((w) => w.ayahNumber === 4);

    // Saying "يوم الدين" while expected word is "مالك" must match 0 words
    const missingFirst = alignSpokenTranscript({
      words: fatihahWords,
      cursor: ayah4Start,
      wordStatuses: fatihahWords.map(() => "hidden"),
      transcriptAlternatives: ["يوم الدين"],
      isFinal: true,
    });
    expect(missingFirst.nextCursor).toBe(ayah4Start);
    expect(missingFirst.skippedAdded).toBe(0);
    expect(missingFirst.hadMismatch).toBe(true);
    expect(missingFirst.updatedStatuses[ayah4Start]).toBe("hidden");
    expect(missingFirst.updatedStatuses[ayah4Start + 1]).toBe("hidden");
    expect(missingFirst.updatedStatuses[ayah4Start + 2]).toBe("hidden");

    // Saying "يوم الدين مالك" must NOT skip "مالك" or reveal "يوم الدين"
    const swappedAyah4 = alignSpokenTranscript({
      words: fatihahWords,
      cursor: ayah4Start,
      wordStatuses: fatihahWords.map(() => "hidden"),
      transcriptAlternatives: ["يوم الدين مالك"],
      isFinal: true,
    });
    expect(swappedAyah4.nextCursor).toBe(ayah4Start + 1);
    expect(swappedAyah4.skippedAdded).toBe(0);
    expect(swappedAyah4.updatedStatuses[ayah4Start]).toBe("revealed");
    expect(swappedAyah4.updatedStatuses[ayah4Start + 1]).toBe("hidden");
    expect(swappedAyah4.updatedStatuses[ayah4Start + 2]).toBe("hidden");
  });
});
