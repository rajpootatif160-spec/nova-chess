// Synthesized wood-chess sounds (original, no third-party samples).
let ctx, muted = localStorage.getItem('mute') === '1';
export const isMuted = () => muted;
export const setMuted = (m) => { muted = m; localStorage.setItem('mute', m ? '1' : '0'); };
function C() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function env(g, t, v, a, d) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
}

function tone(f, d, type = 'sine', v = 0.2, at = 0, to) {
  const c = C(); if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(to, 1), t + d);
  env(g, t, v, Math.min(0.008, d / 6), d);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + 0.03);
}

// Band-passed decaying noise: the "wood" of a piece hitting a square.
function wood(d, v = 0.22, at = 0, hp = 400, lp = 2200) {
  const c = C(); if (!c) return;
  const t = c.currentTime + at;
  const n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 1.6;
  const s = c.createBufferSource(), g = c.createGain();
  const hi = c.createBiquadFilter(); hi.type = 'highpass'; hi.frequency.value = hp;
  const lo = c.createBiquadFilter(); lo.type = 'lowpass'; lo.frequency.value = lp; lo.Q.value = 0.9;
  s.buffer = b;
  env(g, t, v, 0.004, d);
  s.connect(hi).connect(lo).connect(g).connect(c.destination);
  s.start(t);
}

function thud(f, d, v, at = 0) {
  tone(f, d, 'sine', v, at, f * 0.55);
  tone(f * 1.8, d * 0.55, 'triangle', v * 0.35, at, f * 0.9);
}

function moveSound(at = 0) {
  wood(0.07, 0.2, at, 500, 2400);
  thud(190, 0.07, 0.16, at);
}

function captureSound() {
  wood(0.12, 0.32, 0, 200, 1800);
  thud(140, 0.14, 0.28, 0);
  wood(0.06, 0.14, 0.05, 800, 3000);
}

export function play(kind) {
  if (muted) return;
  if (kind === 'move') moveSound();
  else if (kind === 'capture') captureSound();
  else if (kind === 'castle') { moveSound(0); moveSound(0.09); }
  else if (kind === 'promote') {
    moveSound();
    tone(523, 0.12, 'sine', 0.12, 0.05);
    tone(784, 0.18, 'sine', 0.14, 0.12);
  }
  else if (kind === 'check') {
    moveSound();
    tone(784, 0.1, 'triangle', 0.1, 0.02);
    tone(1046, 0.16, 'triangle', 0.1, 0.11);
  }
  else if (kind === 'start') {
    tone(392, 0.14, 'sine', 0.12);
    tone(587, 0.2, 'sine', 0.13, 0.1);
  }
  else if (kind === 'end') {
    [523, 392, 330, 262].forEach((f, i) => tone(f, 0.32, 'sine', 0.14, i * 0.14));
  }
  else if (kind === 'low') {
    tone(880, 0.07, 'sine', 0.09);
    tone(880, 0.09, 'sine', 0.09, 0.14);
  }
}
