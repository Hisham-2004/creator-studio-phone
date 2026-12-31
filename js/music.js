// Original background tunes and sound effects, made from plain waves in code. Nothing is downloaded or licensed.
const RATE = 48000, hz = n => 440 * 2 ** ((n - 69) / 12);
// name: label, seconds per beat, chords (4 beats each), how it is played
export const TUNES = {
  learn: ['Educational', .5, [[60, 64, 67], [57, 60, 64], [65, 69, 72], [67, 71, 74]], { pluck: 1, pad: .35, bass: .5 }],
  inspire: ['Inspirational', .55, [[62, 66, 69], [59, 62, 66], [67, 71, 74], [69, 73, 76]], { pad: .7, pluck: .55, bass: .6, high: 1 }],
  calm: ['Calm', .85, [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]], { pad: 1, pluck: .3 }],
  documentary: ['Documentary', .7, [[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55]], { pad: .9, bass: .9, tick: .25 }],
  story: ['Storytelling', .6, [[64, 67, 71], [60, 64, 67], [62, 66, 69], [59, 62, 66]], { pluck: .8, pad: .5, high: 1 }],
  kids: ['Children', .36, [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67]], { pluck: 1, bass: .7, tick: .5, bouncy: 1 }],
  corporate: ['Corporate', .47, [[64, 68, 71], [61, 64, 68], [57, 61, 64], [59, 63, 66]], { pluck: .7, pad: .5, bass: .7, tick: .4 }],
};
export function makeTune(id) {
  const [, beat, chords, m] = TUNES[id], bars = chords.length * 2, n = Math.round(bars * 4 * beat * RATE), out = new Float32Array(n);
  // notes wrap round the end, so the loop has no gap
  const note = (at, len, f, vol, shape) => { const a = Math.round(at * RATE), k = Math.round(len * RATE); for (let i = 0; i < k; i++) out[(a + i) % n] += shape(i / RATE, len, f) * vol; };
  const sin = (f, t) => Math.sin(2 * Math.PI * f * t);
  const pluck = (t, len, f) => Math.exp(-t * 5) * Math.min(1, t * 200, (len - t) * 50) * (sin(f, t) + .35 * sin(f * 2, t) * Math.exp(-t * 6) + .12 * sin(f * 3, t));
  const pad = (t, len, f) => Math.min(1, t / .6, (len - t) / .6) * (sin(f, t) + sin(f * 1.004, t) + .3 * sin(f * 2, t)) * .4;
  const bass = (t, len, f) => Math.exp(-t * 1.6) * Math.min(1, t * 80, (len - t) * 30) * (sin(f, t) + .25 * sin(f * 2, t));
  const tick = (t, len) => Math.exp(-t * 90) * Math.sin(t * 52000 + Math.sin(t * 91000) * 3) * Math.min(1, (len - t) * 100);
  for (let b = 0; b < bars; b++) {
    const c = chords[b % chords.length], at = b * 4 * beat;
    if (m.pad) c.forEach(k => note(at, 4 * beat + .6, hz(k), m.pad * .16, pad));
    if (m.bass) for (const q of m.bouncy ? [0, 1, 2, 3] : [0, 2]) note(at + q * beat, beat * 1.9, hz(c[0] - 24 + (m.bouncy && q % 2 ? 7 : 0)), m.bass * .22, bass);
    if (m.pluck) for (let i = 0; i < 8; i++) { if (m.high && i % 4 === 3 && b % 2) continue; note(at + i * beat / 2, .9, hz(c[[0, 1, 2, 1, 2, 0, 1, 2][i]] + (i > 3 ? 12 : 0)), m.pluck * .13, pluck); }
    if (m.tick) for (let i = 0; i < 4; i++) note(at + (i + .5) * beat, .06, 0, m.tick * .08, tick);
  }
  let top = 0; for (const v of out) top = Math.max(top, Math.abs(v)); for (let i = 0; i < n; i++) out[i] *= .8 / top;
  return out;
}
const hiss = (len, open) => { let s = 7, y = 0; return t => { if (t === 0) { s = 7; y = 0; } s = (s * 16807) % 2147483647; const e = Math.sin(Math.PI * Math.min(1, t / len)); y += open(e) * (s / 1073741824 - 1 - y); return y * e * e * 2; }; };
export const EFFECTS = {
  swish: [.34, hiss(.34, e => .05 + .16 * e)],
  sparkle: [.9, t => [0, 1, 2, 3, 4].reduce((a, i) => a + (t > i * .07 ? Math.sin(2 * Math.PI * (1568 + i * 392) * (t - i * .07)) * Math.exp(-(t - i * .07) * 9) : 0), 0) * .35],
  thud: [.3, t => Math.sin(2 * Math.PI * (70 * t + 14 * Math.exp(-t * 28))) * Math.exp(-t * 14)],
  rise: [.7, t => Math.sin(2 * Math.PI * (330 * t + 260 * t * t)) * Math.sin(Math.PI * t / .7) ** 2 * .6],
  pop: [.12, t => Math.sin(2 * Math.PI * (380 * t + 2200 * t * t)) * Math.exp(-t * 30)],
  click: [.05, t => Math.sin(2 * Math.PI * 1800 * t) * Math.exp(-t * 120)],
  ding: [1, t => (Math.sin(2 * Math.PI * 1318 * t) + .4 * Math.sin(2 * Math.PI * 2637 * t)) * Math.exp(-t * 5)],
  chime: [1.3, t => [523, 659, 784].reduce((a, f, i) => a + (t > i * .11 ? Math.sin(2 * Math.PI * f * (t - i * .11)) * Math.exp(-(t - i * .11) * 4) : 0), 0) * .6],
  whoosh: [.5, (() => { let s = 7, y = 0; return t => { if (t === 0) { s = 7; y = 0; } s = (s * 16807) % 2147483647; const e = Math.sin(Math.PI * t / .5), k = .03 + .25 * e; y += k * (s / 1073741824 - 1 - y); return y * e * e * 2; }; })()],
};
export function makeEffect(id) { const [len, f] = EFFECTS[id], d = new Float32Array(Math.round(len * RATE)); for (let i = 0; i < d.length; i++) d[i] = f(i / RATE) * .45 * Math.min(1, (d.length - i) / 400); return d; }
const made = new Map();
export function buffer(kind, id) {
  const k = kind + id; if (made.has(k)) return made.get(k);
  const d = kind === 'tune' ? makeTune(id) : makeEffect(id), b = new AudioBuffer({ length: d.length, sampleRate: RATE, numberOfChannels: 1 }); b.copyToChannel(d, 0); made.set(k, b); return b;
}
