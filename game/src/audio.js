// audio.js — tiny WebAudio synth SFX. No audio files: every sound is an oscillator.
// Created lazily on the first user gesture so browsers allow it.
let ctx = null;
let muted = false;

export function isMuted() { return muted; }
export function toggleMute() { muted = !muted; return muted; }

function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  gain.gain.setValueAtTime(vol || 0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  play() { tone(520, 0.09, 'triangle', 0.12, 780); },
  hit() { tone(160, 0.14, 'sawtooth', 0.14, 60); },
  bigHit() { tone(110, 0.22, 'sawtooth', 0.18, 40); tone(70, 0.2, 'square', 0.08, 35); },
  block() { tone(300, 0.1, 'square', 0.08, 200); },
  draw() { tone(660, 0.06, 'sine', 0.07, 880); },
  coin() { tone(880, 0.08, 'sine', 0.1); tone(1320, 0.12, 'sine', 0.08); },
  heal() { tone(440, 0.16, 'sine', 0.1, 660); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'triangle', 0.12), i * 110)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'sawtooth', 0.08), i * 130)); },
  click() { tone(700, 0.05, 'sine', 0.06); },
  endTurn() { tone(330, 0.1, 'triangle', 0.1, 220); },
};
