"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SpeechTranscriptEvent, TarteelModelStatus } from "../types";
import { useWebSpeechRecognizer } from "./useWebSpeechRecognizer";

const TARGET_SAMPLE_RATE = 16000;
const RMS_SPEECH_THRESHOLD = 0.008;
const RING_BUFFER_MAX_SAMPLES = TARGET_SAMPLE_RATE * 4.0;
const ASSIST_SNAPSHOT_MAX_SAMPLES = TARGET_SAMPLE_RATE * 3.5;
const MIN_ASSIST_SAMPLES = TARGET_SAMPLE_RATE * 0.4;
const STALL_MIN_SAMPLES = TARGET_SAMPLE_RATE * 0.45;
const STALL_CHECK_INTERVAL_MS = 300;
const HARD_WORD_STALL_MS = 750;
const NORMAL_WORD_STALL_MS = 1350;
const ASSIST_COOLDOWN_MS = 1600;
const MISMATCH_COOLDOWN_MS = 1400;
const ASSIST_RESULT_INDEX_BASE = 1_000_000;

function isMobileMicExclusive(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/Android|iPhone|iPad|iPod/i.test(ua)) return true;
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
}

function resampleTo16k(input: Float32Array, inputRate: number): Float32Array {
  if (inputRate === TARGET_SAMPLE_RATE) {
    return new Float32Array(input);
  }
  const ratio = inputRate / TARGET_SAMPLE_RATE;
  const outputLength = Math.max(1, Math.round(input.length / ratio));
  const output = new Float32Array(outputLength);

  for (let i = 0; i < outputLength; i += 1) {
    const srcPos = i * ratio;
    const idx = Math.floor(srcPos);
    const frac = srcPos - idx;
    const s0 = input[idx] ?? 0;
    const s1 = input[Math.min(idx + 1, input.length - 1)] ?? s0;
    output[i] = s0 + (s1 - s0) * frac;
  }

  return output;
}

function computeRms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) {
    sum += samples[i] * samples[i];
  }
  return Math.sqrt(sum / samples.length);
}

function snapshotTail(
  chunks: Float32Array[],
  totalSamples: number,
  maxSamples: number
): Float32Array {
  const targetLen = Math.min(totalSamples, maxSamples);
  const result = new Float32Array(targetLen);
  let remaining = targetLen;

  for (let i = chunks.length - 1; i >= 0 && remaining > 0; i -= 1) {
    const chunk = chunks[i];
    if (chunk.length <= remaining) {
      remaining -= chunk.length;
      result.set(chunk, remaining);
    } else {
      const slice = chunk.subarray(chunk.length - remaining);
      result.set(slice, 0);
      remaining = 0;
    }
  }

  return result;
}

export interface UseHybridRecognizerOptions {
  lang?: string;
  onTranscript: (event: SpeechTranscriptEvent) => void;
  isCurrentWordHard?: () => boolean;
}

