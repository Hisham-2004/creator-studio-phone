// Finds or makes the sound for each scene: the person's recording first, then the AI voice.
import * as A from './audio.js';
import { pronounce, isBangla, recKey } from './script.js';
import { matchTimes, cutPoints } from './heard.js';
import { findPacks, packs, VOICES, speakHere, prepareHere, canHear, listen } from './local.js';
import { ask } from './ui.js';
import { phoneVoices, phoneSay } from './native.js';
import { partsOf, joinParts } from './cast.js';
export const server = { up: false, voices: {}, clone: false, mine: false, problem: '' };
export async function connect() {
  await findPacks();
  try { const r = await fetch('api/status'), j = await r.json(); if (r.ok) Object.assign(server, j, { up: true }); else server.problem = j.error; } catch { server.problem = ''; }
  const own = await phoneVoices().catch(() => ({})); if (Object.keys(own).length) { server.voices = { ...own, ...server.voices }; server.up = true; server.phone = true; }
  // Without a server, on a phone for example, the offline voices run inside the browser.
  server.offline ||= {}; server.phone ||= !server.up; for (const [v, [pack, , name]] of Object.entries(VOICES)) if (packs?.[pack] && !server.voices[v]) { server.voices = { ...server.voices, [v]: name }; server.offline[v] = { here: true, ready: false, size: packs[pack].size, licence: packs[pack].licence }; server.up = true; }
}
// The most human voices: Google reads the whole story in one go, so it flows like one person telling it.
export const isHuman = v => /^human-/.test(v || '');
// What is used when such a voice is not there: the online voices first, then the offline ones.
export const spare = (v, text = '') => { const man = /Algieba|Iapetus|Puck/.test(v), en = text && !isBangla(text); return (en ? [man ? 'en-US-AndrewMultilingualNeural' : 'en-US-EmmaMultilingualNeural', man ? 'offline-en-man' : 'offline-en-woman'] : [man ? 'bn-BD-PradeepNeural' : 'bn-BD-NabanitaNeural', man ? 'offline-bn-deep' : 'offline-bn']).find(k => server.voices[k]) || 'bn-BD-NabanitaNeural'; };
const here = v => !!server.offline?.[v]?.here;
// A voice this copy does have, as close as possible to the one a project asks for.
export const nearest = (v, text = '') => server.voices[v] ? v : isHuman(v) ? spare(v, text) : (/(^|-)en/.test(v) || (text && !isBangla(text)) ? [/Ryan|Guy|Andrew|Brian|man$/.test(v) ? 'offline-en-man' : 'offline-en-woman', 'en-US-EmmaMultilingualNeural'] : [/Pradeep|Bashkar|deep/.test(v) ? 'offline-bn-deep' : 'offline-bn', 'bn-BD-NabanitaNeural']).find(k => server.voices[k]) || 'bn-BD-NabanitaNeural';
// Speech made on this device is slow to make, so it is kept.
const KEPT = 'kothachitro-speech';
const placeOf = async (text, voice, rate) => new URL('speech/' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode([voice, rate, text, 2].join('|'))))].map(x => x.toString(16).padStart(2, '0')).join(''), location.href).href;
async function hereTake(text, voice, rate) {
  const url = await placeOf(text, voice, rate), box = await globalThis.caches?.open(KEPT).catch(() => null), old = await box?.match(url);
  if (old) try { const f = await old.formData(), m = JSON.parse(f.get('about')); return { buffer: await A.decode(await f.get('sound').arrayBuffer()), ...m }; } catch { /* make it again */ }
  const r = await speakHere(text, voice, rate); if (box) try { const f = new FormData(); f.set('about', JSON.stringify({ words: r.words, lost: r.lost })); f.set('sound', A.toWav(r.buffer)); await box.put(url, new Response(f)); const all = await box.keys(); for (const k of all.slice(0, Math.max(0, all.length - 300))) await box.delete(k); } catch { /* no space: it still works */ } return r;
}
// Story text goes to Google only after the person said yes, once in each session. `told` is undefined until asked.
async function mayTell() {
  if (server.told === undefined) server.told = !!await ask({ title: 'Let Google read it aloud?', text: 'The words of this video go to Google, which reads them in a human voice with your own free Gemini key. On the free plan Google may use what you send to improve its products, so send nothing secret. Kothachitro asks once in each session.', ok: 'Read it' });
  return server.told;
}
// A paid voice: the price is said before anything is sent, and again when much more is asked for than was agreed to.
export const isPaid = v => /^speko-/.test(v || ''); let allowed = 0;
async function mayPay(letters, voice) {
  const cost = letters / 1000 * (server.prices?.[voice] || 0); if (cost <= allowed) { allowed -= cost; return true; }
  if (!await ask({ title: 'Use your Speko credit?', text: `The words of this video go to Speko, which reads them with “${server.voices[voice]}”. This costs about $${Math.max(.01, cost).toFixed(2)} of your Speko credit. Scenes that were read before are not paid again.`, ok: 'Read it' })) return false;
  allowed = cost + .05; return true;
}
const tellName = (text, voice, rate) => placeOf(text, voice, rate);
const letters = t => t.replace(/[^\p{L}\p{M}\p{N}]/gu, '').length;
// Each scene must have got a believable share of the time. Otherwise the cuts are in the wrong places.
export function believable(texts, seconds) {
  const n = texts.map(letters), pace = seconds.reduce((a, b) => a + b, 0) / Math.max(1, n.reduce((a, b) => a + b, 0));
  return pace > .02 && pace < .35 && texts.every((_, i) => { const r = seconds[i] / Math.max(1, n[i] * pace); return n[i] < 12 ? seconds[i] > .15 && seconds[i] < 4 : r > .5 && r < 1.9; });
}
async function readAloud(lines, voice, rate, fresh) {
  const r = await fetch('api/tell', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lines, voice, rate, fresh }) }), j = await r.json(); if (!r.ok) throw new Error(j.error);
  return A.decode(A.fromBase64(j.audio));
}
// One reading -> one piece per scene, each with the times at which its words were heard.
async function tellScenes(lines, voice, rate, fresh = false, depth = 0) {
  const b = await readAloud(lines, voice, rate, fresh), lang = isBangla(lines.join(' ')) ? 'bn' : 'en', spans = A.speechSpans(A.loudness(b)); let heard = [];
  if (canHear(lang)) try { heard = await listen(b, lang); } catch { /* the pauses are enough */ }
  const talk = (x, y) => spans.reduce((a, [p, q]) => a + Math.max(0, Math.min(q, y) - Math.max(p, x)), 0);
  let cuts = null; const fits = c => believable(lines, lines.map((_, i) => talk(c[i], c[i + 1])));
  if (lines.length === 1) cuts = [0, b.duration];
  else { const p = heard.length && cutPoints(lines, heard, spans, b.duration); if (p && p.score >= .6 && fits(p.cuts)) cuts = p.cuts; if (!cuts) cuts = A.splitTimes(b, lines); }
  // A scene whose words are hardly heard was skipped or cut in the wrong place. After two smaller readings the pauses decide, so the free readings are not wasted.
  const found = cuts && heard.length ? lines.map((t, i) => matchTimes(t, heard.filter(w => (w.start + w.end) / 2 >= cuts[i] && (w.start + w.end) / 2 < cuts[i + 1])).score) : [], missing = lines.length > 1 && depth < 3 && found.some((v, i) => v < .35 && letters(lines[i]) >= 8);
  if (cuts && !missing && fits(cuts)) return lines.map((_, i) => {
    const mine = spans.filter(([p, q]) => (p + q) / 2 >= cuts[i] && (p + q) / 2 < cuts[i + 1]), x = Math.max(cuts[i], mine[0][0] - .12), y = Math.min(cuts[i + 1], mine.at(-1)[1] + .3);
    return { buffer: A.slice(b, x, y), heard: heard.filter(w => (w.start + w.end) / 2 >= x && (w.start + w.end) / 2 < y).map(w => ({ ...w, start: Math.max(0, w.start - x), end: Math.min(y - x, w.end - x) })) };
  });
  // Words were skipped or run together: read it once more, or in two smaller parts.
  if (lines.length === 1) { if (!fresh) return tellScenes(lines, voice, rate, true); throw new Error('Google did not read all the words.'); }
  const half = lines.length >> 1; return [...await tellScenes(lines.slice(0, half), voice, rate, false, depth + 1), ...await tellScenes(lines.slice(half), voice, rate, false, depth + 1)];
}
function humanTake(text, say, got) {
  const said = say.join(' '), fixed = said !== text.split(/\s+/).filter(Boolean).join(' '), m = got.heard.length ? matchTimes(said, got.heard) : { score: 0 }, ok = m.score >= .55;
  const take = A.makeTake(text, got.buffer, ok ? m.words.map(w => [w.text, w.start, w.end]) : [], fixed ? say : undefined); return take;
}
// Read before, on this computer? Then nothing is sent again, also when other scenes changed.
async function keptTelling(said, voice, rate) { try { const r = await (await globalThis.caches?.open(TOLD))?.match(await tellName(said, voice, rate)); if (!r) return null; const f = await r.formData(); return { buffer: await A.decode(await f.get('sound').arrayBuffer()), heard: JSON.parse(f.get('heard')) }; } catch { return null; } }
async function keepTelling(said, voice, rate, got) { try { const box = await globalThis.caches?.open(TOLD), f = new FormData(); if (!box) return; f.set('heard', JSON.stringify(got.heard)); f.set('sound', A.toWav(got.buffer)); await box.put(await tellName(said, voice, rate), new Response(f)); const all = await box.keys(); for (const k of all.slice(0, Math.max(0, all.length - 400))) await box.delete(k); } catch { /* no space: it still works */ } }
// Scenes that belong together are read together: about a minute at a time.
export function groups(lines, most = 800) { const out = []; let n = Infinity; lines.forEach((t, i) => { if (n + t.length > most || out.at(-1)?.length >= 14) { out.push([]); n = 0; } out.at(-1).push(i); n += t.length; }); return out; }
const TOLD = 'kothachitro-told', ai = new Map();
// The speech that is in memory, to share with the hidden copies that make videos.
export const takeKeep = () => [...ai]; export const keepTakes = l => { for (const [k, t] of l) if (!ai.has(k)) ai.set(k, t); };
export const recordings = new Map(); // recKey -> take, for the open project
// A recording with the times at which its words were really said.
export function heardTake(text, b, heard) { const m = heard ? matchTimes(text, heard) : { score: 0 }, ok = m.score >= .55; return Object.assign(A.makeTake(text, b, ok ? m.words.map(w => [w.text, w.start, w.end]) : []), { text, heard, match: m.score, differs: !!heard && !ok }); }
// When the words of a scene were corrected, its recording gets the new words and keeps the sound.
export const recorded = s => { const k = recKey(s), r = recordings.get(k); if (!r || r.text === s.speech || !r.buffer) return r; const n = heardTake(s.speech, r.buffer, r.heard); recordings.set(k, n); return n; };
export function voiceFor(p, s) {
  if (s.part) return s.part.voice || p.voice;
  if (s.voice === 'mine') return 'mine';
  if (s.voice) { const k = Object.keys(server.voices).find(k => (k + server.voices[k]).toLowerCase().includes(s.voice)); if (k) return k; }
  if (s.say) { const c = p.cast?.find(c => c.name.toLowerCase() === s.say.toLowerCase()); if (c?.voice && (server.voices[c.voice] || c.voice === 'mine')) return c.voice; }
  return p.voice;
}
// A voice for each character of a story cartoon. A human voice already acts everyone itself, and a paid or own voice is not mixed unasked.
export const hasCast = p => p.actors ?? !(isHuman(p.voice) || isPaid(p.voice) || p.voice === 'mine');
const splits = new WeakMap(); // scene -> its parts, for one state of the film
export function pieces(p, s) {
  if (s.part || s.voice || s.say || !hasCast(p) || server.plainCast || !p.film || A.KNOCKS.test(s.speech || '') || recorded(s)) return null; const mark = [p.voice, Object.keys(server.voices).length].join(), old = splits.get(s); if (old && old.film === p.film && old.mark === mark) return old.list;
  const parts = partsOf(p.film, s, p.voice, server.voices), list = parts && parts.map(part => ({ speech: part.speech, part, set: {} })); splits.set(s, { film: p.film, mark, list }); return list;
}
const toned = (p, s) => s.part?.voice ? { ...p, rate: Math.max(-50, Math.min(50, (p.rate || 0) + s.part.rate)), pitch: Math.max(-40, Math.min(40, s.part.pitch)) } : p;
const keyFor = (p0, s, p = toned(p0, s)) => [voiceFor(p, s), p.rate, p.pitch, pronounce(s.speech, p.words).join(' '), s.speech].join('|');
const whole = (p, s) => { const list = pieces(p, s); if (!list) return null; const takes = list.map(q => ai.get(keyFor(p, q))); return takes.every(t => t?.buffer) ? joinParts(s.speech, list.map(q => q.part), takes, list.map(q => keyFor(p, q) + q.part.heard).join('¦')) : null; };
export const takeFor = (p, s) => recorded(s) || (A.KNOCKS.test(s.speech || '') ? A.knockTake(s.speech) : whole(p, s) || ai.get(keyFor(p, s))) || null;
export const forgetTake = (p, s) => { for (const q of pieces(p, s) || []) ai.delete(keyFor(p, q)); ai.delete(keyFor(p, s)); };
export const forgetClone = () => { for (const k of ai.keys()) if (k.startsWith('mine|')) ai.delete(k); };
export async function speak(text, voice, { rate = 0, pitch = 0, words = [] } = {}) {
  const say = pronounce(text, words), fixed = say.join(' ') !== text.split(/\s+/).filter(Boolean).join(' ');
  if (isHuman(voice)) { const t = say.join(' '); let got = await keptTelling(t, voice, rate); if (!got) { if (!await mayTell()) throw new Error('Nothing was sent. Choose another voice.'); [got] = await tellScenes([t], voice, rate); await keepTelling(t, voice, rate, got); } return humanTake(text, say, got); }
  if (here(voice)) { const t = say.join(' '), m = await hereTake(t, voice, rate), take = A.makeTake(text, m.buffer, m.words, fixed ? say : undefined); take.exact = false; take.lost = m.lost; return take; }
  if (/^phone-/.test(voice)) { const t = fixed ? say.join(' ') : text, j = await phoneSay(t, voice, rate, pitch), take = A.makeTake(text, await A.decode(A.fromBase64(j.audio)), j.words, fixed ? say : undefined); if (!j.words.length) take.exact = false; take.lost = []; return take; }
  const r = await fetch('api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: fixed ? say.join(' ') : text, voice, rate, pitch }) }), j = await r.json();
  if (!r.ok) throw new Error(j.error);
  const take = A.makeTake(text, await A.decode(A.fromBase64(j.audio)), j.words, fixed ? say : undefined);
  if (j.estimated) take.exact = false; take.lost = j.lost || [];
  if (j.listen && canHear(isBangla(text) ? 'bn' : 'en')) try { const heard = await listen(take.buffer, isBangla(text) ? 'bn' : 'en'), got = humanTake(text, say, { buffer: take.buffer, heard }); if (got.exact !== false) return got; } catch { /* the estimate is good enough */ }
  return take;
}
// An offline voice is fetched once, the first time it is used. Voices made from the same model share one download.
export const offlineSize = v => Math.round((server.offline?.[v]?.size || 0) / 1e6);
export async function prepareOffline(voice, onProgress = () => {}) {
  if (!server.offline?.[voice] || server.offline[voice].ready) return '';
  if (here(voice)) { try { navigator.storage?.persist?.().catch(() => {}); await prepareHere(voice, (_, v) => onProgress(v)); for (const v in VOICES) if (VOICES[v][0] === VOICES[voice][0] && server.offline[v]) server.offline[v].ready = true; return ''; } catch (e) { return e.message; } }
  let r = await fetch('api/offline-voice', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ voice }) }), s = await r.json(); if (!r.ok) return s.error;
  while (!s.ready) { if (s.problem && !s.busy) return s.problem; onProgress(s.progress); await new Promise(f => setTimeout(f, 700)); s = (await (await fetch('api/status')).json()).offline[voice]; }
  server.offline = (await (await fetch('api/status')).json()).offline; return '';
}
// Returns '' when every scene has a voice, or what went wrong.
export async function makeVoices(p, scenes, onStep) {
  const parts = scenes.some(s => pieces(p, s)), problem = await makeAll(p, scenes, onStep); if (!problem || !parts || p.actors) return problem;
  server.plainCast = problem; const again = await makeAll(p, scenes, onStep); if (again) server.plainCast = ''; return again; // one voice for everything is better than none
}
async function makeAll(p, scenes, onStep) {
  scenes = scenes.flatMap(s => pieces(p, s) || [s]);
  let todo = [...new Map(scenes.filter(s => s.speech && !(s.part ? ai.has(keyFor(p, s)) : takeFor(p, s))).map(s => [keyFor(p, s), s])).values()], total = todo.length; let done = 0, problem = '';
  if (!total) return '';
  if (!server.up) return server.problem || 'AI voices need the Kothachitro server. Start it, or record your own voice.';
  const human = todo.filter(s => isHuman(voiceFor(p, s))); todo = todo.filter(s => !human.includes(s));
  if (human.length) try {
    onStep(0, total); const need = [], put = (s, got) => { ai.set(keyFor(p, s), humanTake(s.speech, pronounce(s.speech, p.words), got)); onStep(++done, total); }, said = s => pronounce(s.speech, p.words).join(' ');
    for (const s of human) { const got = await keptTelling(said(s), voiceFor(p, s), p.rate || 0); if (got) put(s, got); else need.push(s); }
    if (need.length && !await mayTell()) return 'Nothing was sent to Google.';
    for (const v of new Set(need.map(s => voiceFor(p, s)))) { const mine = need.filter(s => voiceFor(p, s) === v); for (const g of groups(mine.map(said))) { onStep(done, total, `Reading the story aloud: ${done} of ${total} scenes`); const set = g.map(i => mine[i]), got = await tellScenes(set.map(said), v, p.rate || 0); for (let i = 0; i < set.length; i++) { await keepTelling(said(set[i]), v, p.rate || 0, got[i]); put(set[i], got[i]); } } }
  } catch (e) { return e instanceof TypeError ? 'The server is not answering. Is it still running?' : e.message; }
  if (!todo.length) return '';
  const paid = todo.filter(s => isPaid(voiceFor(p, s))); if (paid.length && !await mayPay(paid.reduce((n, s) => n + s.speech.length, 0), voiceFor(p, paid[0]))) return 'Nothing was sent to Speko. Choose another voice, or press again and agree.';
  const lanes = todo.some(s => voiceFor(p, s) === 'mine' || here(voiceFor(p, s))) ? 1 : 3;
  // a voice whose sentences were all made before does not need its model again
  const kept = await globalThis.caches?.open(KEPT).catch(() => null), made = async s => !!await kept?.match(await placeOf(pronounce(s.speech, p.words).join(' '), voiceFor(p, s), toned(p, s).rate || 0));
  for (const v of new Set(todo.map(s => voiceFor(p, s)))) { if (here(v) && (await Promise.all(todo.filter(s => voiceFor(p, s) === v).map(made))).every(Boolean)) continue; try { problem = await prepareOffline(v, q => onStep(0, total, `Downloading this offline voice, only this once: ${Math.round(q * 100)}% of ${offlineSize(v)} MB`)); } catch { problem = 'The server is not answering. Is it still running?'; } if (problem) return problem; }
  onStep(done, total);
  await Promise.all(Array.from({ length: lanes }, async () => {
    for (let s; !problem && (s = todo.shift());) {
      const k = keyFor(p, s);
      try { ai.set(k, await speak(s.speech, voiceFor(p, s), toned(p, s))); onStep(++done, total); } catch (e) { problem = e instanceof TypeError ? 'The server is not answering. Is it still running?' : e.message; }
    }
  }));
  const keep = new Set(scenes.map(s => keyFor(p, s))); // old voices leave memory; the server still has them saved
  for (const k of ai.keys()) if (ai.size > 40 && !keep.has(k)) ai.delete(k);
  return problem;
}
export const mono = b => { if (b.numberOfChannels === 1) return b; const o = new AudioBuffer({ length: b.length, sampleRate: b.sampleRate, numberOfChannels: 1 }), d = o.getChannelData(0); for (let c = 0; c < b.numberOfChannels; c++) b.getChannelData(c).forEach((v, i) => { d[i] += v / b.numberOfChannels; }); return o; };
export const trimmed = b => { const s = A.speechSpans(A.loudness(b)); return A.slice(b, Math.max(0, s[0][0] - .1), s.at(-1)[1] + .15); };

