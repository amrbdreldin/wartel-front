"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  Lightbulb,
  Mic,
  MicOff,
  RotateCcw,
  Search,
  Send,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { FALLBACK_SURAH_META } from "../data/fallbackSurahs";
import { useHybridRecognizer } from "../hooks/useHybridRecognizer";
import type {
  HideMode,
  SpeechTranscriptEvent,
  SurahData,
  SurahMeta,
  TasmeeAyah,
  TasmeeWord,
  WordStatus,
} from "../types";
import { alignSpokenTranscript } from "../utils/alignmentEngine";
import { isMuqattaatWord, normalizeArabic } from "../utils/arabicNormalizer";
import { TasmeeCanvas } from "./TasmeeCanvas";

function buildInitialStatuses(
  ayahs: TasmeeAyah[],
  hideMode: HideMode
): WordStatus[] {
  const statuses: WordStatus[] = [];
  for (const ayah of ayahs) {
    ayah.words.forEach((_word, idx) => {
      if (hideMode === "first-word" && idx === 0) {
        statuses.push("revealed");
      } else {
        statuses.push("hidden");
      }
    });
  }
  return statuses;
}

interface TasmeeSessionProps {
  visibleAyahs: TasmeeAyah[];
  hideMode: HideMode;
  showBasmalaHeader: boolean;
  surahNumber: number;
  onNextSurah: () => void;
}

