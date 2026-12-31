// The sound of a story: the place, the mood and what happens. Everything is made here from plain waves, so it is free to use, and the words and the pictures decide what is heard.
import { INSIDE } from './toon-sets.js';
const RATE = 48000, TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), hz = n => 440 * 2 ** ((n - 69) / 12);
const dice = s => () => (s = s * 16807 % 2147483647) / 2147483647, num = t => Math.round(t * RATE);
const noise = (n, seed) => { const r = dice(seed), d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = r() * 2 - 1; return d; };
// one filter for everything: kind, frequency, width. The frequency may change with time.
export function filter(x, kind, f, q = .7, gain = 0) {
  const y = new Float32Array(x.length); let a1, a2, b0, b1, b2, x1 = 0, x2 = 0, y1 = 0, y2 = 0; const moving = typeof f === 'function';
  const set = f => { const w = TAU * clamp(f, 10, 20000) / RATE, c = Math.cos(w), al = Math.sin(w) / (2 * q), A = 10 ** (gain / 40); let a0;
    if (kind === 'low') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else if (kind === 'high') { b1 = -(1 + c); b0 = b2 = -b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else if (kind === 'band') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
    b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0; };
  set(moving ? f(0) : f); for (let i = 0; i < x.length; i++) { if (moving && i % 64 === 0) set(f(i / RATE)); const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y;
}
const level = (x, top) => { let m = 1e-9; for (const v of x) m = Math.max(m, Math.abs(v)); const k = top / m; for (let i = 0; i < x.length; i++) x[i] *= k; return x; };
const rms = (x, want) => { let e = 0; for (const v of x) e += v * v; const k = want / Math.sqrt(e / x.length + 1e-12); for (let i = 0; i < x.length; i++) x[i] *= k; return x; };
// A room: four echoes that die away, then two that blur them.
function room(x, seconds, wet) {
  const out = new Float32Array(x.length); for (const [d, s] of [[.0297, 1], [.0371, .96], [.0411, 1.03], [.0437, .98]]) { const n = num(d), b = new Float32Array(n), k = 10 ** (-3 * d / (seconds * s)); let p = 0, soft = 0; for (let i = 0; i < x.length; i++) { const v = b[p]; soft += .45 * (v - soft); b[p] = x[i] + soft * k; p = (p + 1) % n; out[i] += v * .25; } }
  for (const d of [.005, .0017]) { const n = num(d), b = new Float32Array(n); let p = 0; for (let i = 0; i < out.length; i++) { const v = b[p], w = out[i] + v * -.7; out[i] = v + w * .7; b[p] = w; p = (p + 1) % n; } }
  for (let i = 0; i < x.length; i++) out[i] = x[i] * (1 - wet * .4) + out[i] * wet; return out;
}
// A piece that can go round for ever: its end melts into its beginning.
const loop = (seconds, make) => { const n = num(seconds), k = num(1.5), d = make(n + k), o = d.slice(0, n); for (let i = 0; i < k; i++) { const a = i / k; o[i] = d[i] * Math.sqrt(a) + d[n + i] * Math.sqrt(1 - a); } return o; };
const wave = (seconds, f) => { const d = new Float32Array(num(seconds)); for (let i = 0; i < d.length; i++) d[i] = f(i / RATE); return d; };
const add = (to, x, at, g = 1) => { let i = num(at); for (let k = 0; k < x.length; k++, i++) if (i >= 0 && i < to.length) to[i] += x[k] * g; return to; };

// ---------- what a place sounds like. Each is as loud as the others. ----------
const gust = (n, seed, lo, hi) => { const r = dice(seed), a = [r() * 6, r() * 6, r() * 6], sway = t => .5 + .28 * Math.sin(t * .41 + a[0]) + .22 * Math.sin(t * .93 + a[1]), x = filter(noise(n, seed + 1), 'band', t => lo + (hi - lo) * sway(t) ** 2, 1.4); for (let i = 0; i < n; i++) x[i] *= .25 + sway(i / RATE) ** 2; return x; };
const drops = (n, seed, per, f, len) => { const r = dice(seed), d = new Float32Array(n); for (let k = 0; k < n / RATE * per; k++) { const a = Math.floor(r() * n), q = f * (.6 + r() * .9), g = r() ** 2; for (let i = 0; i < num(len) && a + i < n; i++) d[a + i] += Math.sin(TAU * q * i / RATE) * Math.exp(-i / RATE / len * 5) * g; } return d; };
const crickets = (n, seed) => { const r = dice(seed), d = new Float32Array(n); for (let c = 0; c < 5; c++) { const f = 3900 + r() * 1300, every = .55 + r() * .8, off = r() * 2, g = .3 + r() * .7; for (let i = 0; i < n; i++) { const t = i / RATE + off, p = t % every; if (p < .17) { const q = p * 42 % 1; d[i] += Math.sin(TAU * f * t) * Math.sin(Math.PI * q) ** 2 * Math.sin(Math.PI * p / .17) * g; } } } return d; };
const chirps = (n, seed) => { const r = dice(seed), d = new Float32Array(n); let t = .4; while (t < n / RATE - 1) { const f = 2300 + r() * 1900, many = 1 + Math.floor(r() * 5), g = .25 + r() * .75, bend = (r() - .4) * 1500; for (let k = 0; k < many; k++) { const long = .06 + r() * .08; let ph = 0; for (let i = 0; i < num(long); i++) { const q = i / num(long); ph += TAU * (f + bend * q + 260 * Math.sin(q * 20)) / RATE; const at = num(t) + i; if (at < n) d[at] += Math.sin(ph) * Math.sin(Math.PI * q) * g; } t += long + .04 + r() * .06; } t += .5 + r() * 2.2; } return room(d, 1.1, .5); };
const babble = (n, seed) => { const d = new Float32Array(n); for (let v = 0; v < 6; v++) { const r = dice(seed + v * 31), f0 = 105 + r() * 110, x = new Float32Array(n); let ph = 0, on = 0, next = 0, want = 0; for (let i = 0; i < n; i++) { if (i >= next) { next = i + num(.09 + r() * .2); want = r() < .68 ? .4 + r() * .6 : 0; } on += (want - on) * .0009; ph = (ph + f0 * (1 + .08 * Math.sin(i / RATE * 2 + v)) / RATE) % 1; x[i] = (ph < .5 ? 1 - ph * 2 : 0) * on; } add(d, filter(filter(x, 'band', t => 520 + 260 * Math.sin(t * (4 + v)), 2), 'low', 1300), 0); } return d; };
const mixed = (...list) => { const d = new Float32Array(list[0][0].length); for (const [x, g] of list) { const q = rms(x, g); for (let i = 0; i < d.length; i++) d[i] += q[i]; } return d; };
export const BEDS = {
  rain: ['Rain', n => mixed([filter(filter(noise(n, 11), 'high', 900), 'low', 6500), .9], [filter(noise(n, 12), 'low', 420), .35], [drops(n, 13, 90, 2600, .02), .22])],
  rainin: ['Rain outside', n => mixed([filter(noise(n, 21), 'low', 620), .9], [drops(n, 22, 14, 900, .05), .2])],
  wind: ['Wind', n => mixed([gust(n, 31, 170, 620), .9], [gust(n, 37, 500, 1300), .28])],
  night: ['Night insects', n => mixed([crickets(n, 41), .8], [gust(n, 43, 140, 380), .5])],
  birds: ['Birds', n => mixed([chirps(n, 51), .7], [gust(n, 53, 200, 520), .45])],
  water: ['Water', n => mixed([gust(n, 61, 380, 900), .8], [drops(n, 62, 26, 620, .06), .3])],
  city: ['City', n => mixed([filter(noise(n, 71), 'low', 260), .9], [gust(n, 73, 300, 700), .3])],
  crowd: ['People talking', n => mixed([babble(n, 81), .9], [filter(noise(n, 87), 'low', 400), .3])],
  fire: ['Fire', n => mixed([filter(noise(n, 91), 'low', 340), .8], [drops(n, 92, 16, 1900, .008), .5])],
  old: ['Empty old house', n => mixed([gust(n, 95, 90, 260), .9], [gust(n, 97, 700, 1500), .12])],
};

// ---------- music for a mood: name, seconds per beat, chords of four beats, how it is played ----------
const M = (label, beat, chords, how) => [label, beat, chords, how];
export const MOODS = {
  calm: M('Calm', .78, [[57, 60, 64, 71], [53, 57, 60, 67], [48, 55, 64, 67], [55, 59, 62, 69]], { pad: .7, piano: [0, 2, 1, 3], bass: .5 }),
  sad: M('Sad', .95, [[50, 57, 62, 65], [46, 53, 58, 65], [53, 57, 60, 69], [45, 52, 61, 64]], { pad: .8, slow: [3, -1, 2, 1], bass: .55 }),
  tender: M('Tender', .82, [[53, 57, 60, 64], [55, 59, 62, 67], [52, 59, 64, 67], [57, 60, 64, 72]], { pad: .7, piano: [0, 1, 2, 3], bell: .3, bass: .5 }),
  happy: M('Happy', .42, [[60, 64, 67, 72], [65, 69, 72, 77], [67, 71, 74, 79], [60, 64, 67, 76]], { pad: .25, bounce: 1, bass: .7 }),
  wonder: M('Wonder', .72, [[60, 64, 71, 74], [62, 66, 69, 76], [57, 64, 67, 71], [65, 69, 72, 76]], { pad: .8, bell: .8, bass: .35 }),
  tense: M('Tense', .5, [[45, 52, 57, 60], [45, 52, 57, 60], [41, 53, 56, 60], [44, 52, 56, 59]], { pad: .6, pulse: 1, high: .35, bass: .6 }),
  scary: M('Scary', 1.05, [[38, 45, 50, 51], [38, 44, 50, 53], [37, 44, 49, 52], [38, 45, 50, 56]], { drone: 1, high: .6, far: 1 }),
  action: M('Action', .3, [[45, 52, 57, 60], [43, 50, 55, 58], [41, 48, 53, 57], [43, 50, 55, 59]], { pulse: 1, drum: 1, pad: .35, bass: .8 }),
};
function makeMood(id) {
  const [, beat, chords, m] = MOODS[id], bars = chords.length * (beat < .6 ? 2 : 1), n = num(bars * 4 * beat), out = new Float32Array(n), r = dice(id.length * 977 + 5);
  const note = (at, len, f, vol, shape) => { const a = num(at), k = num(len); for (let i = 0; i < k; i++) out[(a + i) % n] += shape(i / RATE, len, f) * vol; }, sin = (f, t) => Math.sin(TAU * f * t);
  const pad = (t, len, f) => Math.min(1, t / 1.1, (len - t) / 1.1) * (sin(f * .9985, t) + sin(f * 1.0015, t) + .42 * sin(f * 2.001, t) + .2 * sin(f * 3, t) + .08 * sin(f * 4.004, t)) * .4, bass = (t, len, f) => Math.exp(-t * 1.1) * Math.min(1, t * 60, (len - t) * 20) * (sin(f, t) + .5 * sin(f * 2, t) + .2 * sin(f * 3, t));
  const piano = (t, len, f) => Math.min(1, t * 260, (len - t) * 12) * [1, 2, 3, 4, 5, 6].reduce((a, h) => a + sin(f * h * (1 + .00035 * h * h), t) * Math.exp(-t * (1.1 + h * .75 + f / 900)) / h ** 1.35, 0), bell = (t, len, f) => Math.min(1, t * 400, (len - t) * 10) * (sin(f, t) * Math.exp(-t * 1.8) + .45 * sin(f * 2.76, t) * Math.exp(-t * 3.4) + .2 * sin(f * 5.4, t) * Math.exp(-t * 6));
  const pulse = (t, len, f) => Math.exp(-t * 9) * Math.min(1, t * 180, (len - t) * 60) * (sin(f, t) + .6 * sin(f * 2, t) + .3 * sin(f * 3, t)), shiver = (t, len, f) => Math.min(1, t / 1.6, (len - t) / 1.6) * (.62 + .38 * Math.sin(TAU * 6.3 * t)) * (sin(f, t) + .5 * sin(f * 1.0595, t) + .2 * sin(f * 2, t)), drum = t => Math.sin(TAU * (58 * t + 7 * (1 - Math.exp(-t * 26)))) * Math.exp(-t * 9);
  for (let b = 0; b < bars; b++) { const c = chords[b % chords.length], at = b * 4 * beat, long = 4 * beat;
    if (m.pad) c.forEach(k => note(at, long + 1, hz(k < 50 ? k + 12 : k), m.pad * .13, pad)); if (m.bass) { note(at, long * .95, hz(c[0] - (c[0] > 47 ? 12 : 0)), m.bass * .3, bass); }
    if (m.piano) for (let i = 0; i < 8; i++) if (!(b % 2 && i === 7)) note(at + i * beat / 2, 2.4, hz(c[m.piano[i % 4]] + (i > 3 ? 12 : 0) + (c[0] < 54 ? 12 : 0)), (i ? .13 : .19) * (.85 + r() * .3), piano);
    if (m.slow) m.slow.forEach((k, i) => { if (k >= 0) note(at + i * beat + (i ? .02 : 0), 3.4, hz(c[k] + 12), .24 * (.85 + r() * .3), piano); }); if (m.bell) [0, 1.5, 2.5].forEach((q, i) => { if (r() < .8) note(at + q * beat, 2.8, hz(c[(i * 2 + b) % 4] + 12), m.bell * .13, bell); });
    if (m.bounce) for (let i = 0; i < 8; i++) if (![3, 6].includes(i)) note(at + i * beat / 2, 1.1, hz(c[[0, 2, 1, 0, 3, 2, 0, 1][i]]), .16 * (.8 + r() * .4), piano); if (m.pulse) for (let i = 0; i < 8; i++) note(at + i * beat / 2, .34, hz(c[0] + (i === 5 ? 3 : i === 7 ? 2 : 0)), i % 4 ? .15 : .24, pulse);
    if (m.drum) for (const q of [0, 1.5, 2, 3.5]) note(at + q * beat, .5, 0, .34, drum); if (m.high) note(at, long + .8, hz(c[3] + 24), m.high * .045, shiver);
    if (m.drone) { for (const [k, g] of [[0, .3], [12, .26], [12.13, .2], [19, .1], [24.1, .06]]) note(at, long + 1.4, hz(c[0] + k), g, pad); note(at, long + 1.4, hz(c[3] + 12), .055, pad); } if (m.far) { note(at + beat * .5, 4, hz(c[b % 2 ? 3 : 1] + 24), .1, piano); if (b % 2) note(at + beat * 2.5, 4, hz(c[2] + 25), .075, piano); } }
  const twice = new Float32Array(n * 2); twice.set(out); twice.set(out, n); return rms(room(filter(twice, 'low', id === 'happy' || id === 'wonder' ? 7000 : 4200), 2.4, .5).slice(n), .1);
}

// ---------- things that happen ----------
const hit = (seconds, wet, len, f) => { const d = new Float32Array(num(seconds)); add(d, f(num(len)), 0); return room(d, seconds * .7, wet); };
const step = (seed, wood) => hit(.7, .3, .3, n => { const x = filter(noise(n, seed), 'band', wood ? 520 : 1500, 1), d = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / RATE; d[i] = Math.sin(TAU * (74 * t + 6 * (1 - Math.exp(-t * 50)))) * Math.exp(-t * 26) * .9 + x[i] * Math.exp(-t * 42) * 1.5; } return d; });
const creak = seed => { const r = dice(seed), long = 1 + r() * .5, d = new Float32Array(num(long + .9)), a = 24 + r() * 10, b = 44 + r() * 20; let ph = 0; for (let i = 0; i < num(long); i++) { const q = i / num(long), f = (a + (b - a) * Math.sin(Math.PI * q) ** 1.3) * (1 + .09 * Math.sin(q * 41 + seed)); const was = ph; ph = (ph + f / RATE) % 1; d[i] = (ph < was ? 1 : 0) * (.6 + r() * .4) * Math.sin(Math.PI * q) ** .5; } const x = filter(d, 'band', 1150, 6), y = filter(d, 'band', 640, 5), z = filter(d, 'band', 2300, 7); for (let i = 0; i < d.length; i++) d[i] = x[i] + y[i] * .9 + z[i] * .5; return room(d, 1.1, .5); };
export const HITS = {
  steps: ['Footsteps', () => { const d = new Float32Array(num(3)); [0, .62, 1.22, 1.85].forEach((t, i) => add(d, step(100 + i, true), t, 1 - i * .12)); return d; }],
  creak: ['Creaking door', () => creak(7)], knock: ['Knocking', () => { const d = new Float32Array(num(1.7)); [0, .27, .54].forEach((t, i) => add(d, step(200 + i, true), t, .8 + i * .1)); return d; }],
  tok: ['One knock', () => hit(1.6, .45, .4, n => { const x = filter(noise(n, 210), 'band', 760, 1.1), y = filter(noise(n, 211), 'band', 2400, 1.4); for (let i = 0; i < n; i++) { const t = i / RATE; x[i] = (x[i] * 2 * Math.exp(-t * 46) + y[i] * Math.exp(-t * 130) + Math.sin(TAU * (128 * t + 5 * (1 - Math.exp(-t * 60)))) * Math.exp(-t * 24) * 1.1 + Math.sin(TAU * 212 * t) * Math.exp(-t * 34) * .5); } return x; })],
  slam: ['Door slams', () => hit(2, .5, .5, n => { const x = filter(noise(n, 9), 'low', 900); for (let i = 0; i < n; i++) x[i] = x[i] * Math.exp(-i / RATE * 16) * 2.4 + Math.sin(TAU * 58 * i / RATE) * Math.exp(-i / RATE * 9); return x; })],
  ring: ['Phone rings', () => wave(2.6, t => { const p = t % 1.3; return p < .85 ? (Math.sin(TAU * 1180 * t) + .6 * Math.sin(TAU * 1480 * t) + .2 * Math.sin(TAU * 2360 * t)) * (.5 + .5 * Math.sign(Math.sin(TAU * 11 * t))) * Math.min(1, p * 60, (.85 - p) * 60) : 0; })],
  message: ['Message arrives', () => wave(1.1, t => [[0, 1318], [.13, 1760]].reduce((a, [q, f]) => a + (t > q ? Math.sin(TAU * f * (t - q)) * Math.exp(-(t - q) * 8) * Math.min(1, (t - q) * 300) : 0), 0))],
  whisper: ['Whisper', () => { const n = num(1.9), r = dice(77), a = filter(noise(n, 78), 'band', t => 1500 + 900 * Math.sin(t * 17), 3), b = filter(noise(n, 79), 'high', 4200); let g = 0, want = 0, next = 0; for (let i = 0; i < n; i++) { if (i >= next) { next = i + num(.06 + r() * .1); want = r() < .75 ? .4 + r() * .6 : .05; } g += (want - g) * .002; a[i] = (a[i] * 1.5 + b[i] * .35) * g * Math.sin(Math.PI * i / n) ** .6; } return room(a, 1.3, .6); }],
  heart: ['Heartbeat', () => { const d = new Float32Array(num(4)), b = wave(.32, t => Math.sin(TAU * (62 * t + 5 * (1 - Math.exp(-t * 30)))) * Math.exp(-t * 15) + .35 * Math.sin(TAU * 124 * t) * Math.exp(-t * 22)); for (let i = 0; i < 4; i++) { add(d, b, i * .98, .9); add(d, b, i * .98 + .26, .62); } return d; }],
  thunder: ['Thunder', () => { const n = num(4.6), r = dice(303), x = filter(noise(n, 301), 'low', t => 1500 * Math.exp(-t * 2.6) + 110); let g = 0, w = 1; for (let i = 0; i < n; i++) { const t = i / RATE; if (i % 4000 === 0) w = .45 + r() * .55; g += (w - g) * .0008; x[i] *= g * Math.min(1, t * 26) * Math.exp(-t * .85) * Math.min(1, (4.6 - t) * 2) * 2; } return x; }],
  boom: ['Deep boom', () => room(wave(3.2, t => (Math.sin(TAU * (44 * t + 9 * (1 - Math.exp(-t * 9)))) + .45 * Math.sin(TAU * (88 * t + 12 * (1 - Math.exp(-t * 9)))) + .16 * Math.sin(TAU * 131 * t)) * Math.exp(-t * 1.7) * Math.min(1, t * 200)), 2, .4)],
  sting: ['Sudden fright', () => room(wave(2.7, t => [[293.7, 1], [311.1, 1], [415.3, .8], [622.3, .5], [880, .22]].reduce((a, [f, g]) => a + g * Math.sin(TAU * f * (1 + .003 * Math.sin(TAU * 6 * t)) * t), 0) * (t < .55 ? (t / .55) ** 2.4 : Math.exp(-(t - .55) * 3.4)) * .3), 1.8, .6)],
  out: ['Lights go out', () => room(wave(1.9, t => (Math.sin(TAU * (210 * t - 62 * t * t)) + .4 * Math.sin(TAU * (420 * t - 124 * t * t))) * Math.exp(-t * 2.6) * Math.min(1, t * 90) * (t < 1.65 ? 1 : (1.9 - t) * 4)), 1.4, .4)],
  shimmer: ['Magic', () => room(wave(2.4, t => [0, 1, 2, 3, 4, 5, 6].reduce((a, i) => { const q = t - i * .09; return a + (q > 0 ? Math.sin(TAU * hz([84, 87, 91, 94, 96, 99, 103][i]) * q) * Math.exp(-q * 4) : 0); }, 0) * .3), 1.8, .6)],
  page: ['Page turns', () => { const n = num(.75), x = filter(noise(n, 401), 'band', t => 2200 + 3000 * t, .8), r = dice(402); let g = 0, w = 0; for (let i = 0; i < n; i++) { if (i % 700 === 0) w = r(); g += (w - g) * .01; x[i] *= g * Math.sin(Math.PI * i / n) ** 1.4; } return x; }],
  glass: ['Glass breaks', () => { const d = new Float32Array(num(1.8)), r = dice(501); for (let k = 0; k < 40; k++) { const f = 2100 + r() * 5200, a = r() ** 2 * .7, g = r() * (1 - a); add(d, wave(.35, t => Math.sin(TAU * f * t) * Math.exp(-t * (14 + r() * .1))), a, g); } return room(d, 1, .4); }],
  bell: ['Bell', () => wave(3.4, t => [[1, 1, 1.1], [2, .5, 1.6], [2.76, .5, 2.2], [5.4, .22, 4], [.5, .4, .9]].reduce((a, [h, g, d]) => a + g * Math.sin(TAU * 520 * h * t) * Math.exp(-t * d), 0) * Math.min(1, t * 500, (3.4 - t) * 4))],
  owl: ['Owl', () => room(wave(2.2, t => [[0, .28], [.5, .16], [.74, .5]].reduce((a, [s, l]) => { const q = t - s; return a + (q > 0 && q < l ? Math.sin(TAU * (372 - 28 * q / l) * q) * Math.sin(Math.PI * q / l) : 0); }, 0)), 1.6, .6)],
  gust: ['Gust of wind', () => { const n = num(2.8), x = filter(noise(n, 601), 'band', t => 220 + 900 * Math.sin(Math.PI * t / 2.8) ** 2, 1.6); for (let i = 0; i < n; i++) x[i] *= Math.sin(Math.PI * i / n) ** 1.6; return x; }],
};
export const MOOD_NAMES = Object.keys(MOODS), HIT_NAMES = Object.keys(HITS);
export function makeFoley(kind, id) { return kind === 'bed' ? rms(loop(12, BEDS[id][1]), .1) : kind === 'mood' ? makeMood(id) : level(HITS[id][1](), .5); }
const made = new Map();
export function foley(kind, id) { const k = kind + id; if (!made.has(k)) { const d = makeFoley(kind, id), b = new AudioBuffer({ length: d.length, sampleRate: RATE, numberOfChannels: 1 }); b.copyToChannel(d, 0); made.set(k, b); } return made.get(k); }

// ---------- which of them, and when ----------
const nfc = s => s.normalize('NFC'), W = s => new RegExp(nfc(s), 'giu');
const SAID = [ // the words that make a sound, the sound, how loud, only in a frightening story
  ['thunder', W('বজ্রপাত|বিদ্যুৎ চমক|বাজ পড়|\\bthunder|\\blightning'), .8], ['ring', W('(ফোন|মোবাইল|নম্বর)[^।!?.]{0,40}(কল এলো|কল এল|বেজে|বাজতে|বাজল)|phone (rang|rings|is ringing)'), .32], ['message', W('মেসেজ (এলো|এল|আসে|আসল)|message (arrived|came)'), .4], ['message', W('ফোনে[^।!?.]{0,30}ভেসে উঠল'), .4],
  ['knock', W('কড়া নাড়|টোকা (দি|পড়)|ঠক ?ঠক|\\bknock'), .7], ['slam', W('দরজা[^।!?.]{0,30}(বন্ধ হয়ে গেল|আছড়ে)|পরেই দরজা বন্ধ|হুড়কো[^।!?.]{0,16}(দিলেন|নামল)|door slammed'), .7], ['creak', W('(দরজা|আলমারি|বাক্স|সিন্দুক|গেট)[^।!?.]{0,40}(খুলে গেল|খুলল|খুলতেই|খোলা ছিল|ফেলেছিল)|(door|gate|box) [^.!?]{0,20}open'), .5], ['creak', W('মেঝে থেকে[^।!?.]{0,20}শব্দ|floor creak'), .55],
  ['steps', W('পায়ের (শব্দ|আওয়াজ)|পদক্ষেপ|সিঁড়ি বেয়ে|footsteps|(up|down) the stairs'), .6], ['steps', W('ভেতরে (ঢুকল|ঢুকলেন)|walked in'), .45], ['whisper', W('ফিসফিস|\\bwhisper'), .38], ['out', W('(আলো|হারিকেন|হারিকেনটা|বাতি|বাতিটা)[^।!?.]{0,16}(নিভে|নিবে)|lights? went out'), .6], ['boom', W('(সবকিছু|চারদিক|সব)[^।!?.]{0,14}অন্ধকার হয়ে'), .8],
  ['page', W('(ডায়েরি|ডায়েরিটা|বই|বইটা|চিঠি|চিঠিটা)[^।!?.]{0,14}(খুলল|খুলে|পড়তে)|পাতা (উল্ট|ওল্ট)|opened the (book|letter|diary)|turned the page'), .4], ['shimmer', W('জাদু|আয়নাটা কেঁপে|\\bmagic'), .32], ['glass', W('(কাচ|কাঁচ|আয়না|গ্লাস)[^।!?.]{0,16}ভেঙে|glass (broke|shattered)'), .45], ['bell', W('ঘণ্টা বাজ|ঘন্টা বাজ|\\bbell r[ai]ng'), .4], ['owl', W('পেঁচা|\\bowl\\b'), .4], ['gust', W('দমকা (হাওয়া|বাতাস)|ঝড় উঠ|gust of wind'), .5],
  ['heart', W('বুক (ধড়ফড়|কাঁপ|ধুকপুক)|ভয়ে কেঁপে|কাঁপা গলায়|heart (was )?(pounding|beating)'), .6, true], ['sting', W('চিৎকার|\\bscream'), .55, true], ['boom', W('হঠাৎ|ঠিক তখনই|\\bsuddenly'), .55, true],
];
const FEEL = { cry: 'sad', sad: 'sad', tired: 'sad', afraid: 'scary', shocked: 'tense', angry: 'tense', love: 'tender', happy: 'happy', laugh: 'happy', proud: 'happy' };
const OLD = /^(mansion|haunted|oldhall|gallery|darkroom|cellar|graveyard|tindark)$/, WET = /^(river|sea|pond|ghat|boat|haor|tinhouse|tinflood)/, BUSY = /^(city|market|station|street|road|bus)/, FOLK = /^(teastall|market|school|classroom|wedding|station)/;
const night = s => /night|moonless|dream/.test(s.time);
export function bedsOf(shot, wet) {
  const inside = INSIDE.has(shot.set), rain = shot.air === 'rain' || shot.time === 'storm', b = []; if (/^(void|sky|space)$/.test(shot.set)) return b;
  if (rain || wet) b.push([inside ? 'rainin' : 'rain', 1]); else if (OLD.test(shot.set)) { b.push([inside ? 'old' : 'wind', .9]); if (!inside && night(shot)) b.push(['night', .35]); } else if (!inside) b.push(WET.test(shot.set) ? ['water', .8] : BUSY.test(shot.set) ? ['city', .8] : night(shot) ? ['night', .8] : ['birds', .6]);
  if (FOLK.test(shot.set) && !OLD.test(shot.set)) b.push(['crowd', .13]); return b;
}
// Lightning is a matter of the clock, so the flash in the picture and the thunder always belong together.
export const flashAt = t => { const k = Math.floor(t / 9), x = Math.sin(k * 12.9898 + 3.1) * 43758.5453, at = k * 9 + 1.5 + (x - Math.floor(x)) * 5.5; return t - at; };
export const stormy = s => !INSIDE.has(s.set) && (s.time === 'storm' || s.air === 'rain' && night(s));
export function score(timeline, film) {
  const beds = [], music = [], hits = []; if (!film?.shots?.length) return { beds, music, hits };
  const by = new Map(film.shots.map(s => [s.id, s])), seen = [], text = timeline.scenes.map(s => s.speech || '').join(' ');
  for (const s of timeline.scenes) if (s.visual?.type === 'shots') s.visual.items.forEach((it, k, all) => { const shot = by.get(it.text); if (shot) seen.push({ shot, a: s.start + (k ? s.reveals[k] : 0), b: k + 1 < all.length ? s.start + s.reveals[k + 1] : s.end, scene: s }); });
  const dark = seen.filter(x => night(x.shot) || x.shot.who.some(w => /afraid|shocked/.test(w.feel))).length / Math.max(1, seen.length), scary = seen.some(x => x.shot.mood === 'scary') || dark > .3 && (nfc(text).match(W('ভয়|ভূত|আতঙ্ক|রহস্য|অন্ধকার|ghost|afraid|haunted|mystery')) || []).length >= 3;
  // the place
  let rained = -99; const lay = (list, key, a, b, level) => { const p = list.findLast(q => q.name === key); if (p && a - p.b < 2.6 && Math.abs(p.level - level) < .01) p.b = b; else list.push({ name: key, a, b, level }); };
  for (const x of seen) { if (x.shot.air === 'rain' || x.shot.time === 'storm') rained = x.b; if (/পাখি[^।]{0,24}ডাক|কিচিরমিচির|birds? (sang|singing|chirp)/i.test(nfc(x.scene.speech || '')) && !night(x.shot)) lay(beds, 'birds', x.a, x.b, .6); else for (const [name, g] of bedsOf(x.shot, x.a - rained < 9 && INSIDE.has(x.shot.set) && night(x.shot) && x.shot.set !== 'tinopen')) lay(beds, name, x.a, x.b, g); }
  // the mood: one for a whole scene, and never a change for only a few seconds
  const plain = scary ? 'scary' : 'calm', moods = []; for (const s of timeline.scenes) { const n = {}; for (const x of seen) if (x.scene === s) { const f = x.shot.mood || FEEL[x.shot.who[0]?.feel] || '', m = scary && !x.shot.mood ? { sad: 'sad', '': night(x.shot) ? 'scary' : 'tense', scary: 'scary' }[f] || 'tense' : f || moods.at(-1)?.name || plain; n[m] = (n[m] || 0) + (x.b - x.a) * (/cry|sad/.test(x.shot.who[0]?.feel) || x.shot.mood ? 2.5 : 1); } const m = Object.entries(n).sort((p, q) => q[1] - p[1])[0]?.[0]; if (!m) continue; const p = moods.at(-1); if (p && p.name === m) p.b = s.end; else moods.push({ name: m, a: s.start, b: s.end }); }
  const enough = m => m.b - m.a >= (/sad|scary|tender/.test(m.name) ? 4 : 8); // a sorrow is never covered by a happy tune
  for (const m of moods) { const p = music.at(-1); if (p && (p.name === m.name || !enough(m))) p.b = m.b; else if (p && !enough(p)) { p.name = m.name; p.b = m.b; const q = music.at(-2); if (q?.name === p.name) { q.b = p.b; music.pop(); } } else music.push({ ...m, level: 1 }); }
  // what happens
  const hush = timeline.scenes.filter(s => s.take?.knocks).map(s => [s.start + (s.lead || 0) - .12, s.start + (s.lead || 0) + s.take.words.at(-1).end + .5]);
  const last = {}, put = (name, t, level, gap = 7) => { if (hush.some(([a, b]) => t > a - 1.2 && t < b)) return; const near = hits.some(h => Math.abs(h.t - t) < (h.name === name ? gap : 1.4)); if (!near && t < timeline.duration - .3) hits.push({ name, t: Math.max(0, t), level }); };
  for (const x of seen) { (x.shot.sound || []).forEach(n => put(n, x.a + .15, .5)); if (stormy(x.shot)) for (let k = Math.floor(x.a / 9); k <= x.b / 9; k++) { const at = k * 9 - flashAt(k * 9); if (at >= x.a && at < x.b - .3) put('thunder', at + .45, .5); } }
  for (const s of timeline.scenes) { const words = s.take?.words || []; let all = '', at = []; for (const w of words) { at.push(all.length); all += nfc(w.text) + ' '; } for (const [name, rule, g, only] of SAID) { if (only && !scary) continue; for (const m of all.matchAll(rule)) { if (name === 'knock' && hush.some(([a]) => a > s.start && a < s.end + 1.5)) continue; const end = m.index + m[0].length - 1, k = at.findLastIndex(p => p <= (/^(boom|sting|steps)$/.test(name) ? m.index : end)), w = words[k]; if (w) put(name, s.start + (s.lead || 0) + (/^(boom|sting|steps)$/.test(name) ? w.start : w.end - .1), g, name === 'boom' ? 13 : 7); } } }
  if (scary) for (const x of seen) if (x.shot.cam === 'close' && x.shot.who[0]?.feel === 'afraid' && x.a - (last.heart ?? -30) > 22) { last.heart = x.a; put('heart', x.a, .5, 14); }
  for (const s of timeline.scenes) if (s.take?.knocks) for (const w of s.take.words) hits.push({ name: 'tok', t: s.start + (s.lead || 0) + w.start, level: 1.7 });
  hits.sort((a, b) => a.t - b.t); return { beds, music, hits, hush, scary };
}