// Ready-made ways of speaking, for the language in use. These change the voice, speed and pitch together.
export const NARRATORS = { lesson: ['Educational', { bn: ['bn-BD-NabanitaNeural', 0, 0], en: ['en-US-EmmaMultilingualNeural', 0, 0] }], story: ['Storytelling', { bn: ['bn-BD-PradeepNeural', -10, -6], off: ['offline-bn-deep', -8, 0], en: ['en-GB-RyanNeural', -10, -4] }], news: ['News style', { bn: ['bn-BD-PradeepNeural', 5, 2], en: ['en-GB-SoniaNeural', 5, 0] }], kids: ['Cheerful', { bn: ['bn-BD-NabanitaNeural', 0, 14], en: ['en-US-EmmaMultilingualNeural', 0, 14] }] };
// Without the online voices, the same ways of speaking use the offline ones.
const OFF = { lesson: { bn: ['offline-bn', 0, 0], en: ['offline-en-woman', 0, 0] }, story: { bn: ['offline-bn-deep', -8, 0], en: ['offline-en-man', -10, 0] }, news: { bn: ['offline-bn', 8, 0], en: ['offline-en-woman', 8, 0] }, kids: { bn: ['offline-bn-young', 0, 0], en: ['offline-en-woman', 5, 0] } };
const PEOPLE = { lesson: 'human-Kore', story: 'human-Sulafat', news: 'human-Iapetus', kids: 'human-Leda' };
export const narrator = (k, lang) => { if (server.voices[PEOPLE[k]]) return [PEOPLE[k], 0, 0]; const v = NARRATORS[k][1][lang]; return server.voices[v[0]] || !server.voices[OFF[k][lang][0]] ? v : OFF[k][lang]; };
