import path from "path";
import { env, pipeline } from "@huggingface/transformers";
import type { TarteelModelStatus } from "../types";

const MODEL_ID = "Mustanad/whisper-base-ar-quran-onnx";

type AsrPipeline = (
  audio: Float32Array,
  options?: Record<string, unknown>
) => Promise<{ text: string } | Array<{ text: string }>>;

interface TarteelGlobalState {
  status: TarteelModelStatus;
  progress: number;
  error: string | null;
  pipelinePromise: Promise<AsrPipeline> | null;
  pipelineInstance: AsrPipeline | null;
}

const globalForTarteel = globalThis as typeof globalThis & {
  __wartelTarteelState?: TarteelGlobalState;
};

function getState(): TarteelGlobalState {
  if (!globalForTarteel.__wartelTarteelState) {
    globalForTarteel.__wartelTarteelState = {
      status: "idle",
      progress: 0,
      error: null,
      pipelinePromise: null,
      pipelineInstance: null,
    };
  }
  return globalForTarteel.__wartelTarteelState;
}

export function getTarteelStatus(): {
  status: TarteelModelStatus;
  progress: number;
  error: string | null;
  modelId: string;
} {
  const state = getState();
  return {
    status: state.status,
    progress: state.progress,
    error: state.error,
    modelId: MODEL_ID,
  };
}

interface ProgressEventLike {
  status?: string;
  progress?: number;
  loaded?: number;
  total?: number;
  file?: string;
}

export async function ensureTarteelPipeline(): Promise<AsrPipeline> {
  const state = getState();
  if (state.pipelineInstance && state.status === "ready") {
    return state.pipelineInstance;
  }

  if (state.pipelinePromise) {
    return state.pipelinePromise;
  }

  state.status = "loading";
  state.progress = 0;
  state.error = null;

  env.cacheDir = path.join(process.cwd(), ".cache", "huggingface");
  env.allowLocalModels = true;

  const fileProgress = new Map<string, { loaded: number; total: number }>();

  state.pipelinePromise = (async () => {
    try {
      const asr = await pipeline("automatic-speech-recognition", MODEL_ID, {
        dtype: "q8",
        progress_callback: (event: ProgressEventLike) => {
          if (event.file && typeof event.loaded === "number" && typeof event.total === "number" && event.total > 0) {
            fileProgress.set(event.file, { loaded: event.loaded, total: event.total });
            let sumLoaded = 0;
            let sumTotal = 0;
            for (const entry of fileProgress.values()) {
              sumLoaded += entry.loaded;
              sumTotal += entry.total;
            }
            if (sumTotal > 0) {
              state.progress = Math.min(99, Math.round((sumLoaded / sumTotal) * 100));
            }
          } else if (typeof event.progress === "number") {
            state.progress = Math.min(99, Math.round(event.progress));
          }
        },
      });

      const typedAsr = asr as unknown as AsrPipeline;
      state.pipelineInstance = typedAsr;
      state.status = "ready";
      state.progress = 100;
      state.error = null;
      return typedAsr;
    } catch (err) {
      state.status = "error";
      state.error =
        err instanceof Error ? err.message : "Failed to initialize Tarteel Whisper model.";
      state.pipelinePromise = null;
      throw err;
    }
  })();

  return state.pipelinePromise;
}

export function warmupTarteelModel(): void {
  const state = getState();
  if (state.status === "ready" || state.status === "loading") return;
  void ensureTarteelPipeline().catch(() => {
    // Error is recorded in state.error for status polling
  });
}

export async function transcribePcm16k(
  audio: Float32Array
): Promise<{ text: string; durationMs: number }> {
  const start = Date.now();
  const asr = await ensureTarteelPipeline();
  const output = await asr(audio);
  const text = Array.isArray(output)
    ? output.map((item) => item.text ?? "").join(" ").trim()
    : (output?.text ?? "").trim();

  return {
    text,
    durationMs: Date.now() - start,
  };
}
