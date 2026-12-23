// ============================================================
// Web Audio API Sound Effects for Kids' Prayer Chart
// Purely synthesized in-browser — zero external audio dependencies
// ============================================================

export type CelebrationType =
  | "balloons_applause"
  | "fireworks_cheer"
  | "stars_chime"
  | "confetti_fanfare"
  | "grand_daily";

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startTime: number,
  duration: number,
  type: OscillatorType = "triangle",
  gainPeak = 0.16,
  endFreq?: number
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, endFreq),
      startTime + duration
    );
  }
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(gainPeak, startTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

/** Realistic warm applause / clapping burst */
export function playApplauseSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const noise = createNoiseBuffer(ctx, 0.09);

  // Overlapping hand-clap bursts
  const claps = 18;
  for (let i = 0; i < claps; i++) {
    const start = now + i * 0.075 + Math.random() * 0.04;
    const src = ctx.createBufferSource();
    src.buffer = noise;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1100 + Math.random() * 900;
    filter.Q.value = 1.6 + Math.random() * 0.8;

    const gain = ctx.createGain();
    const vol = 0.12 + Math.random() * 0.1;
    // Fade in and out gently
    const env = Math.sin((i / claps) * Math.PI) * 0.85 + 0.25;
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(vol * env, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.07 + Math.random() * 0.03);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(start);
    src.stop(start + 0.11);
  }

  // Cheerful little pop chord at the start
  playTone(ctx, 523.25, now, 0.22, "sine", 0.09);
  playTone(ctx, 659.25, now + 0.06, 0.24, "sine", 0.09);
  playTone(ctx, 783.99, now + 0.12, 0.35, "sine", 0.1);
}

/** Fireworks launch whistles + sparkly bursts */
export function playFireworksSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const noise = createNoiseBuffer(ctx, 0.55);

  const bursts = [0, 0.42, 0.86];
  bursts.forEach((offset, idx) => {
    const t = now + offset;
    // Launch whistle
    playTone(ctx, 380 + idx * 70, t, 0.16, "sine", 0.06, 1100 + idx * 140);

    // Pop boom
    const boomStart = t + 0.15;
    playTone(ctx, 160, boomStart, 0.28, "sine", 0.18, 42);

    // Crackle shower
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 1800;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, boomStart);
    gain.gain.exponentialRampToValueAtTime(0.11, boomStart + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, boomStart + 0.45);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(boomStart);
    src.stop(boomStart + 0.5);

    // Sparkling high twinkle
    const sparkleFreq = [1318, 1568, 1760][idx % 3];
    playTone(ctx, sparkleFreq, boomStart + 0.05, 0.25, "triangle", 0.08, sparkleFreq * 1.15);
  });
}

/** Magical golden stars chime arpeggio */
export function playSparkleChimeSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];

  notes.forEach((freq, i) => {
    const t = now + i * 0.075;
    playTone(ctx, freq, t, 0.45, "sine", 0.13);
    playTone(ctx, freq * 2, t + 0.01, 0.22, "triangle", 0.045);
  });
}

/** Joyful cheering melody fanfare */
export function playCheerMelodySound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const melody: Array<[number, number, number]> = [
    [523.25, 0, 0.13],
    [659.25, 0.12, 0.13],
    [783.99, 0.24, 0.13],
    [1046.5, 0.37, 0.32],
    [783.99, 0.62, 0.12],
    [1046.5, 0.74, 0.48],
  ];

  melody.forEach(([freq, offset, dur]) => {
    playTone(ctx, freq, now + offset, dur, "triangle", 0.14);
    playTone(ctx, freq / 2, now + offset, dur, "sine", 0.07);
  });
}

/** Grand celebration sound when all 5 daily prayers are completed! */
export function playGrandVictorySound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Big heroic fanfare
  const notes: Array<[number, number, number]> = [
    [523.25, 0.0, 0.16],
    [523.25, 0.18, 0.12],
    [523.25, 0.32, 0.12],
    [659.25, 0.46, 0.28],
    [783.99, 0.74, 0.28],
    [1046.5, 1.02, 0.65],
  ];
  notes.forEach(([freq, offset, dur]) => {
    playTone(ctx, freq, now + offset, dur, "triangle", 0.16);
    playTone(ctx, freq * 1.5, now + offset, dur * 0.9, "sine", 0.06);
  });

  // Layered sparkles + fireworks after fanfare starts
  setTimeout(() => {
    try {
      playApplauseSound();
    } catch {
      // ignore
    }
  }, 550);
  setTimeout(() => {
    try {
      playFireworksSound();
    } catch {
      // ignore
    }
  }, 950);
}

/** Gentle, encouraging soft sound when marking missed */
export function playGentleMissedSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playTone(ctx, 330, now, 0.18, "sine", 0.1, 260);
  playTone(ctx, 260, now + 0.16, 0.24, "sine", 0.08, 220);
}

/** Subtle pop when picking up or dropping a sticker */
export function playStickerPopSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playTone(ctx, 560, now, 0.09, "sine", 0.08, 820);
}

export function playCelebrationSound(type: CelebrationType) {
  switch (type) {
    case "balloons_applause":
      playApplauseSound();
      break;
    case "fireworks_cheer":
      playFireworksSound();
      break;
    case "stars_chime":
      playSparkleChimeSound();
      break;
    case "confetti_fanfare":
      playCheerMelodySound();
      break;
    case "grand_daily":
      playGrandVictorySound();
      break;
  }
}
