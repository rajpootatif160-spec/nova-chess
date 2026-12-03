let ctx, muted = localStorage.getItem('mute') === '1';
export const isMuted = () => muted;
export const setMuted = (m) => { muted = m; localStorage.setItem('mute', m ? '1' : '0'); };
function C() { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { } } if (ctx && ctx.state === 'suspended') ctx.resume(); return ctx; }
function tone(f, d, type = 'sine', v = 0.2, at = 0, to) {
  const c = C(); if (!c) return; const t = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + 0.02);
}
function noise(d, v = 0.3, at = 0) {
  const c = C(); if (!c) return; const n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800;
  s.buffer = b; g.gain.value = v; s.connect(f).connect(g).connect(c.destination); s.start(c.currentTime + at);
}
export function play(kind) {
  if (muted) return;
  if (kind === 'move') { tone(220, 0.08, 'triangle', 0.35, 0, 110); noise(0.05, 0.15); }
  else if (kind === 'capture') { noise(0.14, 0.5); tone(160, 0.14, 'triangle', 0.4, 0, 70); }
  else if (kind === 'check') { tone(660, 0.12, 'square', 0.1); tone(880, 0.18, 'square', 0.1, 0.1); }
  else if (kind === 'end') { [523, 392, 330, 262].forEach((f, i) => tone(f, 0.35, 'sine', 0.2, i * 0.15)); }
  else if (kind === 'start') { tone(392, 0.12, 'sine', 0.15); tone(587, 0.2, 'sine', 0.15, 0.1); }
}
