// Puts words heard in a recording and words in a script together. No sound here, only text and times, so it can be tested.
import { tokens, isBangla } from './script.js';
import { spoken } from './say.js';
// Letters that sound the same are written many ways in Bangla: ঠান্ডা and ঠাণ্ডা, নদী and নদি.
const FOLD = { ণ: 'ন', শ: 'স', ষ: 'স', ঈ: 'ই', ঊ: 'উ', 'ী': 'ি', 'ূ': 'ু', য: 'জ', ঙ: 'ং', 'ৎ': 'ত', ও: 'উ', 'ো': 'ু', 'ৈ': 'ে', 'ৌ': 'ু' };
export const soundKey = s => [...s.normalize('NFD').toLowerCase()].filter(c => /[\p{L}\p{M}\p{N}]/u.test(c) && !/[়্ঁ]/.test(c)).map(c => FOLD[c] || c).join('');
// Lines the letters up. Returns for each letter of `a` the letter of `b` it matches, or -1.
function lineUp(a, b) {
  const n = a.length, m = b.length, W = m + 1; if (n * m > 160e6) return null; const way = new Uint8Array((n + 1) * W); let old = new Int32Array(W), now = new Int32Array(W); for (let j = 1; j <= m; j++) { old[j] = j; way[j] = 2; }
  for (let i = 1; i <= n; i++) { now[0] = i; way[i * W] = 1; for (let j = 1; j <= m; j++) { const s = old[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 2), u = old[j] + 1, l = now[j - 1] + 1; let v = s, w = 0; if (u < v) { v = u; w = 1; } if (l < v) { v = l; w = 2; } now[j] = v; way[i * W + j] = w; } [old, now] = [now, old]; }
  const out = new Int32Array(n).fill(-1); let i = n, j = m; while (i > 0 || j > 0) { const w = way[i * W + j]; if (w === 0) { i--; j--; if (a[i] === b[j]) out[i] = j; } else if (w === 1) i--; else j--; } return out;
}
// Real times for every written word, from what was heard. `score` is the share of the written letters that were heard.
export function matchTimes(text, heard) {
  const list = tokens(text); if (!list.length || !heard.length) return { words: [], score: 0 }; const bn = isBangla(text), A = [], owner = [], B = [], when = [];
  list.forEach((t, i) => { const said = bn ? spoken(t, list[i + 1] || '')[0] || t : t; for (const c of soundKey(said)) { A.push(c); owner.push(i); } });
  heard.forEach(w => { const k = [...soundKey(w.text)]; k.forEach((c, q) => { B.push(c); when.push([w.start + (w.end - w.start) * q / k.length, w.start + (w.end - w.start) * (q + 1) / k.length]); }); });
  const to = lineUp(A, B); if (!to) return { words: [], score: 0 }; const got = list.map(() => ({ a: Infinity, b: -Infinity, n: 0, of: 0 })); let hits = 0;
  A.forEach((_, i) => { const g = got[owner[i]]; g.of++; if (to[i] >= 0) { hits++; g.n++; g.a = Math.min(g.a, when[to[i]][0]); g.b = Math.max(g.b, when[to[i]][1]); } });
  const good = got.map(g => g.n >= Math.max(1, g.of * .4)), first = heard[0].start, last = heard.at(-1).end, words = []; // words that were not heard share the time between their neighbours
  for (let i = 0; i < list.length;) { if (good[i]) { words.push({ text: list[i], start: got[i].a, end: got[i].b }); i++; continue; } let j = i; while (j < list.length && !good[j]) j++; const x = words.at(-1)?.end ?? first, y = Math.max(x + .02 * (j - i), j < list.length ? got[j].a : last), size = list.slice(i, j).map(t => [...soundKey(t)].length + 1), sum = size.reduce((p, q) => p + q, 0); let run = 0; for (let k = i; k < j; k++) { words.push({ text: list[k], start: x + (y - x) * run / sum, end: x + (y - x) * (run += size[k - i]) / sum }); } i = j; }
  for (let i = 1; i < words.length; i++) { if (words[i].start < words[i - 1].start) words[i].start = words[i - 1].start; words[i - 1].end = Math.min(words[i - 1].end, Math.max(words[i].start, words[i - 1].start + .04)); words[i].end = Math.max(words[i].end, words[i].start + .04); }
  return { words, score: A.length ? hits / A.length : 0 };
}
// Written sentences from heard words. The listener gives Bangla without punctuation, so a stop is put where the speaker paused.
export function toText(heard) {
  if (!heard.length) return ''; const stop = isBangla(heard.map(w => w.text).join(' ')) ? '।' : '.', gap = i => heard[i + 1].start - heard[i].end, out = [];
  const cut = (a, b) => { let at = -1; for (let i = a; i < b; i++) if (gap(i) > (i - a >= 2 && b - i > 1 ? .27 : .5)) { at = i; break; } if (at < 0 && b - a >= 24) for (let i = a + 5; i < b - 5; i++) if (gap(i) > .1 && (at < 0 || gap(i) > gap(at))) at = i; if (at < 0) { out.push([a, b]); return; } cut(a, at); cut(at + 1, b); }; cut(0, heard.length - 1);
  return out.map(([a, b]) => { const t = heard.slice(a, b + 1).map(w => w.text).join(' '); return /[।.!?…,]$/.test(t) ? t : t + stop; }).join(' ').replace(/,( |$)(?=[A-Z])/g, '. ');
}
// Where to cut one long recording so each scene gets its own words: in the pause between them.
export function cutPoints(texts, heard, spans, duration) {
  const m = matchTimes(texts.join(' '), heard); if (m.score < .5) return null; const cuts = [Math.max(0, (heard[0]?.start ?? 0) - .15)]; let k = 0;
  for (let i = 0; i < texts.length - 1; i++) { k += tokens(texts[i]).length; const a = m.words[k - 1].end, b = m.words[k].start, mid = (a + b) / 2; let best = mid, far = .7; for (let j = 1; j < spans.length; j++) { const c = (spans[j - 1][1] + spans[j][0]) / 2, d = Math.abs(c - mid); if (d < far) { far = d; best = c; } } cuts.push(Math.max(cuts.at(-1) + .05, best)); }
  cuts.push(Math.min(duration, Math.max(cuts.at(-1) + .1, heard.at(-1).end + .25))); return { cuts, score: m.score };
}
// Names and terms the person wrote in the description, put in place of words that were heard almost the same.
// Soft and breathy letters are the usual slip: “ঘাচ” for “গাছ”. One such letter may be another word (ভাত, বাত), two are not.
const SOFT = { ঘ: 'গ', খ: 'ক', ছ: 'চ', ঝ: 'জ', ঠ: 'ট', ঢ: 'ড', থ: 'ত', ধ: 'দ', ফ: 'প', ভ: 'ব' };
export function fixWords(text, about) {
  const strip = w => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, ''), known = [...new Set(tokens(about || '').map(strip).filter(w => [...soundKey(w)].length >= 3))].map(w => [w, soundKey(w)]); if (!known.length) return text;
  const far = (a, b) => { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length]; };
  return text.split(/(\s+)/).map(t => {
    const w = strip(t), k = soundKey(w); if (k.length < 3 || known.some(([x]) => x === w)) return t; let best = '', most = 9;
    const soft = s => [...s].map(c => SOFT[c] || c).join(''), slip = known.find(([, q]) => q.length === k.length && soft(q) === soft(k) && [...q].filter((c, i) => c !== k[i]).length >= 2); if (slip) return t.replace(w, () => slip[0]); if (k.length < 4) return t;
    for (const [x, q] of known) { if (q.length < 4) continue; const d = far([...k], [...q]), top = Math.max(k.length, q.length); let same = 0; while (same < k.length && k[same] === q[same]) same++; // only the ending differs: “গাছের” is not a mistake for “গাছ”
      if (d && same >= Math.min(k.length, q.length) - 2) continue; if (d < most && (d === 0 || (d === 1 && top >= 5) || (d === 2 && top >= 9))) { best = x; most = d; } }
    return best ? t.replace(w, () => best) : t;
  }).join('');
}
