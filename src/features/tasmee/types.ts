export interface SurahMeta {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation?: string;
  numberOfAyahs: number;
  revelationType: string;
}

export interface TasmeeWord {
  id: string;
  ayahNumber: number;
  wordIndexInAyah: number;
  globalIndex: number;
  uthmaniText: string;
  matchVariants: string[];
}

export interface TasmeeAyah {
  numberInSurah: number;
  words: TasmeeWord[];
}

export interface SurahData {
  meta: SurahMeta;
  showBasmalaHeader: boolean;
  ayahs: TasmeeAyah[];
  isFallback?: boolean;
}

export type WordStatus = "hidden" | "revealed" | "hinted" | "skipped";

export type HideMode = "empty-verses" | "masked-words" | "first-word";

export type SpeechRecognizerStatus =
  | "idle"
  | "listening"
  | "unsupported"
  | "error";

export type SpeechErrorCode =
  | "not-allowed"
  | "audio-capture"
  | "network"
  | "no-speech"
  | "aborted"
  | "unknown";

export type AsrEngine = "hybrid" | "web-speech" | "tarteel";

export type TarteelModelStatus = "idle" | "loading" | "ready" | "error";

export interface SpeechTranscriptEvent {
  resultIndex: number;
  alternatives: string[];
  isFinal: boolean;
}
