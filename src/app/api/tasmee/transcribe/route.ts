import { NextResponse } from "next/server";
import {
  getTarteelStatus,
  transcribePcm16k,
  warmupTarteelModel,
} from "@/features/tasmee/server/tarteelWhisper";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIN_AUDIO_BYTES = 4000 * 4; // 0.25s at 16kHz Float32
const MAX_AUDIO_BYTES = 16000 * 25 * 4; // 25s at 16kHz Float32

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.get("warmup") === "1") {
    warmupTarteelModel();
  }
  return NextResponse.json(getTarteelStatus());
}

export async function POST(request: Request) {
  try {
    const buffer = await request.arrayBuffer();
    if (
      buffer.byteLength < MIN_AUDIO_BYTES ||
      buffer.byteLength > MAX_AUDIO_BYTES ||
      buffer.byteLength % 4 !== 0
    ) {
      return NextResponse.json(
        {
          error:
            "Invalid PCM payload: expected 16kHz mono Float32Array between 0.25s and 25s.",
        },
        { status: 400 }
      );
    }

    const audio = new Float32Array(buffer);
    const result = await transcribePcm16k(audio);
    return NextResponse.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to transcribe audio.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
