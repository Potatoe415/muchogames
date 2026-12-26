// The game's sounds, synthesized (Web Audio API, no files), picked by the owner
// on 2026-12-26 (`wrong` came after). The context is created on the first press (unlock).
const MASTER_VOLUME = 0.6;
const ATTACK = 0.005;
// One note per space of a walk; a longer walk stays on the last one.
const SCALE = [392, 440, 494, 587, 659, 784, 880, 988, 1175, 1319, 1568];

let ctx = null;
let out = null;
let muted = false;

function openOutput() {
  out?.disconnect();
  out = ctx.createGain();
  out.gain.value = MASTER_VOLUME;
  out.connect(ctx.destination);
}

function tone(freq, duration, volume, at = 0, type = 'sine') {
  const t0 = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(volume, t0 + ATTACK);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain).connect(out);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

function marimba(freq, at = 0, volume = 0.4) {
  tone(freq, 0.45, volume, at);
  tone(freq * 4, 0.12, volume * 0.25, at);
}

const SOUNDS = {
  // step: which space of the walk, from 0.
  move: (step) => marimba(SCALE[Math.min(step, SCALE.length - 1)]),
  right: () => [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568].forEach((freq, i) => tone(freq, 0.7, 0.2, i * 0.045, 'triangle')),
  // The same harp, three notes down.
  wrong: () => [392, 311, 262].forEach((freq, i) => tone(freq, 0.35, 0.3, i * 0.08, 'triangle')),
  // The last seconds of the timer (left: how many), tick then tock; then its gong.
  tick: (left) => tone(left % 2 ? 1175 : 880, 0.08, 0.35, 0, 'triangle'),
  gong: () => [110, 220, 277, 415].forEach((freq, i) => tone(freq, 1.6 - i * 0.3, 0.4 / (i + 1))),
  win: () => {
    // Alone: it cuts the right answer's sound that led to it.
    openOutput();
    [523, 659, 784, 659, 784, 1047, 880, 988, 1047].forEach((freq, i) => marimba(freq, i * 0.15));
    [523, 659, 784, 1047].forEach((freq) => marimba(freq, 1.5, 0.15));
    [131, 196, 131, 196, 262].forEach((freq, i) => marimba(freq, i * 0.375, 0.2));
  }
};

// On every press: browsers only let a page play after one, and a phone may
// suspend the sound while the page is in the background.
export function unlock() {
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!ctx && Ctor) {
    ctx = new Ctor();
    openOutput();
  }
  if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
}

// Returns whether the sound plays.
export function play(name, step) {
  if (!ctx || muted) return false;
  SOUNDS[name](step);
  return true;
}

// Muting also cuts the sound being played.
export function setMuted(value) {
  muted = value;
  if (ctx && muted) openOutput();
}
