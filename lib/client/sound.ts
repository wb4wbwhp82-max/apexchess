"use client";

type SoundName =
  | "move"
  | "capture"
  | "mutate"
  | "collapse"
  | "check"
  | "win"
  | "lose"
  | "draw"
  | "notify"
  | "start"
  | "promote"
  | "reaction"
  | "takeback"
  | "quest";

let enabled = true;
let ctx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

export function setSoundEnabled(value: boolean) {
  enabled = value;
}

function ensureContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function unlockAudio() {
  ensureContext();
}

function noise(context: AudioContext): AudioBuffer {
  if (noiseBuffer) return noiseBuffer;
  const buffer = context.createBuffer(1, Math.floor(context.sampleRate * 1.2), context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  noiseBuffer = buffer;
  return buffer;
}

function tone(
  context: AudioContext,
  freq: number,
  start: number,
  duration: number,
  gain: number,
  type: OscillatorType = "sine",
  endFreq?: number,
) {
  const osc = context.createOscillator();
  const g = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), start + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(g).connect(context.destination);
  osc.start(start);
  osc.stop(start + duration + 0.03);
}

function noiseHit(
  context: AudioContext,
  start: number,
  duration: number,
  gain: number,
  filterFreq: number,
  type: BiquadFilterType = "bandpass",
) {
  const src = context.createBufferSource();
  src.buffer = noise(context);
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(filterFreq, start);
  const g = context.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  src.connect(filter).connect(g).connect(context.destination);
  src.start(start);
  src.stop(start + duration + 0.02);
}

export function playSound(name: SoundName) {
  if (!enabled) return;
  const context = ensureContext();
  if (!context) return;
  const t = context.currentTime + 0.005;
  switch (name) {
    case "move":
      noiseHit(context, t, 0.055, 0.12, 1100);
      tone(context, 170, t, 0.06, 0.09, "triangle", 120);
      break;
    case "capture":
      noiseHit(context, t, 0.09, 0.2, 700);
      tone(context, 120, t, 0.11, 0.16, "triangle", 70);
      break;
    case "mutate":
      tone(context, 78, t, 0.32, 0.28, "sine", 42);
      noiseHit(context, t, 0.12, 0.1, 350);
      [880, 1320].forEach((f, i) => tone(context, f, t + 0.08 + i * 0.06, 0.22, 0.06, "sine"));
      break;
    case "collapse":
      noiseHit(context, t, 0.9, 0.24, 220, "lowpass");
      tone(context, 52, t, 0.8, 0.22, "sine", 30);
      tone(context, 40, t + 0.12, 0.6, 0.16, "triangle", 26);
      break;
    case "check":
      tone(context, 880, t, 0.1, 0.11, "square");
      tone(context, 1180, t + 0.13, 0.13, 0.09, "square");
      break;
    case "win":
      [523, 659, 784, 1046].forEach((f, i) => tone(context, f, t + i * 0.1, 0.34, 0.1, "triangle"));
      noiseHit(context, t, 0.25, 0.04, 2400);
      break;
    case "lose":
      [392, 330, 262].forEach((f, i) => tone(context, f, t + i * 0.14, 0.36, 0.09, "triangle"));
      break;
    case "draw":
      [440, 440].forEach((f, i) => tone(context, f, t + i * 0.18, 0.2, 0.07, "sine"));
      break;
    case "notify":
      tone(context, 660, t, 0.1, 0.07, "sine");
      tone(context, 990, t + 0.09, 0.14, 0.06, "sine");
      break;
    case "start":
      tone(context, 330, t, 0.12, 0.08, "triangle");
      tone(context, 495, t + 0.09, 0.16, 0.08, "triangle");
      break;
    case "promote":
      [523, 784, 1046, 1318].forEach((f, i) =>
        tone(context, f, t + i * 0.05, 0.18, 0.07, "triangle"),
      );
      noiseHit(context, t, 0.12, 0.05, 3200);
      break;
    case "reaction":
      tone(context, 740, t, 0.08, 0.09, "sine", 980);
      tone(context, 1180, t + 0.07, 0.08, 0.055, "sine");
      break;
    case "takeback":
      noiseHit(context, t, 0.12, 0.1, 900);
      tone(context, 420, t, 0.16, 0.07, "triangle", 260);
      break;
    case "quest":
      [660, 880, 1320].forEach((f, i) => tone(context, f, t + i * 0.08, 0.22, 0.06, "sine"));
      break;
  }
}
