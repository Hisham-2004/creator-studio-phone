// Shorts out of a whole video: the moments that work by themselves are found in the words, and each is drawn again for a phone.
import { isEnding } from './script.js';
const nfc = s => String(s ?? '').normalize('NFC'), re = s => new RegExp(nfc(s), 'iu');
export const LENGTHS = { 30: 'Up to 30 seconds', 60: 'Up to 60 seconds', 90: 'Up to 90 seconds', 180: 'Up to 3 minutes' }, MOST = 10;
export const SPAN = { 30: [12, 20], 60: [26, 49], 90: [44, 79], 180: [95, 163] }; // room for the last card, and always below the three minutes of YouTube Shorts
const STRONG = re('লাশ|মৃত|মারা গে|মরে|মরব|খুন|রক্ত|কবর|ভূত|জিন|ছায়া|অন্ধকার|চিৎকার|ফিসফিস|হঠাৎ|টোকা|দরজা(টা)? (খুল|বন্ধ)|নিখোঁজ|কেউ নেই|চোখ নেই|পেছনে|নিজের নাম|আগামীকাল|পালা|ভয়|কাঁপ|গোপন|সত্যি|ভালোবাস|বিয়ে|কাঁদ|ছেড়ে|প্রথমবার|কোটি|লাখ|dead|blood|scream|whisper|suddenly|secret|never|love|truth|million');
const LEANS = re('^["“”]?(কিন্তু|তারপর|তখন|এরপর|এবার|আর|তাই|তবে|তবু|সে|তিনি|ওটা|সেটা|এটা|ওই|সেই|তার|তাঁর|তাকে|ওকে|ওর|হ্যাঁ|না|ও|but|then|so|and|he|she|it|they|that|this)([ ,।]|$)'), PART = re('(^|[।.!?] *)(পর্ব|part|episode) *[\\p{L}\\p{N}]+ *([।.!?]|$)');
const count = (t, r) => (nfc(t).match(new RegExp(r.source, 'giu')) || []).length;

