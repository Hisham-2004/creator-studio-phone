// The project file format. Version 1 was a single unsaved studio state; version 2 is a named project.
import { cleanShot } from './toon.js';
import { cleanPerson } from './toon-people.js';
import { SKINS, HAIRS, FACES, EYES, FACIAL, CLOTHES, EXTRAS, PLACES, HOSTS } from './avatar.js';
import { THEMES, validShape, CAPTION_STYLES } from './render.js';
import { TUNES } from './music.js';
import { FAMILIES } from './fonts.js';
import { BUILDS } from './actor.js';
export const VERSION = 7, FORMAT = 'kothachitro';
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const oneOf = (v, list, d) => list.includes(v) ? v : d;
const num = (v, a, b, d) => typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d;
const str = (v, max, d = '') => typeof v === 'string' ? v.slice(0, max) : d;
const color = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
const flag = (v, d) => typeof v === 'boolean' ? v : d;
const obj = v => v && typeof v === 'object' ? v : {};
const keys = Object.keys;

export function cleanLook(l, newer = true, safe = true) {
  l = obj(l); const c = obj(l.cap);
  return {
    fx: flag(l.fx, newer), safe: flag(l.safe, safe), names: flag(l.names, false), theme: oneOf(l.theme, keys(THEMES), 'rickshaw'), avatar: flag(l.avatar, true), captions: flag(l.captions, true),
    place: oneOf(l.place, keys(PLACES), 'auto'), host: oneOf(l.host, keys(HOSTS), 'teacher'), faceShape: oneOf(l.faceShape, keys(FACES), 'oval'), eyes: oneOf(l.eyes, keys(EYES), 'round'),
    hair: oneOf(l.hair, keys(HAIRS), 'short'), hairColor: color(l.hairColor, '#1C1513'), skin: oneOf(l.skin, SKINS, SKINS[1]), shirt: color(l.shirt, '#E8286B'), glasses: flag(l.glasses, false),
    facial: oneOf(l.facial, keys(FACIAL), l.beard === true ? 'beard' : 'none'), clothes: oneOf(l.clothes, keys(CLOTHES), 'panjabi'), extra: oneOf(l.extra, keys(EXTRAS), 'none'),
    cap: { style: oneOf(c.style, keys(CAPTION_STYLES), 'word'), font: oneOf(c.font, FAMILIES, 'auto'), size: num(c.size, .6, 1.8, 1), space: num(c.space, .4, 2, 1), color: color(c.color, 'auto'), hot: color(c.hot, 'auto'), bg: color(c.bg, 'auto'), box: flag(c.box, true), pos: oneOf(c.pos, ['bottom', 'middle', 'top'], 'bottom'), outline: flag(c.outline, false), shadow: flag(c.shadow, false) },
  };
}
// The people of the video. The look is a saved recipe, so they are the same in every scene and every session.
export function cleanCast(list) {
  const seen = new Set(); return (Array.isArray(list) ? list : []).map(obj).filter(c => typeof c.name === 'string' && c.name.trim()).slice(0, 40).map(c => { const { theme, avatar, captions, place, host, cap, fx, safe, names, ...look } = cleanLook(c.look), name = c.name.replace(/[|[\]\n;]/g, ' ').trim().slice(0, 40); return { id: name.normalize('NFC').toLowerCase(), name, build: oneOf(c.build, keys(BUILDS), 'adult'), voice: str(c.voice, 80), look }; }).filter(c => !seen.has(c.id) && seen.add(c.id));
}
// AI pictures: the look, the people who stay the same, and what each picture shows.
const cleanFilm = f => { if (!f || typeof f !== 'object') return null; if (f.look === 'toon') { const people = (Array.isArray(f.people) ? f.people : []).filter(p => p && typeof p.id === 'string').slice(0, 12).map(cleanPerson); const cast = (Array.isArray(f.cast) ? f.cast : []).filter(p => p && typeof p.name === 'string').slice(0, 10).map(cleanPerson); return { look: 'toon', people, ...(cast.length ? { cast } : {}), shots: (Array.isArray(f.shots) ? f.shots : []).filter(s => s && /^[\w-]{1,40}$/.test(s.id)).slice(0, 2400).map(s => cleanShot(s, people)) }; } const list = v => (Array.isArray(v) ? v : []).map(obj); return { look: oneOf(f.look, ['real', 'cartoon', 'book'], 'real'), ...(f.credit === 'pollinations.ai' ? { credit: f.credit } : {}), people: list(f.people).filter(p => typeof p.id === 'string' && typeof p.look === 'string').slice(0, 4).map(p => ({ id: p.id.slice(0, 20), look: p.look.slice(0, 600) })), shots: list(f.shots).filter(s => typeof s.id === 'string' && /^[\w-]{1,40}$/.test(s.id) && typeof s.prompt === 'string').slice(0, 200).map(s => ({ id: s.id, prompt: s.prompt.slice(0, 1500), short: str(s.short, 200), people: (Array.isArray(s.people) ? s.people : []).filter(x => typeof x === 'string').slice(0, 2) })) }; };
// Builds a safe project from anything: a saved one, an imported file, or an older version. Unknown fields are dropped.
export function cleanProject(p) {
  p = obj(p); const now = Date.now();
  return {
    format: FORMAT, version: VERSION,
    id: typeof p.id === 'string' && /^[a-z0-9]{6,30}$/.test(p.id) ? p.id : newId(),
    name: str(p.name, 120).trim() || 'Untitled video', created: num(p.created, 0, 9e15, now), updated: num(p.updated, 0, 9e15, now),
    shorts: { n: num(p.shorts?.n, 0, 10, 0) | 0, length: [30, 60, 90, 180].includes(+p.shorts?.length) ? +p.shorts.length : 60, end: flag(p.shorts?.end, true), endText: str(p.shorts?.endText, 600), link: /^https?:\/\/[^\s"<>]{4,290}$/i.test(p.shorts?.link || '') ? p.shorts.link : '', picks: (Array.isArray(p.shorts?.picks) ? p.shorts.picks : []).filter(x => Array.isArray(x) && x.length === 2 && x.every(t => typeof t === 'string')).slice(0, 10).map(x => x.map(t => t.slice(0, 60))) }, // clips for Shorts and Reels out of the whole video
    title: str(p.title, 90).replace(/\s+/g, ' ').trim(), opens: flag(p.opens, true), ending: flag(p.ending, !(p.version < 7)), endOwn: p.endOwn === true, endText: str(p.endText, 600), // the person's own title, and whether the video opens with it
    source: str(p.source, 200000), voice: str(p.voice, 80, '') || 'bn-BD-NabanitaNeural', rate: Math.round(num(p.rate, -50, 50, 0)), pitch: Math.round(num(p.pitch, -40, 40, 0)), volume: num(p.volume, .3, 1.5, 1),
    words: (Array.isArray(p.words) ? p.words : []).filter(w => Array.isArray(w) && typeof w[0] === 'string' && typeof w[1] === 'string').slice(0, 300).map(w => [w[0].slice(0, 60), w[1].slice(0, 120)]),
    shape: validShape(p.shape) ? p.shape : 'wide', musicLevel: num(p.musicLevel, 0, 1, .1), musicName: str(p.musicName, 200), tune: oneOf(p.tune, keys(TUNES), ''), duck: flag(p.duck, true),
    effects: num(p.effects, 0, 1.5, 1), even: flag(p.even, true), polish: flag(p.polish, !(p.version < 6)), actors: p.actors === true || p.actors === false ? p.actors : p.version < 7 ? false : null, story: num(p.story, 0, 1.5, p.version < 6 ? 0 : 1), cast: cleanCast(p.cast),
    film: cleanFilm(p.film), about: str(p.about, 1500), briefs: (Array.isArray(p.briefs) ? p.briefs : []).filter(b => Array.isArray(b) && typeof b[0] === 'string' && typeof b[1] === 'string').slice(0, 200).map(b => [b[0].slice(0, 5000), b[1].slice(0, 500)]),
    look: cleanLook(p.look, !(p.version < 4), !(p.version < 5)), // sound chosen by itself is new, so older projects start without it
  };
}
const toText = async blob => { const b = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
export async function packProject(project, files) {
  const assets = [];
  for (const [key, blob] of files) if (blob instanceof Blob) assets.push({ key, type: blob.type, data: await toText(blob) });
  return new Blob([JSON.stringify({ ...project, assets })], { type: 'application/json' });
}
export function unpackProject(text) {
  let raw; try { raw = JSON.parse(text); } catch { throw new Error('This is not a Kothachitro project file.'); }
  if (raw?.format !== FORMAT) throw new Error('This is not a Kothachitro project file.');
  if (raw.version > VERSION) throw new Error('This project was made by a newer Kothachitro. Update first, then open it.');
  const files = [];
  for (const a of Array.isArray(raw.assets) ? raw.assets : []) {
    if (typeof a?.key !== 'string' || !/^(img:|rec:|raw:|heard:|music$)/.test(a.key) || typeof a.data !== 'string' || !/^(image\/(png|jpeg|webp|gif|bmp|avif)|audio\/[\w.+-]+|video\/(mp4|webm)|application\/json)?$/.test(a.type)) continue;
    try { files.push([a.key, new Blob([Uint8Array.from(atob(a.data), c => c.charCodeAt(0))], { type: a.type })]); } catch { /* damaged asset: skip it, keep the project */ }
  }
  return { project: { ...cleanProject(raw), id: newId(), updated: Date.now() }, files };
}
// Undo and redo by whole snapshots: small, and it cannot get out of step.
export class History {
  constructor(first) { this.past = []; this.now = first; this.next = []; }
  push(s) { if (s === this.now) return; this.past.push(this.now); if (this.past.length > 100) this.past.shift(); this.now = s; this.next = []; }
  undo() { if (!this.past.length) return null; this.next.push(this.now); return this.now = this.past.pop(); }
  redo() { if (!this.next.length) return null; this.past.push(this.now); return this.now = this.next.pop(); }
}
