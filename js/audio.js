import { alignWords, spreadWords, guessSeconds } from './script.js';
import { buffer as effect } from './music.js';
import { foley, filter } from './foley.js';
export const RATE = 48000, FPS = 60; // FPS here is the loudness sampling rate used for lip-sync
let ctx;
export const audioContext = () => ctx ??= new AudioContext({ sampleRate: RATE });
export const decode = bytes => new OfflineAudioContext(1, 1, RATE).decodeAudioData(bytes);
export const fromBase64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;

export function loudness(buffer) {
  const d = buffer.getChannelData(0), hop = buffer.sampleRate / FPS, n = Math.ceil(d.length / hop), out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0, a = Math.floor(i * hop), b = Math.min(d.length, Math.floor((i + 1) * hop));
    for (let j = a; j < b; j++) s += d[j] * d[j];
    out[i] = Math.sqrt(s / Math.max(1, b - a));
  }
  const top = [...out].sort((a, b) => a - b)[Math.floor(n * .95)] || 1e-4;
  for (let i = 0; i < n; i++) out[i] = Math.min(1, out[i] / Math.max(top, .004));
  return out;
}
// How good a recording is: `floor` is how far the quiet moments are below the speech, in decibels, and `cut` the share of samples that hit the top.
export function soundCheck(buffer) {
  const d = buffer.getChannelData(0), hop = Math.round(buffer.sampleRate * .02), e = []; let top = 0, cut = 0, run = 0; for (const v of d) top = Math.max(top, Math.abs(v));
  for (let i = 0; i + hop <= d.length; i += hop) { let s = 0; for (let j = i; j < i + hop; j++) s += d[j] * d[j]; e.push(Math.sqrt(s / hop)); }
  if (top > .5) for (const v of d) { if (Math.abs(v) > top * .992) { if (++run >= 4) cut += run === 4 ? 4 : 1; } else run = 0; }
  e.sort((a, b) => a - b); const at = q => (e[Math.floor(e.length * q)] || 0) + 1e-6; return { floor: 20 * Math.log10(at(.08) / at(.92)), cut: cut / Math.max(1, d.length) };
}
// Parts of the sound that are speech, as [start, end] seconds.
export function speechSpans(env, gap = .18) {
  const spans = [];
  for (let i = 0; i < env.length; i++) if (env[i] > .1) {
    const t = i / FPS, last = spans.at(-1);
    if (last && t - last[1] < gap) last[1] = t + 1 / FPS; else spans.push([t, t + 1 / FPS]);
  }
  const good = spans.filter(([a, b]) => b - a > .05);
  return good.length ? good : [[0, env.length / FPS]];
}
// How hissy each moment is, 0 to 1. Sounds like স, শ and s are made with nearly closed teeth, however loud they are.
export function hissing(buffer) {
  const d = buffer.getChannelData(0), hop = buffer.sampleRate / FPS, n = Math.ceil(d.length / hop), out = new Float32Array(n);
  for (let i = 0; i < n; i++) { let e = 1e-9, h = 0; const a = Math.max(1, Math.floor(i * hop)), b = Math.min(d.length, Math.floor((i + 1) * hop)); for (let j = a; j < b; j++) { e += d[j] * d[j]; h += (d[j] - d[j - 1]) ** 2; } out[i] = Math.min(1, Math.max(0, (h / e - .12) / .5)); }
  return out;
}
export function makeTake(text, buffer, spoken = [], say) {
  const env = loudness(buffer), spans = speechSpans(env);
  return { buffer, env, hiss: hissing(buffer), words: spoken.length ? alignWords(text, spoken, spans, say) : spreadWords(text, spans), exact: spoken.length > 0, duration: buffer.duration };
}
export function silentTake(text) {
  const duration = text ? guessSeconds(text) : 2.5;
  return { buffer: null, env: null, words: text ? spreadWords(text, [[.1, duration - .1]]) : [], exact: false, duration };
}
// A line that is only knocking (ঠক। ঠক। ঠক।) is not read aloud: one second of silence, and then the knocks themselves are heard.
export const KNOCKS = /^(?:["“]?(?:ঠক|খট|knock)["”]?[\s।.!,…-]*)+$/i; const knocks = new Map();
export function knockTake(text) {
  if (!knocks.has(text)) { const list = text.split(/\s+/).filter(Boolean), words = list.map((t, i) => ({ text: t, start: 1 + i * .66, end: 1.42 + i * .66 })); knocks.set(text, { buffer: null, env: null, words, exact: true, knocks: true, duration: words.at(-1).end + .75 }); } return knocks.get(text);
}
export function slice(buffer, a, b) {
  const x = Math.max(0, Math.floor(a * buffer.sampleRate)), y = Math.min(buffer.length, Math.ceil(b * buffer.sampleRate));
  const out = new AudioBuffer({ length: Math.max(1, y - x), sampleRate: buffer.sampleRate, numberOfChannels: 1 });
  out.copyToChannel(buffer.getChannelData(0).subarray(x, y), 0);
  const d = out.getChannelData(0), n = Math.min(d.length >> 1, Math.round(buffer.sampleRate * .006)); for (let i = 0; i < n; i++) { d[i] *= i / n; d[d.length - 1 - i] *= i / n; } // a cut in the middle of a sound would click
  if (buffer.raw) out.raw = slice(buffer.raw, a, b); return out;
}
// One long recording -> one piece per scene, cut at the pauses that fit the script best.
export function splitRecording(buffer, texts) {
  const c = splitTimes(buffer, texts); return c && texts.map((_, s) => slice(buffer, c[s], c[s + 1]));
}
export function splitTimes(buffer, texts) {
  const spans = speechSpans(loudness(buffer), .22), n = texts.length;
  if (n === 1) return [Math.max(0, spans[0][0] - .1), spans.at(-1)[1] + .15];
  const cuts = spans.slice(1).map(([a], i) => ({ t: (a + spans[i][1]) / 2, gap: a - spans[i][1] }));
  if (cuts.length < n - 1) return null;
  const begin = spans[0][0], end = spans.at(-1)[1], guess = texts.map(guessSeconds), k = (end - begin) / guess.reduce((a, b) => a + b, 0);
  const pts = [{ t: begin, gap: 0 }, ...cuts, { t: end, gap: 0 }];
  let best = pts.map((_, i) => i ? [Infinity] : [0]); const back = [];
  for (let s = 0; s < n; s++) {
    const next = pts.map(() => [Infinity]); back[s] = [];
    for (let j = s + 1; j < pts.length; j++) for (let i = s; i < j; i++) {
      const want = guess[s] * k, off = (pts[j].t - pts[i].t - want) / want;
      const cost = best[i][0] + off * off * 4 - Math.min(1.2, pts[j].gap);
      if (cost < next[j][0]) { next[j] = [cost]; back[s][j] = i; }
    }
    best = next;
  }
  const at = [pts.length - 1]; for (let s = n - 1; s >= 0; s--) at.unshift(back[s][at[0]]);
  return at.map((i, s) => pts[i].t + (s ? s === n ? .15 : 0 : -.1));
}

