"use client";

import { getPrefs } from "./prefs";

/** Short synthesized cues, no audio file. [frequency Hz, start s, length s]. */
const CUES = {
  turn: [[523, 0, 0.12], [784, 0.12, 0.2]],
  phase: [[392, 0, 0.12], [523, 0.1, 0.16]],
  tap: [[660, 0, 0.06]],
  out: [[330, 0, 0.18], [247, 0.16, 0.2], [165, 0.34, 0.4]],
  win: [[523, 0, 0.14], [659, 0.13, 0.14], [784, 0.26, 0.14], [1047, 0.39, 0.4]],
  tick: [[880, 0, 0.05]],
} as const;

let context: AudioContext | null = null;

/** Browsers only start audio from a tap: call this on the first one. */
export function unlockSound(): void {
  try {
    context ??= new AudioContext();
    if (context.state !== "running") void context.resume().catch(() => {});
  } catch {
    // No Web Audio here: the game is played in silence.
  }
}

export function playCue(name: keyof typeof CUES): void {
  if (getPrefs().muted || context?.state !== "running") return;
  for (const [frequency, start, length] of CUES[name]) {
    const at = context.currentTime + start;
    const tone = context.createOscillator();
    const gain = context.createGain();
    tone.type = "triangle";
    tone.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.18, at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    tone.connect(gain).connect(context.destination);
    tone.start(at);
    tone.stop(at + length + 0.02);
  }
}
