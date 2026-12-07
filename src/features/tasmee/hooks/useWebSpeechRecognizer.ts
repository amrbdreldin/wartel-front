"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type {
  SpeechErrorCode,
  SpeechRecognizerStatus,
  SpeechTranscriptEvent,
} from "../types";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface WindowWithSpeechRecognition extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as WindowWithSpeechRecognition;
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

const emptySubscribe = () => () => {};
const getSpeechSupportSnapshot = () => getSpeechRecognitionCtor() !== null;
const getSpeechSupportServerSnapshot = () => true;

function mapErrorCode(rawError: string): SpeechErrorCode {
  switch (rawError) {
    case "not-allowed":
    case "service-not-allowed":
      return "not-allowed";
    case "audio-capture":
      return "audio-capture";
    case "network":
      return "network";
    case "no-speech":
      return "no-speech";
    case "aborted":
      return "aborted";
    default:
      return "unknown";
  }
}

export interface UseWebSpeechRecognizerOptions {
  lang?: string;
  onTranscript: (event: SpeechTranscriptEvent) => void;
}

export function useWebSpeechRecognizer({
  lang = "ar-SA",
  onTranscript,
}: UseWebSpeechRecognizerOptions) {
  const isSupported = useSyncExternalStore(
    emptySubscribe,
    getSpeechSupportSnapshot,
    getSpeechSupportServerSnapshot
  );
  const [status, setStatus] = useState<SpeechRecognizerStatus>("idle");
  const [errorCode, setErrorCode] = useState<SpeechErrorCode | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const shouldListenRef = useRef(false);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionGenerationRef = useRef(0);
  const onTranscriptRef = useRef(onTranscript);
  const spawnRef = useRef<() => void>(() => {});

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  const clearRestartTimer = useCallback(() => {
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const teardownRecognition = useCallback(() => {
    clearRestartTimer();
    const rec = recognitionRef.current;
    if (rec) {
      rec.onstart = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        // Ignore stop errors if already inactive
      }
      recognitionRef.current = null;
    }
  }, [clearRestartTimer]);

  const spawnAndStart = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setStatus("unsupported");
      return;
    }

    teardownRecognition();
    const generation = (sessionGenerationRef.current += 1);

    const recognition = new Ctor();
    recognition.lang = lang;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 3;

    recognition.onstart = () => {
      if (!shouldListenRef.current) return;
      setStatus("listening");
      setErrorCode(null);
    };

    recognition.onresult = (event) => {
      if (!shouldListenRef.current) return;

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const alternatives: string[] = [];
        for (let altIdx = 0; altIdx < result.length; altIdx += 1) {
          const transcript = result[altIdx]?.transcript?.trim();
          if (transcript) {
            alternatives.push(transcript);
          }
        }

        if (alternatives.length > 0) {
          onTranscriptRef.current({
            // Include generation so interim token offsets reset across auto-restarts
            resultIndex: generation * 10000 + i,
            alternatives,
            isFinal: result.isFinal,
          });
        }
      }
    };

    recognition.onerror = (event) => {
      const mapped = mapErrorCode(event.error);

      // "no-speech" and "aborted" happen naturally during pauses/restarts
      if (mapped === "no-speech" || mapped === "aborted") {
        return;
      }

      shouldListenRef.current = false;
      setErrorCode(mapped);
      setStatus("error");
      teardownRecognition();
    };

    recognition.onend = () => {
      if (shouldListenRef.current) {
        clearRestartTimer();
        restartTimerRef.current = setTimeout(() => {
          if (shouldListenRef.current) {
            spawnRef.current();
          }
        }, 120);
      } else {
        setStatus((prev) =>
          prev === "error" || prev === "unsupported" ? prev : "idle"
        );
      }
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
      setStatus("listening");
    } catch {
      shouldListenRef.current = false;
      setErrorCode("unknown");
      setStatus("error");
      teardownRecognition();
    }
  }, [clearRestartTimer, lang, teardownRecognition]);

  useEffect(() => {
    spawnRef.current = spawnAndStart;
  }, [spawnAndStart]);

  const start = useCallback(() => {
    setErrorCode(null);
    shouldListenRef.current = true;
    spawnAndStart();
  }, [spawnAndStart]);

  const stop = useCallback(() => {
    shouldListenRef.current = false;
    teardownRecognition();
    setStatus((prev) => (prev === "unsupported" ? "unsupported" : "idle"));
  }, [teardownRecognition]);

  const resetError = useCallback(() => {
    setErrorCode(null);
    setStatus((prev) => (prev === "error" ? "idle" : prev));
  }, []);

  useEffect(() => {
    return () => {
      shouldListenRef.current = false;
      teardownRecognition();
    };
  }, [teardownRecognition]);

  return {
    isSupported,
    status: isSupported ? status : "unsupported",
    errorCode,
    start,
    stop,
    resetError,
  };
}
