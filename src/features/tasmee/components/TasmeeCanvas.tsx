"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import type { HideMode, TasmeeAyah, WordStatus } from "../types";
import { toArabicIndicNumber } from "../utils/arabicNormalizer";

interface TasmeeCanvasProps {
  ayahs: TasmeeAyah[];
  wordStatuses: WordStatus[];
  /** Global index inside the currently selected slice of words */
  activeWordIndex: number;
  /** Offset added to ayah.words[i].globalIndex if a sub-range is selected */
  wordIndexMap: Map<string, number>;
  hideMode: HideMode;
  showBasmalaHeader: boolean;
  basmalaText: string;
  mismatchPulseKey: number;
  isListening: boolean;
  onWordHintTap: (sliceWordIndex: number) => void;
  tapHintInstruction: string;
}

export function TasmeeCanvas({
  ayahs,
  wordStatuses,
  activeWordIndex,
  wordIndexMap,
  hideMode,
  showBasmalaHeader,
  basmalaText,
  mismatchPulseKey,
  isListening,
  onWordHintTap,
  tapHintInstruction,
}: TasmeeCanvasProps) {
  const activeElementRef = useRef<HTMLButtonElement | HTMLSpanElement | null>(null);

  useEffect(() => {
    if (activeElementRef.current) {
      activeElementRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [activeWordIndex]);

  return (
    <div
      dir="rtl"
      lang="ar"
      className="relative rounded-2xl sm:rounded-3xl border border-border/70 bg-card/95 shadow-sm overflow-hidden"
    >
      {/* Subtle Mushaf top accent */}
      <div className="h-1.5 w-full bg-gradient-to-r from-primary/30 via-primary to-secondary/60" />

      <div className="p-4 sm:p-6 space-y-4">
        {showBasmalaHeader && (
          <div className="text-center pb-3 border-b border-border/50">
            <p className="font-arabic text-xl sm:text-2xl font-bold text-primary/90 tracking-wide">
              {basmalaText}
            </p>
          </div>
        )}

        <p className="text-xs text-muted-foreground text-center">
          {tapHintInstruction}
        </p>

        {/* Ayahs list */}
        <div className="space-y-3">
          {ayahs.map((ayah) => {
            const ayahSliceIndices = ayah.words.map(
              (w) => wordIndexMap.get(w.id) ?? -1
            );
            const isAyahActive = ayahSliceIndices.includes(activeWordIndex);
            const hasAnyVisibleWord = ayahSliceIndices.some((idx) => {
              const st = wordStatuses[idx];
              return st && st !== "hidden";
            });
            const firstHiddenInAyah = ayahSliceIndices.find(
              (idx) => idx >= 0 && wordStatuses[idx] === "hidden"
            );

            return (
              <div
                key={ayah.numberInSurah}
                className={cn(
                  "rounded-2xl border px-3.5 py-3 sm:px-5 sm:py-4 transition-all duration-300",
                  isAyahActive
                    ? "border-primary/40 bg-primary/[0.03] shadow-xs"
                    : "border-border/50 bg-background/50"
                )}
              >
                <div className="flex items-start gap-3">
                  {/* Ornamental Ayah Number */}
                  <button
                    type="button"
                    onClick={() => {
                      if (firstHiddenInAyah !== undefined) {
                        onWordHintTap(firstHiddenInAyah);
                      }
                    }}
                    disabled={firstHiddenInAyah === undefined}
                    aria-label={`آية ${ayah.numberInSurah}`}
                    className={cn(
                      "mt-1 shrink-0 size-9 sm:size-10 rounded-full border-2 flex items-center justify-center text-sm sm:text-base font-bold transition-colors select-none",
                      isAyahActive
                        ? "border-primary bg-primary/10 text-primary"
                        : hasAnyVisibleWord
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : "border-border bg-muted/40 text-muted-foreground"
                    )}
                  >
                    {toArabicIndicNumber(ayah.numberInSurah)}
                  </button>

                  {/* Ayah Words Flow */}
                  <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-2 gap-y-2.5 font-arabic text-2xl sm:text-[1.75rem] leading-[2.1]">
                    {hideMode === "empty-verses" && !hasAnyVisibleWord ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (firstHiddenInAyah !== undefined) {
                            onWordHintTap(firstHiddenInAyah);
                          }
                        }}
                        ref={(el) => {
                          if (isAyahActive) activeElementRef.current = el;
                        }}
                        key={isAyahActive ? `pulse-${mismatchPulseKey}` : undefined}
                        className={cn(
                          "min-h-11 w-full rounded-xl border border-dashed flex items-center justify-start px-3 transition-all text-sm font-sans",
                          isAyahActive
                            ? cn(
                                "border-primary/50 bg-primary/5 text-primary/80",
                                isListening && "animate-pulse",
                                mismatchPulseKey > 0 && "border-destructive/60 bg-destructive/5"
                              )
                            : "border-border/60 bg-muted/20 text-transparent hover:border-primary/30"
                        )}
                      >
                        {isAyahActive ? (
                          <span className="inline-flex items-center gap-2">
                            <span
                              className={cn(
                                "size-2 rounded-full bg-primary",
                                isListening && "animate-ping"
                              )}
                            />
                            <span className="text-xs sm:text-sm font-medium">
                              {isListening ? "..." : "●"}
                            </span>
                          </span>
                        ) : (
                          <span aria-hidden="true">•</span>
                        )}
                      </button>
                    ) : (
                      ayah.words.map((word) => {
                        const sliceIdx = wordIndexMap.get(word.id) ?? -1;
                        const status: WordStatus =
                          sliceIdx >= 0 ? wordStatuses[sliceIdx] ?? "hidden" : "hidden";
                        const isCurrent = sliceIdx === activeWordIndex;

                        if (status === "hidden") {
                          if (hideMode === "empty-verses") {
                            // In empty-verses mode, only show a subtle cursor pill for the next expected word
                            if (!isCurrent) {
                              return null;
                            }
                            return (
                              <button
                                key={`${word.id}-${mismatchPulseKey}`}
                                type="button"
                                ref={(el) => {
                                  activeElementRef.current = el;
                                }}
                                onClick={() => onWordHintTap(sliceIdx)}
                                className={cn(
                                  "min-h-10 min-w-14 px-3 rounded-xl border border-dashed flex items-center justify-center transition-all",
                                  mismatchPulseKey > 0
                                    ? "border-destructive bg-destructive/10 text-destructive"
                                    : "border-primary/60 bg-primary/5 text-primary",
                                  isListening && "animate-pulse"
                                )}
                              >
                                <span className="text-sm font-sans">...</span>
                              </button>
                            );
                          }

                          // masked-words or hidden remaining words in first-word mode
                          const maskWidth = Math.min(Math.max(word.uthmaniText.length * 9, 44), 112);
                          return (
                            <button
                              key={`${word.id}-${isCurrent ? mismatchPulseKey : "idle"}`}
                              type="button"
                              ref={(el) => {
                                if (isCurrent) activeElementRef.current = el;
                              }}
                              onClick={() => onWordHintTap(sliceIdx)}
                              style={{ minWidth: `${maskWidth}px` }}
                              className={cn(
                                "min-h-10 h-10 px-2.5 rounded-xl border transition-all select-none inline-flex items-center justify-center",
                                isCurrent
                                  ? cn(
                                      "border-dashed border-primary bg-primary/10",
                                      isListening && "animate-pulse",
                                      mismatchPulseKey > 0 &&
                                        "border-destructive bg-destructive/10"
                                    )
                                  : "border-border/60 bg-muted/40 hover:bg-muted/70"
                              )}
                              aria-label="كلمة مخفية — اضغط للتلميح"
                            >
                              <span className="sr-only">{word.uthmaniText}</span>
                            </button>
                          );
                        }

                        return (
                          <span
                            key={word.id}
                            ref={(el) => {
                              if (isCurrent) activeElementRef.current = el;
                            }}
                            className={cn(
                              "inline-block px-1.5 py-0.5 rounded-lg transition-all duration-300 animate-in fade-in zoom-in-95",
                              status === "revealed" && "text-foreground",
                              status === "hinted" &&
                                "text-amber-700 dark:text-amber-300 bg-amber-500/10",
                              status === "skipped" &&
                                "text-orange-600 dark:text-orange-400 underline decoration-dotted decoration-orange-500 underline-offset-8 bg-orange-500/10"
                            )}
                          >
                            {word.uthmaniText}
                          </span>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