export function useHybridRecognizer({
  lang = "ar-SA",
  onTranscript,
  isCurrentWordHard,
}: UseHybridRecognizerOptions) {
  const webSpeech = useWebSpeechRecognizer({
    lang,
    onTranscript,
  });

  const [modelStatus, setModelStatus] = useState<TarteelModelStatus>("idle");
  const [modelProgress, setModelProgress] = useState<number>(0);
  const [modelError, setModelError] = useState<string | null>(null);
  const [isAssisting, setIsAssisting] = useState<boolean>(false);

  const onTranscriptRef = useRef(onTranscript);
  const isCurrentWordHardRef = useRef(isCurrentWordHard);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  useEffect(() => {
    isCurrentWordHardRef.current = isCurrentWordHard;
  }, [isCurrentWordHard]);

  const activeSessionRef = useRef<boolean>(false);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stallTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);

  const ringChunksRef = useRef<Float32Array[]>([]);
  const ringSamplesCountRef = useRef<number>(0);

  const lastProgressAtRef = useRef<number>(0);
  const lastSpeechAtRef = useRef<number>(0);
  const lastAssistAtRef = useRef<number>(0);
  const hasSpeechSinceLastAssistRef = useRef<boolean>(false);
  const inFlightAssistRef = useRef<boolean>(false);
  const assistSeqRef = useRef<number>(0);

  const clearPollTimer = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const clearStallTimer = useCallback(() => {
    if (stallTimerRef.current) {
      clearInterval(stallTimerRef.current);
      stallTimerRef.current = null;
    }
  }, []);

  const teardownPassiveAudio = useCallback(() => {
    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }
    if (sourceRef.current) {
      try {
        sourceRef.current.disconnect();
      } catch {
        // ignore
      }
      sourceRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    ringChunksRef.current = [];
    ringSamplesCountRef.current = 0;
  }, []);

  const fetchModelStatus = useCallback(async (withWarmup: boolean) => {
    try {
      const url = withWarmup
        ? "/api/tasmee/transcribe?warmup=1"
        : "/api/tasmee/transcribe";
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = (await res.json()) as {
        status: TarteelModelStatus;
        progress: number;
        error: string | null;
      };
      setModelStatus(data.status);
      setModelProgress(data.progress ?? 0);
      setModelError(data.error ?? null);
      return data.status;
    } catch {
      return null;
    }
  }, []);

  const warmupModel = useCallback(async () => {
    if (isMobileMicExclusive()) return;
    clearPollTimer();
    const initial = await fetchModelStatus(true);
    if (initial === "ready" || initial === "error") return;

    pollTimerRef.current = setInterval(async () => {
      const next = await fetchModelStatus(false);
      if (next === "ready" || next === "error") {
        clearPollTimer();
      }
    }, 1200);
  }, [clearPollTimer, fetchModelStatus]);

  const triggerTarteelAssist = useCallback(async () => {
    if (!activeSessionRef.current || inFlightAssistRef.current) return;
    if (ringSamplesCountRef.current < MIN_ASSIST_SAMPLES) return;

    const pcm = snapshotTail(
      ringChunksRef.current,
      ringSamplesCountRef.current,
      ASSIST_SNAPSHOT_MAX_SAMPLES
    );
    if (pcm.length < MIN_ASSIST_SAMPLES) return;

    const assistStartedAt = Date.now();
    inFlightAssistRef.current = true;
    setIsAssisting(true);
    hasSpeechSinceLastAssistRef.current = false;
    lastAssistAtRef.current = assistStartedAt;

    try {
      const buffer = pcm.buffer.slice(
        pcm.byteOffset,
        pcm.byteOffset + pcm.byteLength
      ) as ArrayBuffer;

      const res = await fetch("/api/tasmee/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: buffer,
      });
      if (!res.ok) return;

      const data = (await res.json()) as { text?: string };
      const text = data.text?.trim();

      if (
        text &&
        activeSessionRef.current &&
        lastProgressAtRef.current <= assistStartedAt
      ) {
        assistSeqRef.current += 1;
        onTranscriptRef.current({
          resultIndex: ASSIST_RESULT_INDEX_BASE + assistSeqRef.current,
          alternatives: [text],
          isFinal: true,
        });
      }
    } catch {
      // Keep primary Web Speech session running if fallback request fails
    } finally {
      inFlightAssistRef.current = false;
      setIsAssisting(false);
    }
  }, []);

  const startPassiveCapture = useCallback(async () => {
    if (typeof window === "undefined") return;
    const hasGetUserMedia = Boolean(navigator?.mediaDevices?.getUserMedia);
    const AudioCtx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;

    if (!hasGetUserMedia || !AudioCtx) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });

      if (!activeSessionRef.current) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }

      const audioCtx = new AudioCtx();
      if (audioCtx.state === "suspended") {
        await audioCtx.resume();
      }

      if (!activeSessionRef.current) {
        for (const track of stream.getTracks()) track.stop();
        void audioCtx.close().catch(() => {});
        return;
      }

      const source = audioCtx.createMediaStreamSource(stream);
      const processor = audioCtx.createScriptProcessor(4096, 1, 1);

      processor.onaudioprocess = (event) => {
        if (!activeSessionRef.current) return;
        const inputData = event.inputBuffer.getChannelData(0);
        const resampled = resampleTo16k(inputData, audioCtx.sampleRate);

        ringChunksRef.current.push(resampled);
        ringSamplesCountRef.current += resampled.length;
        while (
          ringSamplesCountRef.current > RING_BUFFER_MAX_SAMPLES &&
          ringChunksRef.current.length > 0
        ) {
          const removed = ringChunksRef.current.shift()!;
          ringSamplesCountRef.current -= removed.length;
        }

        const rms = computeRms(resampled);
        if (rms >= RMS_SPEECH_THRESHOLD) {
          lastSpeechAtRef.current = Date.now();
          hasSpeechSinceLastAssistRef.current = true;
        }
      };

      const silentGain = audioCtx.createGain();
      silentGain.gain.value = 0;
      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(audioCtx.destination);

      streamRef.current = stream;
      audioCtxRef.current = audioCtx;
      sourceRef.current = source;
      processorRef.current = processor;
    } catch {
      // Best-effort passive capture: if unavailable simultaneously, Web Speech keeps running
    }
  }, []);

  const start = useCallback(() => {
    activeSessionRef.current = true;
    const now = Date.now();
    lastProgressAtRef.current = now;
    lastSpeechAtRef.current = 0;
    lastAssistAtRef.current = 0;
    hasSpeechSinceLastAssistRef.current = false;

    webSpeech.start();

    if (isMobileMicExclusive()) {
      clearStallTimer();
      return;
    }

    void warmupModel();
    void startPassiveCapture();

    clearStallTimer();
    stallTimerRef.current = setInterval(() => {
      if (!activeSessionRef.current || inFlightAssistRef.current) return;
      if (!hasSpeechSinceLastAssistRef.current) return;
      if (ringSamplesCountRef.current < STALL_MIN_SAMPLES) return;

      const tickNow = Date.now();
      const sinceProgress = tickNow - lastProgressAtRef.current;
      const sinceSpeech = tickNow - lastSpeechAtRef.current;
      const sinceLastAssist = tickNow - lastAssistAtRef.current;
      const stallThresholdMs = isCurrentWordHardRef.current?.()
        ? HARD_WORD_STALL_MS
        : NORMAL_WORD_STALL_MS;

      if (
        sinceLastAssist >= ASSIST_COOLDOWN_MS &&
        sinceProgress >= stallThresholdMs &&
        (sinceSpeech >= 300 || sinceProgress >= 2200)
      ) {
        void triggerTarteelAssist();
      }
    }, STALL_CHECK_INTERVAL_MS);
  }, [
    clearStallTimer,
    startPassiveCapture,
    triggerTarteelAssist,
    warmupModel,
    webSpeech,
  ]);

  const stop = useCallback(() => {
    activeSessionRef.current = false;
    webSpeech.stop();
    clearStallTimer();
    teardownPassiveAudio();
    hasSpeechSinceLastAssistRef.current = false;
    setIsAssisting(false);
  }, [clearStallTimer, teardownPassiveAudio, webSpeech]);

  const notifyProgress = useCallback(() => {
    lastProgressAtRef.current = Date.now();
    hasSpeechSinceLastAssistRef.current = false;
  }, []);

  const notifyMismatch = useCallback(() => {
    if (isMobileMicExclusive()) return;
    if (
      activeSessionRef.current &&
      !inFlightAssistRef.current &&
      hasSpeechSinceLastAssistRef.current &&
      Date.now() - lastAssistAtRef.current >= MISMATCH_COOLDOWN_MS
    ) {
      void triggerTarteelAssist();
    }
  }, [triggerTarteelAssist]);

  useEffect(() => {
    return () => {
      activeSessionRef.current = false;
      clearPollTimer();
      clearStallTimer();
      teardownPassiveAudio();
    };
  }, [clearPollTimer, clearStallTimer, teardownPassiveAudio]);

  return {
    isSupported: webSpeech.isSupported,
    status: webSpeech.status,
    errorCode: webSpeech.errorCode,
    start,
    stop,
    resetError: webSpeech.resetError,
    modelStatus,
    modelProgress,
    modelError,
    isAssisting,
    warmupModel,
    notifyProgress,
    notifyMismatch,
  };
}
