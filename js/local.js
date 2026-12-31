// Talks to the speech worker. Used for every subtitle read from a recording, and for the voices when there is no server.
import { RATE, loudness, speechSpans, soundCheck } from './audio.js';
let worker, count = 0, idle; const waiting = new Map();
export let packs = null;
// more.json comes with the optional English listener, which is a separate download because of its size.
export async function findPacks() { const get = async f => { try { const r = await fetch('engine/' + f); return r.ok ? await r.json() : null; } catch { return null; } }; packs = await get('packs.json'); if (packs?.more) Object.assign(packs, await get('more.json')); return packs; }
export const canHear = lang => !!packs?.['listen-' + lang];
function stop(why) { worker?.terminate(); worker = null; for (const w of waiting.values()) w.no(new Error(why)); waiting.clear(); }
export const rest = () => { clearTimeout(idle); if (!waiting.size) stop(); }; // gives the memory back, before a video is made
function send(job, data, onStep, move = []) {
  if (!worker) { worker = new Worker(new URL('./engine-worker.js', import.meta.url), { type: 'module' }); worker.onerror = e => stop(e.message || 'The speech part could not start.'); worker.onmessage = ({ data: m }) => { const w = waiting.get(m.id); if (!w) return; if (m.step) return w.onStep?.(m.step, m.value); waiting.delete(m.id); clearTimeout(idle); idle = setTimeout(rest, 90000); m.error ? w.no(new Error(m.error)) : w.ok(m.done); }; }
  clearTimeout(idle); return new Promise((ok, no) => { const id = ++count; waiting.set(id, { ok, no, onStep }); worker.postMessage({ id, job, ...data }, move); });
}
// The same names as the server uses, so a project opens anywhere.
export const VOICES = { 'offline-bn': ['voice-bn', 1, 'বাংলা: Offline, woman'], 'offline-bn-deep': ['voice-bn', .81, 'বাংলা: Offline, deep voice'], 'offline-bn-young': ['voice-bn', 1.13, 'বাংলা: Offline, young voice'], 'offline-en-woman': ['voice-en-woman', 1, 'English: Offline, woman'], 'offline-en-man': ['voice-en-man', 1, 'English: Offline, man'] };
export async function speakHere(text, voice, rate, onStep) { const [pack, tone] = VOICES[voice], r = await send('speak', { pack, text, how: { rate, tone, bangla: pack === 'voice-bn' } }, onStep), b = new AudioBuffer({ length: r.sound.length, sampleRate: r.hz, numberOfChannels: 1 }); b.copyToChannel(r.sound, 0); return { buffer: await resample(b, RATE), words: r.words, lost: r.lost }; }
export const prepareHere = (voice, onStep) => send('load', { slot: 'voice', pack: VOICES[voice][0] }, onStep);
export async function resample(b, rate) { if (b.sampleRate === rate && b.numberOfChannels === 1) return b; const c = new OfflineAudioContext(1, Math.max(1, Math.ceil(b.duration * rate)), rate), n = c.createBufferSource(); n.buffer = b; n.connect(c.destination); n.start(); return c.startRendering(); }

// Speech in a recording, as words with their times: [{ text, start, end }].
export async function listen(buffer, lang, onStep) {
  const b = await resample(buffer, 16000), d = b.getChannelData(0), spans = speechSpans(loudness(b), .14), groups = [];
  for (const [x, y] of spans) { const g = groups.at(-1); if (g && y - g[0] < 14 && x - g[1] < .8) g[1] = y; else groups.push([x, y]); } // up to 14 seconds at a time, cut only at pauses
  const pieces = groups.flatMap(([x, y]) => { const n = Math.ceil((y - x) / 25); return Array.from({ length: n }, (_, i) => [x + (y - x) * i / n, x + (y - x) * (i + 1) / n]); });
  const parts = pieces.map(([x, y]) => [Math.max(0, x - .12), d.slice(Math.max(0, Math.floor((x - .12) * 16000)), Math.min(d.length, Math.ceil((y + .2) * 16000)))]);
  return toWords(await send('listen', { lang, parts }, onStep, parts.map(p => p[1].buffer)), spans);
}
// A recording without hum, hiss and background noise. The original stays with it as `raw`. `report` says what was wrong with it.
export const canClear = () => !!packs?.clear;
export async function clearVoice(buffer, onStep) {
  const b = buffer.numberOfChannels === 1 && buffer.sampleRate === RATE ? buffer : await resample(buffer, RATE), report = soundCheck(b); if (!canClear() || b.raw) { b.report = report; return b; }
  // first the deep rumble and mains hum, which no voice needs
  const o = new OfflineAudioContext(1, b.length, RATE), n = o.createBufferSource(), f = o.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 70; n.buffer = b; n.connect(f).connect(o.destination); n.start(); const x = (await o.startRendering()).getChannelData(0).slice();
  const y = await send('clear', { sound: x }, onStep, [x.buffer]), out = new AudioBuffer({ length: b.length, sampleRate: RATE, numberOfChannels: 1 }); out.copyToChannel(y, 0); out.raw = b; out.report = report; return out;
}
export const soundAdvice = r => !r ? '' : r.cut > .0015 ? 'The voice was too loud for the microphone and crackles. Record it again, a little further away.' : r.floor > -9 ? 'There is a lot of noise. It was cleaned, but a new recording in a quiet place will sound better.' : '';
export function toWords(heard, spans) {
  const out = []; for (const { from, tokens, at } of heard) { let fresh = true; tokens.forEach((raw, i) => { const t = raw.replace(/▁/g, ' '), when = from + at[i]; if (!t.trim()) { fresh = true; return; } if (fresh || /^\s/.test(t)) out.push({ text: t.trim(), start: when, last: when }); else { const w = out.at(-1); w.text += t.trim(); w.last = when; } fresh = /\s$/.test(t); }); }
  for (const w of out) { const s = spans.find(([x]) => Math.abs(x - w.start) < .28); if (s && !out.some(o => o !== w && o.start < w.start && o.start >= s[0] - .02)) w.start = s[0]; } // the first word after a pause starts with the sound
  // a word ends where the next begins, or where the sound stops
  return out.map((w, i) => { const next = out[i + 1]?.start ?? Infinity, span = spans.find(([x, y]) => w.last >= x - .15 && w.last <= y + .05); return { text: w.text.normalize('NFC'), start: w.start, end: Math.max(w.start + .06, Math.min(next, Math.max(w.last + .12, Math.min(span ? span[1] : w.last + .3, w.last + .9)))) }; });
}
