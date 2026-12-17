export type EarconKind =
  | "select"
  | "confirm"
  | "cancel"
  | "uncertain"
  | "warning"
  | "submit"
  | "error";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  volume: number,
  type: OscillatorType = "sine"
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
  gain.gain.setValueAtTime(0.001, ctx.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(
    Math.max(0.01, Math.min(0.4, volume * 0.25)),
    ctx.currentTime + startOffset + 0.02
  );
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    ctx.currentTime + startOffset + duration
  );
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration + 0.02);
}

export function playEarcon(kind: EarconKind, volume = 1.0) {
  const ctx = getAudioContext();
  if (!ctx || volume <= 0) return;

  switch (kind) {
    case "select":
      playTone(ctx, 523.25, 0, 0.12, volume, "sine");
      break;
    case "confirm":
      playTone(ctx, 523.25, 0, 0.1, volume, "sine");
      playTone(ctx, 659.25, 0.1, 0.16, volume, "sine");
      break;
    case "cancel":
      playTone(ctx, 440, 0, 0.1, volume, "triangle");
      playTone(ctx, 330, 0.11, 0.16, volume, "triangle");
      break;
    case "uncertain":
      playTone(ctx, 290, 0, 0.14, volume, "sawtooth");
      break;
    case "warning":
      playTone(ctx, 784, 0, 0.12, volume, "square");
      playTone(ctx, 784, 0.18, 0.12, volume, "square");
      break;
    case "submit":
      playTone(ctx, 523.25, 0, 0.1, volume, "sine");
      playTone(ctx, 659.25, 0.1, 0.1, volume, "sine");
      playTone(ctx, 783.99, 0.2, 0.24, volume, "sine");
      break;
    case "error":
      playTone(ctx, 220, 0, 0.24, volume, "sawtooth");
      break;
  }
}
