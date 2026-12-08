/**
 * Arabic text normalization & fuzzy matching utilities tailored for
 * comparing Web Speech API transcripts against Uthmani & simple Quranic script.
 */

const BOM_REGEX = /\uFEFF/g;
// Harakat, Quranic annotation signs, and tatweel — intentionally excludes \u0670 (dagger alif)
const DIACRITICS_EXCEPT_DAGGER_REGEX =
  /[\u0610-\u061A\u064B-\u065F\u06D6-\u06ED\u0640]/g;
const DAGGER_ALIF_REGEX = /\u0670/g;
const WAW_DAGGER_REGEX = /و\u0670/g;
const NON_ARABIC_LETTERS_REGEX = /[^\u0621-\u064A\s]/g;
const STANDALONE_WAQF_REGEX = /^[ۖۗۘۙۚۛۜ۞۩]+$/;

const MUQATTAAT_SPOKEN_VARIANTS: Record<string, string[]> = {
  يس: ["ياسين"],
  طه: ["طاها"],
  حم: ["حاميم"],
  طس: ["طاسين"],
  ق: ["قاف"],
  ص: ["صاد"],
  ن: ["نون"],
};

function normalizeBaseLetters(text: string): string {
  return text
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(NON_ARABIC_LETTERS_REGEX, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Normalizes Arabic text for comparison: removes diacritics, normalizes Alef,
 * Teh Marbuta, Alef Maksura, and Hamza carriers, and resolves Uthmani dagger alif.
 */
export function normalizeArabic(
  text: string,
  options: { expandDaggerAlif?: boolean } = {}
): string {
  if (!text) return "";

  let cleaned = text
    .replace(BOM_REGEX, "")
    .replace(DIACRITICS_EXCEPT_DAGGER_REGEX, "");

  // In Uthmani script, words like ٱلصَّلَوٰةَ / ٱلزَّكَوٰةَ use و + dagger alif for "ا".
  cleaned = cleaned.replace(WAW_DAGGER_REGEX, "ا");

  if (options.expandDaggerAlif) {
    cleaned = cleaned.replace(DAGGER_ALIF_REGEX, "ا");
  } else {
    cleaned = cleaned.replace(DAGGER_ALIF_REGEX, "");
  }

  return normalizeBaseLetters(cleaned);
}

/**
 * Splits an Uthmani ayah into display tokens while keeping standalone
 * pause/waqf/sajdah symbols attached to the preceding word.
 */
export function splitAyahIntoDisplayWords(uthmaniText: string): string[] {
  const rawTokens = uthmaniText
    .replace(BOM_REGEX, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const words: string[] = [];
  for (const token of rawTokens) {
    if (STANDALONE_WAQF_REGEX.test(token) && words.length > 0) {
      words[words.length - 1] = `${words[words.length - 1]} ${token}`;
    } else if (!STANDALONE_WAQF_REGEX.test(token)) {
      words.push(token);
    }
  }
  return words;
}

/**
 * Produces deduplicated normalized matching variants for a single Quranic word.
 */
export function buildWordMatchVariants(
  uthmaniWord: string,
  simpleCleanWord?: string
): string[] {
  const variants = new Set<string>();

  const stripped = normalizeArabic(uthmaniWord, { expandDaggerAlif: false });
  const expanded = normalizeArabic(uthmaniWord, { expandDaggerAlif: true });

  if (stripped) variants.add(stripped);
  if (expanded) variants.add(expanded);

  if (simpleCleanWord) {
    const simpleNorm = normalizeArabic(simpleCleanWord, {
      expandDaggerAlif: false,
    });
    if (simpleNorm) variants.add(simpleNorm);
  }

  // Handle common spoken prefix/hamza variations (e.g. "ها" vs "ه", trailing "ء")
  // and spoken letter-name forms of Muqatta'at (e.g. "يس" -> "ياسين")
  for (const v of Array.from(variants)) {
    if (v.includes("ء")) {
      const noHamza = v.replace(/ء/g, "");
      if (noHamza.length >= 2) variants.add(noHamza);
    }
    const spokenForms = MUQATTAAT_SPOKEN_VARIANTS[v];
    if (spokenForms) {
      for (const spoken of spokenForms) {
        variants.add(spoken);
      }
    }
  }

  return Array.from(variants);
}

/**
 * Computes Levenshtein edit distance between two short strings.
 */
export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
    }
    for (let j = 0; j <= b.length; j += 1) {
      prev[j] = curr[j];
    }
  }

  return prev[b.length];
}

/**
 * Checks if a normalized spoken token matches any expected normalized variant of a word.
 * Uses strict equality for short words (<=3 chars) to prevent false positives on particles,
 * and bounded Levenshtein tolerance for longer words.
 */
export function isWordMatch(
  spokenNormalized: string,
  expectedVariants: string[],
  options: { exactOnly?: boolean } = {}
): boolean {
  if (!spokenNormalized || expectedVariants.length === 0) return false;

  for (const expected of expectedVariants) {
    if (!expected) continue;
    if (spokenNormalized === expected) return true;
    if (options.exactOnly) continue;

    const maxLen = Math.max(spokenNormalized.length, expected.length);
    const minLen = Math.min(spokenNormalized.length, expected.length);

    if (minLen <= 3 || maxLen <= 3) {
      continue;
    }

    const distance = levenshteinDistance(spokenNormalized, expected);
    if (maxLen >= 6 && distance <= 1) {
      return true;
    }
  }

  return false;
}

const MUQATTAAT_SET = new Set([
  "الم",
  "المص",
  "الر",
  "المر",
  "كهيعص",
  "طه",
  "طسم",
  "طس",
  "يس",
  "ص",
  "حم",
  "عسق",
  "ق",
  "ن",
]);

/**
 * Checks whether a word's normalized variants correspond to Quranic Muqatta'at
 * (disconnected opening letters such as الم, حم, يس) which standard ASR often struggles with.
 */
export function isMuqattaatWord(matchVariants: string[]): boolean {
  return matchVariants.some((v) => MUQATTAAT_SET.has(v));
}

/**
 * Converts Western digits (1, 2, 3) into Arabic-Indic digits (١, ٢, ٣).
 */
export function toArabicIndicNumber(num: number): string {
  const digits = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  return String(num)
    .split("")
    .map((ch) => digits[Number(ch)] ?? ch)
    .join("");
}