/** What speaks for beginning with this scene, and for stopping after it. */
export const opens = t => { const x = nfc(t).trim(), first = x.match(/^[^।.!?]+[।.!?]?/u)?.[0] || x, n = first.split(/\s+/).length; return (STRONG.test(first) ? 2.2 : 0) + (/\?/.test(first) ? 1.8 : 0) + (/[0-9০-৯]/.test(first) ? .8 : 0) + (n >= 3 && n <= 10 ? 1 : n > 18 ? -1 : 0) - (LEANS.test(x) ? 3 : 0) - (/^["“]/.test(x) ? .8 : 0); };
export const stops = (t, next = '') => { const x = nfc(t).trim(), last = x.match(/[^।.!?]+[।.!?]?["”]?$/u)?.[0] || x; return (STRONG.test(last) ? 2.2 : 0) + (/\?["”]?$/.test(x) ? 1.8 : 0) + (/["”]$/.test(x) ? 1 : 0) + (last.split(/\s+/).length <= 7 ? .8 : 0) - (/[,:;—]$/.test(x) ? 4 : 0) + (re('^["“]?(হঠাৎ|ঠিক তখন|পেছন|কিন্তু|suddenly|but)').test(next) ? 1 : 0); };

/** Every stretch of whole scenes that could be a short, with its worth. `timeline` is that of the full video. */
export function moments(timeline, film, length = 60, story = true) {
  const S = timeline.scenes, [low, high] = SPAN[length] || SPAN[60], by = new Map((film?.shots || []).map(x => [x.id, x])), end = S.find(isEnding)?.start ?? timeline.duration, out = [];
  const heat = S.map(s => { const shots = s.visual?.type === 'shots' ? s.visual.items.map(i => by.get(i.text)).filter(Boolean) : []; return Math.min(3, count(s.speech, STRONG)) + (shots.some(x => x.mood === 'scary') ? 1 : 0) + (shots.some(x => x.who?.some(w => w.odd || w.feel === 'shocked')) ? .8 : 0) + (shots.some(x => x.voice || x.heard) ? .5 : 0); });
  for (let a = 0; a < S.length; a++) { if (isEnding(S[a]) || !S[a].speech) continue; let hot = 0;
    for (let b = a; b < S.length; b++) { if (isEnding(S[b]) || PART.test(nfc(S[b].speech))) break; hot += heat[b]; const d = S[b].end - S[a].start; if (d > high) break; if (d < low) continue;
      // the end of a story belongs to the full video
      const late = S[b].end / end, spoils = story && end > 100 && late > .8 ? (late - .8) * 40 + 3 : 0;
      out.push({ a, b, from: S[a].start, to: S[b].end, worth: opens(S[a].speech) * 1.4 + stops(S[b].speech, S[b + 1]?.speech) * 1.3 + hot / (b - a + 1) * 2.2 + (a === 0 ? 2.5 : 0) - spoils - (high - d) / high }); } }
  return out;
}
/** The best `n` that do not touch each other, in the order of the video. Fewer when the video is too short. */
export function pickClips(timeline, film, n, length = 60, story = true) {
  const all = moments(timeline, film, length, story).sort((x, y) => x.b - y.b || y.worth - x.worth), N = timeline.scenes.length; n = Math.max(0, Math.min(MOST, n)); if (!all.length || !n) return [];
  const at = Array.from({ length: N + 1 }, () => []); for (const c of all) at[c.b + 1].push(c); let best = [Array(N + 1).fill({ worth: 0, list: null })];
  for (let k = 1; k <= n; k++) { const row = [null]; for (let i = 1; i <= N; i++) { let top = row[i - 1]; for (const c of at[i]) { const before = best[k - 1][c.a]; if (before && (!top || before.worth + c.worth > top.worth)) top = { worth: before.worth + c.worth, list: { c, before: before.list } }; } row[i] = top; } if (!row[N]) break; best.push(row); }
  const out = []; for (let l = best.at(-1)[N]?.list; l; l = l.before) out.unshift(l.c); return out;
}
const same = (x, y) => x.a <= y.b && y.a <= x.b, mark = s => nfc(s?.speech).slice(0, 60);
/** The same words can be said twice: the second time they are marked with a number. */
const marks = S => { const n = new Map(); return S.map(s => { const k = mark(s), c = (n.get(k) || 0) + 1; n.set(k, c); return c > 1 ? `${c}~${k}`.slice(0, 60) : k; }); };
/** The shorts of a project: what the person chose, or the best ones. */
export function clipsOf(p, timeline, story = p.film?.look === 'toon') {
  const S = timeline.scenes, set = p.shorts || {}, n = set.n || 0, auto = pickClips(timeline, p.film, n, set.length, story); if (!set.picks?.length) return auto;
  const own = [], M = marks(S); for (const [x, y] of set.picks) { const a = M.indexOf(x), b = M.indexOf(y); if (a >= 0 && b >= a) { const c = { a, b, from: S[a].start, to: S[b].end, own: true }; if (!own.some(o => same(o, c))) own.push(c); } }
  const rest = moments(timeline, p.film, set.length, story).sort((x, y) => y.worth - x.worth); for (const c of rest) { if (own.length >= n) break; if (!own.some(o => same(o, c))) own.push(c); } return own.slice(0, n).sort((x, y) => x.a - y.a);
}
export const picksOf = (clips, timeline) => { const M = marks(timeline.scenes); return clips.map(c => [M[c.a], M[c.b]]); };
/** The next best moment in place of one that the person does not want. `seen` are the starts already shown. */
export function another(p, timeline, clips, i, seen) {
  const rest = clips.filter((_, k) => k !== i), list = moments(timeline, p.film, p.shorts?.length, p.film?.look === 'toon').sort((x, y) => y.worth - x.worth).filter(c => !rest.some(o => same(o, c)));
  const fresh = list.find(c => !seen.has(c.a) && !same(c, clips[i])) || list.find(c => !seen.has(c.a)); return fresh || null;
}
/** One scene more or less at either end. null when that is not possible. */
export function stretch(timeline, clips, i, side, by) {
  const S = timeline.scenes, c = { ...clips[i] }; c[side] += by; if (c.a < 0 || c.b >= S.length || c.a > c.b || isEnding(S[c.b]) || clips.some((o, k) => k !== i && same(o, c))) return null; const d = S[c.b].end - S[c.a].start; if (d > 163 || d < 5) return null; return { ...c, from: S[c.a].start, to: S[c.b].end, own: true };
}
/** What the last seconds of a short say. */
export const moreWords = (ch, bn, story) => bn ? `${story ? 'তারপর কী হলো?' : 'আরও আছে।'} পুরো ভিডিওটা ${ch.youtube ? 'ইউটিউবে' : 'আমাদের চ্যানেলে'} আছে। লিংক নিচে দেওয়া আছে।${ch.name ? ` ${ch.name}।` : ''}` : `${story ? 'What happened next?' : 'There is more.'} The full video is on ${ch.youtube ? 'YouTube' : 'our channel'}. The link is below.${ch.name ? ` ${ch.name}.` : ''}`;
