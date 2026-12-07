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
  TarteelModelStatus,
} from "../types";

const TARGET_SAMPLE_RATE = 16000;
const RMS_SPEECH_THRESHOLD = 0.008;
const SILENCE_FLUSH_MS = 350;
const MIN_SPEECH_SAMPLES = TARGET_SAMPLE_RATE * 0.35; // 350ms
const MAX_SPEECH_SAMPLES = TARGET_SAMPLE_RATE * 2.0; // 2.0s
const OVERLAP_SAMPLES = TARGET_SAMPLE_RATE * 0.45; // 450ms tail overlap
const PRE_ROLL_SAMPLES = TARGET_SAMPLE_RATE * 0.25; // 250ms rolling pre-roll

function hasMediaDevicesSupport(): boolean {
  if (typeof window === "undefined") return false;
  const hasGetUserMedia = Boolean(navigator?.mediaDevices?.getUserMedia);
  const hasAudioCtx = Boolean(
    window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
  );
  return hasGetUserMedia && hasAudioCtx;
}

const emptySubscribe = () => () => {};
const getMicSupportSnapshot = () => hasMediaDevicesSupport();
const getMicSupportServerSnapshot = () => true;

/**
 * Linearly resamples mono Float32 PCM from `inputRate` down/up to 16 kHz.
 */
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

function mergeChunks(chunks: Float32Array[], totalLength: number): Float32Array {
  const merged = new Float32Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }
  return merged;
}

export interface UseTarteelRecognizerOptions {
  onTranscript: (event: SpeechTranscriptEvent) => void;
}