function TasmeeSession({
  visibleAyahs,
  hideMode,
  showBasmalaHeader,
  surahNumber,
  onNextSurah,
}: TasmeeSessionProps) {
  const t = useTranslations("tasmeeAi");

  const flatWords = useMemo(
    () => visibleAyahs.flatMap((a) => a.words),
    [visibleAyahs]
  );

  const wordIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    flatWords.forEach((w, idx) => map.set(w.id, idx));
    return map;
  }, [flatWords]);

  const [wordStatuses, setWordStatuses] = useState<WordStatus[]>(() =>
    buildInitialStatuses(visibleAyahs, hideMode)
  );
  const [cursor, setCursor] = useState<number>(0);
  const [mismatchPulseKey, setMismatchPulseKey] = useState<number>(0);

  const [transcriptOpenOverride, setTranscriptOpenOverride] = useState<
    boolean | null
  >(null);
  const [finalTranscriptHistory, setFinalTranscriptHistory] = useState<string[]>(
    []
  );
  const [interimTranscript, setInterimTranscript] = useState<string>("");
  const [simulationInput, setSimulationInput] = useState<string>("");

  const wordsRef = useRef<TasmeeWord[]>(flatWords);
  const statusesRef = useRef<WordStatus[]>(wordStatuses);
  const cursorRef = useRef<number>(0);
  const consumedPerResultRef = useRef<
    Map<number, { count: number; prefix: string[] }>
  >(new Map());
  const hybridNotifyProgressRef = useRef<(() => void) | null>(null);
  const hybridNotifyMismatchRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    wordsRef.current = flatWords;
  }, [flatWords]);

  const applyAlignment = useCallback(
    (alternatives: string[], isFinal: boolean, resultIndex?: number) => {
      const words = wordsRef.current;
      if (words.length === 0) return;

      const currentCursor = cursorRef.current;
      if (currentCursor >= words.length) return;

      const primaryNormalized = normalizeArabic(alternatives[0] ?? "");
      const primaryTokens = primaryNormalized
        ? primaryNormalized.split(" ").filter(Boolean)
        : [];
      const prevConsumed =
        resultIndex !== undefined
          ? consumedPerResultRef.current.get(resultIndex)
          : undefined;
      const isPrefixIntact =
        prevConsumed !== undefined &&
        primaryTokens.length >= prevConsumed.count &&
        prevConsumed.prefix.every(
          (tok, idx) => primaryTokens[idx] === tok
        );
      const tokenOffset = isPrefixIntact ? prevConsumed.count : 0;

      const result = alignSpokenTranscript({
        words,
        cursor: currentCursor,
        wordStatuses: statusesRef.current,
        transcriptAlternatives: alternatives,
        tokenOffset,
        isFinal,
      });

      if (result.matchedWordsCount > 0 || result.skippedAdded > 0) {
        if (resultIndex !== undefined) {
          const nextCount = tokenOffset + result.consumedTokensCount;
          consumedPerResultRef.current.set(resultIndex, {
            count: nextCount,
            prefix: primaryTokens.slice(0, nextCount),
          });
          if (consumedPerResultRef.current.size > 40) {
            const oldestKey = consumedPerResultRef.current.keys().next().value;
            if (oldestKey !== undefined) {
              consumedPerResultRef.current.delete(oldestKey);
            }
          }
        }
        statusesRef.current = result.updatedStatuses;
        cursorRef.current = result.nextCursor;
        setWordStatuses(result.updatedStatuses);
        setCursor(result.nextCursor);
        hybridNotifyProgressRef.current?.();
      } else if (result.hadMismatch) {
        setMismatchPulseKey((k) => k + 1);
        hybridNotifyMismatchRef.current?.();
      }
    },
    []
  );

  const handleSpeechTranscript = useCallback(
    (event: SpeechTranscriptEvent) => {
      const primary = event.alternatives[0] ?? "";
      if (event.isFinal) {
        setInterimTranscript("");
        if (primary) {
          setFinalTranscriptHistory((prev) => [...prev.slice(-14), primary]);
        }
      } else {
        setInterimTranscript(primary);
      }

      applyAlignment(event.alternatives, event.isFinal, event.resultIndex);
    },
    [applyAlignment]
  );

  const isCurrentWordHard = useCallback(() => {
    const word = wordsRef.current[cursorRef.current];
    if (!word) return false;
    return isMuqattaatWord(word.matchVariants);
  }, []);

  const hybrid = useHybridRecognizer({
    lang: "ar-SA",
    onTranscript: handleSpeechTranscript,
    isCurrentWordHard,
  });

  useEffect(() => {
    hybridNotifyProgressRef.current = hybrid.notifyProgress;
    hybridNotifyMismatchRef.current = hybrid.notifyMismatch;
  }, [hybrid.notifyMismatch, hybrid.notifyProgress]);

  const warmupHybridModel = hybrid.warmupModel;
  useEffect(() => {
    void warmupHybridModel();
  }, [warmupHybridModel]);

  const {
    isSupported,
    status: speechStatus,
    errorCode,
    start: startMic,
    stop: stopMic,
    resetError,
  } = hybrid;

  const isListening = speechStatus === "listening";
  const isTranscriptOpen = transcriptOpenOverride ?? !isSupported;

  const totalWords = flatWords.length;
  const isCompleted =
    totalWords > 0 &&
    wordStatuses.length === totalWords &&
    wordStatuses.every((st) => st !== "hidden");

  useEffect(() => {
    if (isCompleted && isListening) {
      stopMic();
    }
  }, [isCompleted, isListening, stopMic]);

  const revealHintAt = useCallback((targetIndex: number) => {
    const statuses = [...statusesRef.current];
    if (targetIndex < 0 || targetIndex >= statuses.length) return;
    if (statuses[targetIndex] !== "hidden") return;

    statuses[targetIndex] = "hinted";
    statusesRef.current = statuses;
    setWordStatuses(statuses);

    let nextCursor = cursorRef.current;
    while (nextCursor < statuses.length && statuses[nextCursor] !== "hidden") {
      nextCursor += 1;
    }
    cursorRef.current = nextCursor;
    setCursor(nextCursor);
  }, []);

  const handleNextHint = useCallback(() => {
    const idx = statusesRef.current.findIndex(
      (st, i) => i >= cursorRef.current && st === "hidden"
    );
    const fallbackIdx =
      idx !== -1 ? idx : statusesRef.current.findIndex((st) => st === "hidden");
    if (fallbackIdx !== -1) {
      revealHintAt(fallbackIdx);
    }
  }, [revealHintAt]);

  const handleToggleMic = useCallback(() => {
    if (isListening) {
      stopMic();
    } else {
      resetError();
      void startMic();
    }
  }, [isListening, resetError, startMic, stopMic]);

  const handleReset = useCallback(() => {
    if (isListening) stopMic();
    const initial = buildInitialStatuses(visibleAyahs, hideMode);
    statusesRef.current = initial;
    cursorRef.current = 0;
    consumedPerResultRef.current.clear();
    setWordStatuses(initial);
    setCursor(0);
    setFinalTranscriptHistory([]);
    setInterimTranscript("");
    setMismatchPulseKey(0);
  }, [hideMode, isListening, stopMic, visibleAyahs]);

  const handleSimulateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = simulationInput.trim();
    if (!text) return;
    setFinalTranscriptHistory((prev) => [...prev.slice(-14), text]);
    applyAlignment([text], true);
    setSimulationInput("");
  };

  const stats = useMemo(() => {
    let revealed = 0;
    let hinted = 0;
    let skipped = 0;
    for (const st of wordStatuses) {
      if (st === "revealed") revealed += 1;
      else if (st === "hinted") hinted += 1;
      else if (st === "skipped") skipped += 1;
    }
    const covered = revealed + hinted + skipped;
    const progressPct =
      totalWords > 0 ? Math.round((covered / totalWords) * 100) : 0;
    const accuracyPct =
      covered > 0 ? Math.round((revealed / covered) * 100) : 100;
    return { revealed, hinted, skipped, covered, progressPct, accuracyPct };
  }, [wordStatuses, totalWords]);

  return (
    <>
      {!isSupported && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 flex items-start gap-3">
          <AlertCircle className="size-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-semibold text-foreground">
              {t("unsupportedTitle")}
            </p>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {t("unsupportedDesc")}
            </p>
          </div>
        </div>
      )}

      {errorCode && (
        <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 flex items-start gap-3">
          <AlertCircle className="size-5 text-destructive shrink-0 mt-0.5" />
          <p className="text-sm text-destructive font-medium">
            {t(`errors.${errorCode}`)}
          </p>
        </div>
      )}

      {isCompleted && (
        <div className="rounded-2xl sm:rounded-3xl border border-emerald-500/40 bg-emerald-500/10 p-4 sm:p-5 space-y-3 animate-in fade-in slide-in-from-top-2">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="size-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="min-w-0 space-y-1">
              <h2 className="text-base sm:text-lg font-bold text-foreground">
                {t("completedTitle")}
              </h2>
              <p className="text-sm text-muted-foreground">
                {t("completedDesc", {
                  revealed: stats.revealed,
                  total: totalWords,
                  accuracy: stats.accuracyPct,
                })}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleReset}
              className="min-h-11 rounded-xl flex-1 sm:flex-none"
            >
              <RotateCcw className="size-4 me-1.5" />
              {t("tryAgain")}
            </Button>
            {surahNumber < 114 && (
              <Button
                type="button"
                onClick={onNextSurah}
                className="min-h-11 rounded-xl flex-1 sm:flex-none"
              >
                {t("nextSurah")}
              </Button>
            )}
          </div>
        </div>
      )}

      <TasmeeCanvas
        ayahs={visibleAyahs}
        wordStatuses={wordStatuses}
        activeWordIndex={cursor}
        wordIndexMap={wordIndexMap}
        hideMode={hideMode}
        showBasmalaHeader={showBasmalaHeader}
        basmalaText={t("basmala")}
        mismatchPulseKey={mismatchPulseKey}
        isListening={isListening}
        onWordHintTap={revealHintAt}
        tapHintInstruction={t("tapHintInstruction")}
      />

      {/* Collapsible Live Transcript + Simulation Strip */}
      <div className="rounded-2xl border border-border/70 bg-card overflow-hidden">
        <button
          type="button"
          onClick={() => setTranscriptOpenOverride(!isTranscriptOpen)}
          className="w-full min-h-12 px-4 py-3 flex items-center justify-between text-sm font-medium text-foreground hover:bg-muted/40 transition-colors"
        >
          <span>{t("transcriptToggle")}</span>
          {isTranscriptOpen ? (
            <ChevronUp className="size-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="size-4 text-muted-foreground" />
          )}
        </button>

        {isTranscriptOpen && (
          <div className="px-4 pb-4 pt-1 space-y-3 border-t border-border/50">
            <div
              dir="rtl"
              className="rounded-xl bg-muted/40 p-3 text-sm leading-relaxed min-h-14 space-y-1.5"
            >
              {finalTranscriptHistory.length === 0 && !interimTranscript ? (
                <p className="text-xs text-muted-foreground">
                  {t("transcriptEmpty")}
                </p>
              ) : (
                <>
                  {finalTranscriptHistory.length > 0 && (
                    <p className="text-foreground">
                      {finalTranscriptHistory.join(" ")}
                    </p>
                  )}
                  {interimTranscript && (
                    <p className="text-primary/80 italic">
                      ({t("interimLabel")}) {interimTranscript}
                    </p>
                  )}
                </>
              )}
            </div>

            {process.env.NODE_ENV !== "production" && (
              <form onSubmit={handleSimulateSubmit} className="space-y-1.5">
                <label
                  htmlFor="tasmee-simulate"
                  className="text-xs font-medium text-muted-foreground block"
                >
                  {t("simulateTitle")}
                </label>
                <div className="flex gap-2">
                  <Input
                    id="tasmee-simulate"
                    dir="rtl"
                    value={simulationInput}
                    onChange={(e) => setSimulationInput(e.target.value)}
                    placeholder={t("simulatePlaceholder")}
                    className="min-h-11 rounded-xl flex-1"
                  />
                  <Button
                    type="submit"
                    variant="secondary"
                    className="min-h-11 px-4 rounded-xl shrink-0"
                  >
                    <Send className="size-4 me-1.5" />
                    {t("simulateSend")}
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>

      {/* Sticky Mobile-First Bottom Action Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border/80 bg-background/95 backdrop-blur-md px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:ps-[260px]">
        <div className="mx-auto max-w-3xl space-y-2">
          <div className="space-y-1">
            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-300"
                style={{ width: `${stats.progressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] sm:text-xs text-muted-foreground">
              <span>
                {t("revealed")}: {stats.covered}/{totalWords} ({stats.progressPct}%)
              </span>
              <div className="flex items-center gap-3">
                <span>
                  {t("hintsUsed")}: {stats.hinted}
                </span>
                <span>
                  {t("skippedWords")}: {stats.skipped}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={handleNextHint}
              disabled={isCompleted || totalWords === 0}
              className="min-h-12 flex-1 sm:flex-none sm:px-5 rounded-xl font-medium"
            >
              <Lightbulb className="size-4 me-1.5 text-amber-500" />
              {t("hint")}
            </Button>

            <Button
              type="button"
              onClick={handleToggleMic}
              disabled={!isSupported || totalWords === 0}
              className={cn(
                "min-h-12 flex-[2] rounded-xl font-semibold text-sm sm:text-base shadow-sm transition-all",
                isListening
                  ? "bg-destructive text-destructive-foreground hover:bg-destructive/90 animate-pulse"
                  : "bg-primary text-primary-foreground hover:bg-primary/90"
              )}
            >
              {isListening ? (
                <>
                  <MicOff className="size-5 me-2" />
                  {t("stopMic")}
                </>
              ) : (
                <>
                  <Mic className="size-5 me-2" />
                  {t("startMic")}
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={handleReset}
              disabled={totalWords === 0}
              className="min-h-12 flex-1 sm:flex-none sm:px-5 rounded-xl font-medium"
            >
              <RotateCcw className="size-4 me-1.5" />
              {t("reset")}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}

export function TasmeeAiView() {
  const t = useTranslations("tasmeeAi");

  const [selectedSurahNumber, setSelectedSurahNumber] = useState<number>(1);
  const [ayahRangeOverride, setAyahRangeOverride] = useState<{
    surahNumber: number;
    from: number;
    to: number;
  } | null>(null);
  const [hideMode, setHideMode] = useState<HideMode>("empty-verses");

  const [pickerOpen, setPickerOpen] = useState(false);
  const [surahSearch, setSurahSearch] = useState("");

  const { data: surahsListData } = useQuery<{ surahs: SurahMeta[] }>({
    queryKey: ["quran-surahs"],
    queryFn: async () => {
      const res = await fetch("/api/quran/surahs");
      if (!res.ok) throw new Error("Failed to load surahs");
      return res.json();
    },
    staleTime: 1000 * 60 * 60 * 24,
  });

  const surahs = surahsListData?.surahs ?? FALLBACK_SURAH_META;

  const {
    data: surahData,
    isLoading: isLoadingSurah,
    isError: loadError,
    refetch: refetchSurah,
  } = useQuery<SurahData>({
    queryKey: ["quran-surah", selectedSurahNumber],
    queryFn: async () => {
      const res = await fetch(`/api/quran/surah/${selectedSurahNumber}`);
      if (!res.ok) throw new Error("Failed to load surah");
      return res.json();
    },
    staleTime: 1000 * 60 * 60 * 24,
  });

  const currentSurahMeta =
    surahData?.meta ??
    surahs.find((s) => s.number === selectedSurahNumber) ??
    FALLBACK_SURAH_META[0];

  const maxAyahs = currentSurahMeta.numberOfAyahs;
  const fromAyah =
    ayahRangeOverride?.surahNumber === selectedSurahNumber
      ? Math.min(ayahRangeOverride.from, maxAyahs)
      : 1;
  const toAyah =
    ayahRangeOverride?.surahNumber === selectedSurahNumber
      ? Math.min(ayahRangeOverride.to, maxAyahs)
      : maxAyahs;

  const visibleAyahs = useMemo(() => {
    if (!surahData) return [];
    const start = Math.max(1, Math.min(fromAyah, toAyah));
    const end = Math.min(surahData.meta.numberOfAyahs, Math.max(fromAyah, toAyah));
    return surahData.ayahs.filter(
      (a) => a.numberInSurah >= start && a.numberInSurah <= end
    );
  }, [surahData, fromAyah, toAyah]);

  const ayahNumbers = useMemo(
    () => Array.from({ length: maxAyahs }, (_, idx) => idx + 1),
    [maxAyahs]
  );

  const filteredSurahs = useMemo(() => {
    const q = normalizeArabic(surahSearch).toLowerCase();
    const rawQ = surahSearch.trim().toLowerCase();
    if (!rawQ) return surahs;

    return surahs.filter(
      (s) =>
        String(s.number).includes(rawQ) ||
        s.englishName.toLowerCase().includes(rawQ) ||
        normalizeArabic(s.name).includes(q)
    );
  }, [surahs, surahSearch]);

  const sessionKey = `${selectedSurahNumber}-${fromAyah}-${toAyah}-${hideMode}-${surahData ? "ready" : "empty"}`;

  return (
    <div className="mx-auto w-full max-w-3xl pb-36 sm:pb-40 space-y-4">
      {/* Header & Controls */}
      <div className="rounded-2xl sm:rounded-3xl border border-border/70 bg-card p-4 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <Badge
              variant="secondary"
              className="gap-1.5 text-xs font-medium bg-primary/10 text-primary border-primary/20"
            >
              <Sparkles className="size-3.5" />
              {t("badgeHybrid")}
            </Badge>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground">
              {t("title")}
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t("subtitle")}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-6 space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("surahLabel")}
            </label>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPickerOpen(true)}
              className="w-full min-h-11 justify-between px-3.5 rounded-xl font-medium"
            >
              <span className="flex items-center gap-2 min-w-0 truncate">
                <BookOpen className="size-4 text-primary shrink-0" />
                <span className="truncate">
                  {currentSurahMeta.number}. {currentSurahMeta.name}
                </span>
              </span>
              <ChevronDown className="size-4 text-muted-foreground shrink-0" />
            </Button>
          </div>

          <div className="sm:col-span-6 grid grid-cols-2 gap-2.5">
            <div className="space-y-1.5">
              <label
                htmlFor="tasmee-from-ayah"
                className="text-xs font-medium text-muted-foreground block"
              >
                {t("fromAyah")}
              </label>
              <select
                id="tasmee-from-ayah"
                value={fromAyah}
                onChange={(e) => {
                  const nextFrom = Number(e.target.value);
                  setAyahRangeOverride({
                    surahNumber: selectedSurahNumber,
                    from: nextFrom,
                    to: Math.max(nextFrom, toAyah),
                  });
                }}
                className="w-full min-h-11 rounded-xl border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
              >
                {ayahNumbers.map((num) => (
                  <option key={num} value={num}>
                    {num}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="tasmee-to-ayah"
                className="text-xs font-medium text-muted-foreground block"
              >
                {t("toAyah")}
              </label>
              <select
                id="tasmee-to-ayah"
                value={toAyah}
                onChange={(e) => {
                  const nextTo = Number(e.target.value);
                  setAyahRangeOverride({
                    surahNumber: selectedSurahNumber,
                    from: Math.min(fromAyah, nextTo),
                    to: nextTo,
                  });
                }}
                className="w-full min-h-11 rounded-xl border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
              >
                {ayahNumbers.map((num) => (
                  <option key={num} value={num}>
                    {num}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
            <Eye className="size-3.5" />
            {t("hideModeLabel")}
          </span>
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-muted/60">
            {(
              [
                { id: "empty-verses", label: t("modes.emptyVerses") },
                { id: "masked-words", label: t("modes.maskedWords") },
                { id: "first-word", label: t("modes.firstWord") },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setHideMode(mode.id)}
                className={cn(
                  "min-h-10 px-2 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all text-center",
                  hideMode === mode.id
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {surahData?.isFallback && (
        <div className="rounded-xl border border-border/60 bg-muted/40 px-3.5 py-2 text-xs text-muted-foreground">
          {t("fallbackNotice")}
        </div>
      )}

      {isLoadingSurah ? (
        <div className="rounded-2xl sm:rounded-3xl border border-border/70 bg-card p-4 sm:p-6 space-y-3">
          <p className="text-sm text-muted-foreground text-center">
            {t("loadingSurah")}
          </p>
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-2xl" />
          ))}
        </div>
      ) : loadError || !surahData ? (
        <div className="rounded-2xl border border-destructive/40 bg-card p-6 text-center space-y-3">
          <p className="text-sm text-destructive">{t("loadError")}</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => refetchSurah()}
            className="min-h-11 rounded-xl"
          >
            {t("reset")}
          </Button>
        </div>
      ) : (
        <TasmeeSession
          key={sessionKey}
          visibleAyahs={visibleAyahs}
          hideMode={hideMode}
          showBasmalaHeader={surahData.showBasmalaHeader && fromAyah === 1}
          surahNumber={selectedSurahNumber}
          onNextSurah={() => {
            setAyahRangeOverride(null);
            setSelectedSurahNumber((n) => Math.min(114, n + 1));
          }}
        />
      )}

      {/* Searchable Surah Picker Dialog/Sheet */}
      <ResponsiveDialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <ResponsiveDialogContent className="max-h-[85vh] flex flex-col">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{t("selectSurah")}</ResponsiveDialogTitle>
          </ResponsiveDialogHeader>

          <div className="relative my-2">
            <Search className="size-4 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2" />
            <Input
              value={surahSearch}
              onChange={(e) => setSurahSearch(e.target.value)}
              placeholder={t("searchSurah")}
              className="min-h-11 ps-9 rounded-xl"
            />
          </div>

          <div className="overflow-y-auto flex-1 space-y-1.5 pe-1">
            {filteredSurahs.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                {t("noSurahResults")}
              </p>
            ) : (
              filteredSurahs.map((s) => {
                const isSelected = s.number === selectedSurahNumber;
                return (
                  <button
                    key={s.number}
                    type="button"
                    onClick={() => {
                      setAyahRangeOverride(null);
                      setSelectedSurahNumber(s.number);
                      setPickerOpen(false);
                      setSurahSearch("");
                    }}
                    className={cn(
                      "w-full min-h-12 px-3.5 py-2.5 rounded-xl border text-start flex items-center justify-between gap-3 transition-colors",
                      isSelected
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border/50 hover:bg-muted/50"
                    )}
                  >
                    <div className="min-w-0 flex items-center gap-3">
                      <span className="size-8 rounded-lg bg-muted flex items-center justify-center text-xs font-bold shrink-0">
                        {s.number}
                      </span>
                      <div className="min-w-0">
                        <p className="font-arabic font-bold text-base truncate">
                          {s.name}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {s.englishName}
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className="shrink-0 text-xs">
                      {t("ayahCount", { count: s.numberOfAyahs })}
                    </Badge>
                  </button>
                );
              })
            )}
          </div>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
