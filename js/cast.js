// A voice for everyone in a story cartoon. What stands between quotation marks is said by the person the plan names,
// and heard the way the plan says: behind a door, over a phone, from far away. Everything here is free and made on this computer.
import * as A from './audio.js';
import { filter } from './foley.js';
import { tokens, isBangla } from './script.js';
const clampV = v => Math.max(-1, Math.min(1, v));
/** The words of a scene in runs: told, or said between quotation marks. null when the marks do not close. */
export function runsOf(speech) {
  const runs = []; let open = false; tokens(speech).forEach((t, i) => { const was = open; let opened = false; for (const c of t) if (c === '“' || c === '«') { open = true; opened = true; } else if (c === '”' || c === '»') open = false; else if (c === '"') { open = !open; if (open) opened = true; } const said = was || opened, last = runs.at(-1); if (last && last.said === said && !(said && opened)) last.to = i + 1; else runs.push({ said, from: i, to: i + 1 }); });
  return open ? null : runs;
}
const free = (list, k) => list.filter(v => v in k), MEN = /^(man|oldman|teenboy|boy)$/, KID = /^(boy|girl)$/;
// How each kind of person sounds next to the plain voice: pitch in Hz, speed in %.
const TONE = { man: [-2, 0], woman: [0, 0], oldman: [-16, -16], oldwoman: [-14, -16], teenboy: [12, 4], teengirl: [14, 4], boy: [34, 6], girl: [38, 6] };
/** The voice of one person. `k` are the voices this copy has. The same person always gets the same one. */
export function voiceOf(person, people, narrator, bangla, k) {
  if (person.voice && person.voice in k) return { voice: person.voice, pitch: 0, rate: 0 };
  const him = MEN.test(person.kind), away = /^offline-/.test(narrator), sets = bangla ? { on: him && !KID.test(person.kind) ? ['bn-BD-PradeepNeural', 'bn-IN-BashkarNeural'] : ['bn-BD-NabanitaNeural', 'bn-IN-TanishaaNeural'], off: KID.test(person.kind) ? ['offline-bn-young', 'offline-bn'] : him ? ['offline-bn-deep'] : ['offline-bn', 'offline-bn-young'] } : { on: him && !KID.test(person.kind) ? ['en-US-AndrewMultilingualNeural', 'en-GB-RyanNeural', 'en-US-BrianMultilingualNeural'] : ['en-US-EmmaMultilingualNeural', 'en-GB-SoniaNeural', 'en-US-AvaMultilingualNeural'], off: him ? ['offline-en-man'] : ['offline-en-woman'] };
  const near = /^phone-/.test(narrator) ? Object.keys(k).filter(v => v.startsWith(bangla ? 'phone-bn' : 'phone-en')) : []; // the phone does not say which of its voices are men
  let list = near.length ? near : free(away ? sets.off : sets.on, k); if (!list.length) list = free(away ? sets.on : sets.off, k); if (!list.length) return null;
  const alike = people.filter(q => !q.teller && !q.voice && MEN.test(q.kind) === him && KID.test(q.kind) === KID.test(person.kind)), n = Math.max(0, alike.findIndex(q => q.id === person.id)), fresh = list.filter(v => v !== narrator), order = [...fresh, ...list.filter(v => v === narrator)], voice = order[n % order.length], again = Math.floor(n / order.length);
  let [pitch, rate] = TONE[person.kind] || [0, 0]; if (again) { pitch += again % 2 ? -12 : 12; rate += again % 2 ? -5 : 4; } if (voice === narrator && Math.abs(pitch) < 8) pitch += him ? -14 : 12; return { voice, pitch, rate };
}
/** Who says what in one scene. null: one voice reads it all. */
export function partsOf(film, s, narrator, k) {
  if (film?.look !== 'toon' || s.visual?.type !== 'shots' || !s.speech) return null; const runs = runsOf(s.speech); if (!runs?.some(r => r.said)) return null;
  const by = new Map(film.shots.map(x => [x.id, x])), items = s.visual.items.map((it, i) => ({ from: i ? it.word : 0, shot: by.get(it.text) })), list = tokens(s.speech), bangla = isBangla(s.speech), out = [];
  for (const r of runs) {
    let part = { voice: '', heard: '' }; if (r.said) { const on = items.filter((x, i) => x.shot && x.from < r.to && (items[i + 1]?.from ?? 1e9) > r.from), hit = on.find(x => x.shot.voice) || on.find(x => x.shot.who.some(w => w.say)), id = hit && (hit.shot.voice || hit.shot.who.find(w => w.say).id), person = film.people.find(p => p.id === id); if (person) { const v = person.teller && !person.voice ? { voice: '', pitch: 0, rate: 0 } : voiceOf(person, film.people, narrator, bangla, k); if (v) part = { ...v, heard: hit.shot.heard || (hit.shot.who.find(w => w.id === id)?.odd === 'ghost' ? 'ghost' : '') }; } else { const h = on.find(x => x.shot.heard); if (h) part.heard = h.shot.heard; } }
    const last = out.at(-1); if (last && !last.voice && !part.voice && !last.heard && !part.heard) last.to = r.to; else out.push({ ...part, from: r.from, to: r.to });
  }
  return out.some(p => p.voice || p.heard) ? out.map(p => ({ ...p, speech: list.slice(p.from, p.to).join(' ') })) : null;
}
// ---- how it is heard ----
/** A room around a sound: four echoes that feed themselves, and two that blur them. */
export function room(x, seconds, wet, dull = 3200) {
  const R = A.RATE, tail = Math.round(R * seconds * .7), n = x.length + tail, sum = new Float32Array(n); for (const ms of [29.7, 37.1, 41.1, 43.7]) { const d = Math.round(ms * R / 1000), k = 10 ** (-3 * ms / 1000 / seconds), b = new Float32Array(d); for (let i = 0; i < n; i++) { const j = i % d, v = b[j]; sum[i] += v * .25; b[j] = (i < x.length ? x[i] : 0) + v * k; } }
  for (const ms of [5, 1.7]) { const d = Math.round(ms * R / 1000), b = new Float32Array(d); for (let i = 0; i < n; i++) { const j = i % d, v = b[j], y = v - .7 * sum[i]; b[j] = sum[i] + .7 * y; sum[i] = y; } }
  const soft = filter(sum, 'low', dull); for (let i = 0; i < n; i++) soft[i] = (i < x.length ? x[i] * (1 - wet * .4) : 0) + soft[i] * wet; return soft;
}
const higher = (x, r) => { const y = new Float32Array(Math.floor(x.length / r)); for (let i = 0; i < y.length; i++) { const p = i * r, j = Math.floor(p), f = p - j; y[i] = x[j] * (1 - f) + (x[j + 1] || 0) * f; } return y; };
const later = (x, s, n) => { const o = new Float32Array(n), a = Math.round(s * A.RATE); for (let i = 0; i < x.length && i + a < n; i++) o[i + a] = x[i]; return o; };
export const WAYS = {
  door: x => room(filter(filter(x, 'low', 1500, .6), 'peak', 320, .9, 4), .7, .34, 1500),
  phone: x => { const y = filter(filter(filter(x, 'high', 330), 'low', 3300), 'peak', 1700, .9, 5); for (let i = 0; i < y.length; i++) y[i] = Math.tanh(y[i] * 5) / 3.4; return y; },
  far: x => room(filter(filter(x, 'high', 240), 'low', 2700), 1.7, .85),
  ghost: x => { const n = x.length + Math.round(A.RATE * .09), low = later(higher(x, .945), .02, n), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = (x[i] || 0) * .72 + low[i] * .5; return room(filter(o, 'low', 5200), 1.9, .75); },
  crowd: x => { const n = Math.round(x.length * 1.24), o = new Float32Array(n); for (const [r, s, g] of [[1, .03, .7], [.84, 0, .6], [.92, .07, .55], [1.08, .1, .5], [1.17, .14, .42], [.78, .12, .4]]) later(higher(x, r), s, n).forEach((v, i) => { o[i] += v * g; }); return room(filter(o, 'low', 4600), 1.5, .6); },
};
const even = x => { let e = 0, n = 0, top = 1e-4; const w = 2400; for (let i = 0; i < x.length; i += w) { let q = 0; const m = Math.min(x.length, i + w); for (let j = i; j < m; j++) { q += x[j] * x[j]; top = Math.max(top, Math.abs(x[j])); } q /= m - i; if (q > 3e-5) { e += q; n++; } } const k = n ? Math.min(8, .1 / Math.sqrt(e / n), 2.4 / top) : 1; for (let i = 0; i < x.length; i++) { const v = x[i] * k, a = Math.abs(v); x[i] = a < .7 ? v : Math.sign(v) * (.7 + .28 * Math.tanh((a - .7) / .28)); } return x; };
const joined = new Map();
/** The voices of one scene as one take, with the time of every word. */
export function joinParts(text, parts, takes, key) {
  const old = joined.get(key); if (old) return old; const bits = [], words = []; let t = 0;
  parts.forEach((p, i) => {
    const k = takes[i], spans = A.speechSpans(k.env), a = Math.max(0, spans[0][0] - .06), b = Math.min(k.duration, spans.at(-1)[1] + .16); let x = Float32Array.from(k.buffer.getChannelData(0).subarray(Math.floor(a * A.RATE), Math.ceil(b * A.RATE))); const f = Math.min(x.length >> 1, 288); for (let j = 0; j < f; j++) { x[j] *= j / f; x[x.length - 1 - j] *= j / f; }
    if (WAYS[p.heard]) x = WAYS[p.heard](x); x = even(x); if (p.heard === 'far') for (let j = 0; j < x.length; j++) x[j] *= .8; if (i) t += .26;
    for (const w of k.words) words.push({ ...w, start: t + Math.max(0, w.start - a), end: t + Math.min(b - a, Math.max(.02, w.end - a)) }); bits.push([Math.round(t * A.RATE), x]); t += b - a + (WAYS[p.heard] && p.heard !== 'phone' ? .12 : 0);
  });
  const size = Math.max(...bits.map(([a, x]) => a + x.length)), sum = new Float32Array(size); for (const [a, x] of bits) for (let i = 0; i < x.length; i++) sum[a + i] = clampV(sum[a + i] + x[i]);
  const buffer = new AudioBuffer({ length: size, sampleRate: A.RATE, numberOfChannels: 1 }); buffer.copyToChannel(sum, 0); const take = A.makeTake(text, buffer); take.words = words; take.exact = takes.every(k => k.exact); take.lost = takes.flatMap(k => k.lost || []); take.cast = true;
  if (joined.size > 240) joined.delete(joined.keys().next().value); joined.set(key, take); return take;
}