export function useTarteelRecognizer({
  onTranscript,
}: UseTarteelRecognizerOptions) {
  const isSupported = useSyncExternalStore(
    emptySubscribe,
    getMicSupportSnapshot,
    getMicSupportServerSnapshot
  );

  const [status, setStatus] = useState<SpeechRecognizerStatus>("idle");
  const [errorCode, setErrorCode] = useState<SpeechErrorCode | null>(null);
  const [modelStatus, setModelStatus] = useState<TarteelModelStatus>("idle");
  const [modelProgress, setModelProgress] = useState<number>(0);
  const [modelError, setModelError] = useState<string | null>(null);
  const [isTranscribing, setIsTranscribing] = useState<boolean>(false);

  const onTranscriptRef = useRef(onTranscript);
  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);

  const speechChunksRef = useRef<Float32Array[]>([]);
  const speechSamplesCountRef = useRef<number>(0);
  const preRollChunksRef = useRef<Float32Array[]>([]);
  const preRollSamplesCountRef = useRef<number>(0);
  const hasNewSpeechSinceOverlapRef = useRef<boolean>(false);
  const lastSpeechAtRef = useRef<number>(0);
  const inSpeechRef = useRef<boolean>(false);
  const requestChainRef = useRef<Promise<void>>(Promise.resolve());
  const inFlightCountRef = useRef<number>(0);
  const seqRef = useRef<number>(0);
  const activeSessionRef = useRef<boolean>(false);

  const clearPollTimer = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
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

  const enqueueTranscription = useCallback((pcm: Float32Array) => {
    inFlightCountRef.current += 1;
    setIsTranscribing(true);

    requestChainRef.current = requestChainRef.current
      .then(async () => {
        if (!activeSessionRef.current) return;
        const buffer = pcm.buffer.slice(
          pcm.byteOffset,
          pcm.byteOffset + pcm.byteLength
        ) as ArrayBuffer;
        const res = await fetch("/api/tasmee/transcribe", {
          method: "POST",
          headers: { "Content-Type": "application/octet-stream" },
          body: buffer,
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as { text?: string };
        const text = data.text?.trim();
        if (text && activeSessionRef.current) {
          seqRef.current += 1;
          onTranscriptRef.current({
            resultIndex: seqRef.current,
            alternatives: [text],
            isFinal: true,
          });
        }
      })
      .catch(() => {
        // Keep listening even if one chunk failed
      })
      .finally(() => {
        inFlightCountRef.current = Math.max(0, inFlightCountRef.current - 1);
        if (inFlightCountRef.current === 0) {
          setIsTranscribing(false);
        }
      });
  }, []);

  const flushSpeechBuffer = useCallback(
    (force = false) => {
      const total = speechSamplesCountRef.current;
      if (total === 0) return;

      if (force) {
        if (total >= MIN_SPEECH_SAMPLES && hasNewSpeechSinceOverlapRef.current) {
          const merged = mergeChunks(speechChunksRef.current, total);
          enqueueTranscription(merged);

          const overlapStart = Math.max(0, merged.length - OVERLAP_SAMPLES);
          const tail = merged.slice(overlapStart);
          speechChunksRef.current = tail.length > 0 ? [tail] : [];
          speechSamplesCountRef.current = tail.length;
          inSpeechRef.current = true;
          lastSpeechAtRef.current = Date.now();
          hasNewSpeechSinceOverlapRef.current = false;
          return;
        }
        return;
      }

      if (total >= MIN_SPEECH_SAMPLES && hasNewSpeechSinceOverlapRef.current) {
        const merged = mergeChunks(speechChunksRef.current, total);
        enqueueTranscription(merged);
      }

      speechChunksRef.current = [];
      speechSamplesCountRef.current = 0;
      inSpeechRef.current = false;
      hasNewSpeechSinceOverlapRef.current = false;
    },
    [enqueueTranscription]
  );

  const teardownAudio = useCallback(() => {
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
    speechChunksRef.current = [];
    speechSamplesCountRef.current = 0;
    preRollChunksRef.current = [];
    preRollSamplesCountRef.current = 0;
    hasNewSpeechSinceOverlapRef.current = false;
    inSpeechRef.current = false;
  }, []);

  const start = useCallback(async () => {
    if (!hasMediaDevicesSupport()) {
      setStatus("unsupported");
      return;
    }

    setErrorCode(null);
    activeSessionRef.current = true;
    void warmupModel();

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

      const AudioCtx =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext!;

      const audioCtx = new AudioCtx();
      if (audioCtx.state === "suspended") {
        await audioCtx.resume();
      }

      const source = audioCtx.createMediaStreamSource(stream);
      const processor = audioCtx.createScriptProcessor(4096, 1, 1);

      processor.onaudioprocess = (event) => {
        if (!activeSessionRef.current) return;
        const inputData = event.inputBuffer.getChannelData(0);
        const resampled = resampleTo16k(inputData, audioCtx.sampleRate);
        const rms = computeRms(resampled);
        const now = Date.now();

        if (rms >= RMS_SPEECH_THRESHOLD) {
          if (!inSpeechRef.current && preRollChunksRef.current.length > 0) {
            speechChunksRef.current = [...preRollChunksRef.current];
            speechSamplesCountRef.current = preRollSamplesCountRef.current;
            preRollChunksRef.current = [];
            preRollSamplesCountRef.current = 0;
          }

          inSpeechRef.current = true;
          hasNewSpeechSinceOverlapRef.current = true;
          lastSpeechAtRef.current = now;
          speechChunksRef.current.push(resampled);
          speechSamplesCountRef.current += resampled.length;

          if (speechSamplesCountRef.current >= MAX_SPEECH_SAMPLES) {
            flushSpeechBuffer(true);
          }
        } else if (inSpeechRef.current) {
          // Include trailing silence frame for smoother Whisper endpointing
          speechChunksRef.current.push(resampled);
          speechSamplesCountRef.current += resampled.length;

          if (now - lastSpeechAtRef.current >= SILENCE_FLUSH_MS) {
            flushSpeechBuffer(false);
          }
        } else {
          preRollChunksRef.current.push(resampled);
          preRollSamplesCountRef.current += resampled.length;
          while (
            preRollSamplesCountRef.current > PRE_ROLL_SAMPLES &&
            preRollChunksRef.current.length > 0
          ) {
            const removed = preRollChunksRef.current.shift()!;
            preRollSamplesCountRef.current -= removed.length;
          }
        }
      };

      // Connect through a zero-gain node so ScriptProcessor fires without mic playback
      const silentGain = audioCtx.createGain();
      silentGain.gain.value = 0;
      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(audioCtx.destination);

      streamRef.current = stream;
      audioCtxRef.current = audioCtx;
      sourceRef.current = source;
      processorRef.current = processor;

      setStatus("listening");
    } catch (err) {
      activeSessionRef.current = false;
      teardownAudio();
      const name = err instanceof DOMException ? err.name : "";
      if (name === "NotAllowedError" || name === "SecurityError") {
        setErrorCode("not-allowed");
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setErrorCode("audio-capture");
      } else {
        setErrorCode("unknown");
      }
      setStatus("error");
    }
  }, [flushSpeechBuffer, teardownAudio, warmupModel]);

  const stop = useCallback(() => {
    flushSpeechBuffer(false);
    activeSessionRef.current = false;
    teardownAudio();
    setStatus((prev) => (prev === "unsupported" ? "unsupported" : "idle"));
  }, [flushSpeechBuffer, teardownAudio]);

  const resetError = useCallback(() => {
    setErrorCode(null);
    setStatus((prev) => (prev === "error" ? "idle" : prev));
  }, []);

  useEffect(() => {
    return () => {
      activeSessionRef.current = false;
      clearPollTimer();
      teardownAudio();
    };
  }, [clearPollTimer, teardownAudio]);

  return {
    isSupported,
    status: isSupported ? status : "unsupported",
    errorCode,
    start,
    stop,
    resetError,
    modelStatus,
    modelProgress,
    modelError,
    isTranscribing,
    warmupModel,
  };
}