const at = s => Math.round((s.start + s.lead) * RATE) / RATE; // on a whole sample, so pieces join without clicks
// How loud the music is over the whole video: fades at both ends, and lower while someone speaks.
export function musicCurve(timeline, level, duck, share = .35) {
  const D = timeline.duration, pts = [], low = duck ? level * share : level, talk = [];
  if (duck) for (const s of timeline.scenes) for (const l of s.lines) { const a = at(s) + l.start - .25, b = at(s) + l.end + .35; if (talk.length && a - talk.at(-1)[1] < .9) talk.at(-1)[1] = b; else talk.push([a, b]); }
  const loud = t => { let v = level; for (const [a, b] of talk) { if (t >= a && t <= b) v = low; else if (t > a - .3 && t < a) v = level + (low - level) * (t - a + .3) / .3; else if (t > b && t < b + .5) v = Math.min(v, low + (level - low) * (t - b) / .5); } return v * Math.max(0, Math.min(1, t, (D - t) / 1.5)); };
  const marks = new Set([0, 1, D - 1.5, D]); for (const [a, b] of talk) for (const t of [a - .3, a, b, b + .5]) if (t > 0 && t < D) marks.add(t);
  for (const t of [...marks].sort((a, b) => a - b)) if (t >= 0) pts.push([t, loud(t)]);
  return pts;
}
const curveAt = (pts, t) => { const i = pts.findIndex(p => p[0] >= t); if (i <= 0) return pts[i < 0 ? pts.length - 1 : 0][1]; const [a, x] = pts[i - 1], [b, y] = pts[i]; return b === a ? y : x + (y - x) * (t - a) / (b - a); };
let bend; const ceiling = () => bend ??= Float32Array.from({ length: 8193 }, (_, i) => { const x = (i - 4096) / 2048, a = Math.abs(x); return a <= .8 ? x : Math.sign(x) * (.8 + .18 * Math.tanh((a - .8) / .18)); });
// Brings each voice to about the same loudness, so a quiet recording and an AI voice sit together.
export function evenGain(take) {
  if (take.gain) return take.gain; const d = take.buffer.getChannelData(0); let sum = 0, n = 0, top = 1e-4; const win = Math.floor(take.buffer.sampleRate * .05);
  for (let i = 0; i < d.length; i += win) { let e = 0, m = Math.min(d.length, i + win); for (let j = i; j < m; j++) { const v = d[j]; e += v * v; top = Math.max(top, Math.abs(v)); } e /= m - i; if (e > 1e-5) { sum += e; n++; } }
  return take.gain = n ? Math.max(.35, Math.min(4, .115 / Math.sqrt(sum / n), .92 / top)) : 1;
}
// The voice made clear and close, the way a radio studio does it: no rumble, less mud, open consonants, soft words lifted and loud ones held.
const clears = new WeakMap(); // kept apart: a take travels to the export worker, a sound cannot
export function polish(take) {
  const old = clears.get(take.buffer); if (old) return old; const rate = take.buffer.sampleRate, k = 48000 / rate, src = take.buffer.numberOfChannels > 1 ? mixed(take.buffer) : take.buffer.getChannelData(0);
  let x = filter(src, 'high', 78 * k); x = filter(x, 'peak', 270 * k, .9, -2.2); x = filter(x, 'peak', 3300 * k, .8, 2.8); x = filter(x, 'peak', 7600 * k, .7, 1.8);
  let e = 0, n = 0; const win = Math.floor(rate * .05); for (let i = 0; i < x.length; i += win) { let q = 0, m = Math.min(x.length, i + win); for (let j = i; j < m; j++) q += x[j] * x[j]; q /= m - i; if (q > 1e-5) { e += q; n++; } }
  const mean = Math.sqrt(e / Math.max(1, n)) || .1, up = Math.exp(-1 / (rate * .006)), down = Math.exp(-1 / (rate * .14)); let env = 0; for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]) * 1.6; env = v > env ? up * env + (1 - up) * v : down * env + (1 - down) * v; const r = env / mean; if (r > 1) x[i] *= r ** -.5; }
  let sum = 0; n = 0; for (let i = 0; i < x.length; i += win) { let q = 0, m = Math.min(x.length, i + win); for (let j = i; j < m; j++) q += x[j] * x[j]; q /= m - i; if (q > 1e-5) { sum += q; n++; } } const g = Math.min(6, .15 / Math.sqrt(sum / Math.max(1, n) || 1));
  for (let i = 0; i < x.length; i++) { const v = x[i] * g, a = Math.abs(v); x[i] = a <= .6 ? v : Math.sign(v) * (.6 + .32 * Math.tanh((a - .6) / .32)); }
  const b = new AudioBuffer({ length: x.length, sampleRate: rate, numberOfChannels: 1 }); b.copyToChannel(x, 0); clears.set(take.buffer, b); return b;
}
const mixed = b => { const o = new Float32Array(b.length); for (let c = 0; c < b.numberOfChannels; c++) b.getChannelData(c).forEach((v, i) => { o[i] += v / b.numberOfChannels; }); return o; };
// Puts every voice, effect and the music on a sound context, starting `from` seconds into the video.
export function schedule(ctx, out, timeline, { music = null, level = .1, duck = true, volume = 1, effects = 1, even = false, polished = false, story = null, storyLevel = 1, open = false, tail = null } = {}, from = 0, to = timeline.duration, clock = 0) {
  // A soft ceiling: quiet sound passes unchanged, loud peaks bend instead of crackling. It has no memory, so pieces still join exactly.
  if (!open) {
  const half = ctx.createGain(), soft = ctx.createWaveShaper(); half.gain.value = .5; soft.curve = ceiling(); half.connect(soft).connect(out); out = half; }
  const nodes = [], voice = ctx.createGain(); voice.gain.value = volume; voice.connect(out);
  const put = (buffer, a, dest) => { if (a >= to || a + buffer.duration <= from) return; const n = ctx.createBufferSource(); n.buffer = buffer; n.connect(dest); n.start(clock + Math.max(0, a - from), Math.max(0, from - a)); nodes.push(n); };
  for (const s of timeline.scenes) if (s.take.buffer) { let to = voice; const b = polished ? polish(s.take) : s.take.buffer; if (even && !polished) { to = ctx.createGain(); to.gain.value = evenGain(s.take); to.connect(voice); } put(b, at(s), to); }
  if (tail?.buffer) put(tail.buffer, Math.round(timeline.duration * RATE) / RATE, out); // the person's own ending video
  for (const s of timeline.sounds || []) { const v = ctx.createGain(); v.gain.value = (s.level ?? 1) * effects; v.connect(out); put(effect('sound', s.name), Math.round(s.t * RATE) / RATE, v); }
  if (music && level > 0) {
    const n = ctx.createBufferSource(), g = ctx.createGain(), pts = musicCurve(timeline, level, duck); n.buffer = music; n.loop = true;
    g.gain.setValueAtTime(curveAt(pts, from), clock); for (const [t, v] of pts) if (t > from && t < to) g.gain.linearRampToValueAtTime(v, clock + t - from); g.gain.linearRampToValueAtTime(curveAt(pts, to), clock + to - from);
    n.connect(g).connect(out); n.start(clock, from % music.duration); nodes.push(n);
  }
  if (story && storyLevel > 0) { // the place and the mood lie under the voice, and step back while someone speaks
    const still = t => (story.hush || []).reduce((v, [a, b]) => Math.min(v, t < a ? Math.min(1, (a - t) / .35) : t < b ? 0 : Math.min(1, (t - b) / .7)), 1), hushed = (story.hush || []).flatMap(([a, b]) => [a - .35, a, b, b + .7]);
    const under = (kind, list, base, low, fade) => { for (const q of list) { const a = Math.max(0, q.a - fade / 2), b = Math.min(timeline.duration, q.b + fade / 2); if (a >= to || b <= from) continue; const curve = musicCurve(timeline, base * (q.level ?? 1) * storyLevel, true, low), shape = t => curveAt(curve, t) * Math.max(0, Math.min(1, (t - a) / fade || 0, (b - t) / fade || 0)) * still(t), marks = [from, to, ...hushed, a, a + fade, b - fade, b, ...curve.map(p => p[0])].filter(t => t >= Math.max(from, a) && t <= Math.min(to, b)).sort((x, y) => x - y);
      const buf = foley(kind, q.name), n = ctx.createBufferSource(), g = ctx.createGain(), start = Math.max(from, a), end = Math.min(to, b); n.buffer = buf; n.loop = true; g.gain.setValueAtTime(shape(start), clock + start - from); for (const t of marks) if (t > start && t < end) g.gain.linearRampToValueAtTime(shape(t), clock + t - from); g.gain.linearRampToValueAtTime(shape(end), clock + end - from); n.connect(g).connect(out); n.start(clock + start - from, start % buf.duration); n.stop(clock + end - from); nodes.push(n); } };
    under('bed', story.beds, .32, .3, 1.2); under('mood', story.music, .42, .3, 2.4);
    for (const h of story.hits) { const v = ctx.createGain(); v.gain.value = h.level * storyLevel * .5; v.connect(out); put(foley('hit', h.name), Math.round(h.t * RATE) / RATE, v); }
  }
  return nodes;
}
// A piece of the finished sound. Exports ask for a few seconds at a time, so long videos do not fill the memory.
export function mixdown(timeline, sound, from = 0, to = timeline.duration) {
  const off = new OfflineAudioContext(2, Math.max(1, Math.round((to - from) * RATE)), RATE);
  schedule(off, off.destination, timeline, sound, from, to);
  return off.startRendering();
}

export function toWav(buffer) {
  const d = buffer.getChannelData(0), v = new DataView(new ArrayBuffer(44 + d.length * 2));
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + d.length * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, buffer.sampleRate, true); v.setUint32(28, buffer.sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, d.length * 2, true);
  for (let i = 0; i < d.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true);
  return new Blob([v], { type: 'audio/wav' });
}

export async function startRecording() {
  if (!navigator.mediaDevices) throw new Error('The microphone needs localhost or the https link from “--phone”.');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true, channelCount: 1, sampleRate: RATE } }); // Kothachitro cleans the sound itself, with less harm to the voice
  const rec = new MediaRecorder(stream, { audioBitsPerSecond: 192000 }), parts = [];
  rec.ondataavailable = e => parts.push(e.data);
  rec.start();
  return () => new Promise(done => {
    rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); done(new Blob(parts, { type: rec.mimeType })); };
    rec.stop();
  });
}
