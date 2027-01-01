// Several videos at the same time. Each one is made in a hidden copy of the studio, so the person can go on with another video.
// The visible studio only keeps this list. A copy gets a snapshot, so changes made meanwhile never mix with a video that is being drawn.
import { $, el, ask, toast, phone, save, fileName } from './ui.js';
import { videos } from './store.js';
import { takeKeep, keepTakes } from './voices.js';
import { consent } from './story.js';

export const KEY = location.hash.match(/^#job=(\w+)$/)?.[1] || '';
export const hand = KEY && parent !== window ? parent.kothachitroJobs?.hand(KEY) : null; // only in a hidden copy
const LIVE = ['wait', 'prepare', 'draw'], list = [], made = new Map(), hears = new Set(), cores = navigator.hardwareConcurrency || 4;
let most = phone ? 1 : cores >= 8 && (navigator.deviceMemory || 8) >= 8 ? 2 : 1, lock = null, talk = Promise.resolve();
try { most = +localStorage.kothachitroAtOnce || most; } catch { /* private mode */ }

const isLive = j => LIVE.includes(j.state), tell = j => { remember(); keepAwake(); for (const f of hears) f(j); };
export const onJobs = f => hears.add(f);
export const live = () => list.filter(isLive);
export const jobOf = id => list.find(j => j.id === id && isLive(j)) || null;
// The scenes are still being written by the hidden copy, so the studio must not change the same project.
export const isLocked = id => { const j = jobOf(id); return !!j && j.mode !== 'make' && j.state !== 'draw'; };
export const madeFor = id => made.get(id) || { result: null, posts: [] };
export const forgetMade = id => { const m = made.get(id); if (!m) return; for (const r of [m.result, ...m.posts]) if (r) URL.revokeObjectURL(r.url); made.delete(id); };

export function addJob({ id, name, mode, ai = false, list: shapes = null, settings, live: snap = null }) {
  if (jobOf(id)) return null; for (let i = list.length; i--;) if (list[i].id === id) list.splice(i, 1); // an old line about the same video goes away
  const j = { key: Math.random().toString(36).slice(2, 10), id, name, mode, ai, shapes, settings, snap, state: 'wait', note: '', value: 0, tab: '', frame: null, at: Date.now() };
  j.stop = { abort: () => stopJob(j) }; list.push(j); next(); tell(j); return j;
}
function next() { while (live().filter(j => j.state !== 'wait').length < most) { const j = list.find(j => j.state === 'wait'); if (!j) return; start(j); } }
function start(j) {
  j.state = 'prepare'; j.note = 'Getting ready.';
  const f = j.frame = el('iframe', { title: 'A video being made', className: 'worker', src: `${location.pathname}${location.search}#job=${j.key}`, tabIndex: -1 }); f.setAttribute('aria-hidden', 'true'); document.body.append(f);
  j.timer = setTimeout(() => { if (!j.met) finish(j, 'failed', 'It could not be started. Reload the page and try again.'); }, 90000);
}
function finish(j, state, note) {
  if (!isLive(j)) return; clearTimeout(j.timer); j.state = state; j.note = note; j.value = state === 'done' ? 1 : j.value; j.snap = null; const f = j.frame; j.frame = null; setTimeout(() => f?.remove(), 400); // the copy may still be tidying up
  next(); tell(j);
}
export function stopJob(j) { if (!isLive(j)) return; try { j.frame?.contentWindow?.kothachitro?.job?.stop.abort(); } catch { /* it had not started */ } finish(j, 'stopped', j.posts?.length ? 'The videos that were ready are kept.' : ''); }
export const stopAll = () => live().forEach(stopJob);
export const dropJob = id => { const j = jobOf(id); if (j) stopJob(j); for (let i = list.length; i--;) if (list[i].id === id) list.splice(i, 1); forgetMade(id); tell(null); };

// What a hidden copy may ask of the visible studio.
globalThis.kothachitroJobs = { hand(key) {
  const j = list.find(x => x.key === key && isLive(x)); if (!j) return null; const alive = () => isLive(j);
  return { id: j.id, mode: j.mode, ai: j.ai, shapes: j.shapes, settings: j.settings, snap: j.snap, takes: takeKeep(), consent: consent(),
    met() { j.met = true; },
    note(text, value) { if (!alive()) return; if (text) j.note = text; if (value !== undefined) j.value = value; tell(j); },
    drawing() { if (!alive()) return; j.state = 'draw'; tell(j); },
    // questions are shown here, one after another, with the name of the video they are about
    ask(q) { return talk = talk.catch(() => {}).then(() => alive() ? ask({ ...q, text: `For “${j.name}”. ${q.text || ''}` }) : null); },
    agreed(c) { consent(c); },
    async made(r) { // one finished file
      if (!alive()) return; const { video, blob, timeline, url, kept: place, ...rest } = r, kept = place && await videos.get(place).catch(() => null), own = { ...structuredClone(rest), kept: place, video: structuredClone({ ...video, timeline: { ...video.timeline, scenes: video.timeline.scenes.map(s => ({ ...s, take: { ...s.take, buffer: null } })) } }), blob: kept?.blob || blob };
      own.timeline = own.video.timeline; own.url = URL.createObjectURL(own.blob); if (!j.fresh) { if (!own.keys) forgetMade(j.id); j.fresh = true; } const m = made.get(j.id) || { result: null, posts: [] }; if (own.keys) { const old = r => own.clip ? r.clip && (own.clip.n === 0 || r.clip.n === own.clip.n) : !r.clip && r.shape === own.shape; for (const r of m.posts) if (old(r)) URL.revokeObjectURL(r.url); m.posts = [...m.posts.filter(r => !old(r)), own]; j.posts = m.posts; } else m.result = own; made.set(j.id, m); j.file = own; tell(j);
    },
    end({ ok, note, tab, takes }) { if (takes) keepTakes(takes); if (tab) j.tab = tab; finish(j, ok ? 'done' : 'failed', note); } };
} };

// Videos that were still being made when the page closed can be started again.
function remember() { try { const l = live(); if (l.length) localStorage.kothachitroJobs = JSON.stringify(l.map(({ id, name, mode, ai, shapes, settings, state }) => ({ id, name, mode: mode === 'auto' && state === 'draw' ? 'make' : mode, ai, shapes, settings }))); else delete localStorage.kothachitroJobs; } catch { /* only a reminder */ } }
export function cutOff() { if (live().length) return []; try { return JSON.parse(localStorage.kothachitroJobs || '[]'); } catch { return []; } }
export const forgetCutOff = () => { try { delete localStorage.kothachitroJobs; } catch { /* fine */ } };
async function keepAwake() { if (live().length && !document.hidden) { if (!lock) { lock = 'asking'; lock = await navigator.wakeLock?.request('screen').catch(() => null) || null; lock?.addEventListener?.('release', () => { lock = null; }); if (!live().length) { lock?.release?.().catch(() => {}); lock = null; } } } else if (lock?.release) { lock.release().catch(() => {}); lock = null; } }
if (!KEY) { document.addEventListener('visibilitychange', keepAwake); addEventListener('beforeunload', e => { if (live().length) e.preventDefault(); }); }

// ---------- the list the person sees ----------
export function setupJobs(open, home) {
  const chips = document.querySelectorAll('.jobchip'), tray = $('tray'), box = $('jobBox'); let shown = false;
  const plain = { wait: 'Waiting for its turn', prepare: '', draw: '', done: 'Ready', failed: 'Needs you', stopped: 'Stopped' };
  const rows = new Map(); // each line stays in place, so a button is never replaced under the finger
  const row = (j, place) => {
    const k = place + j.key; let r = rows.get(k);
    if (!r || r.state !== j.state + !!j.file) {
      const bar = el('progress', { max: 1, 'aria-label': `Progress of ${j.name}` }), note = el('small', { role: 'status' }), locked = isLocked(j.id), acts = [];
      if (j.state === 'done') { if (j.file && j.mode !== 'plan') acts.push(el('button', { className: 'main', textContent: 'Watch', onclick: () => { hide(); open(j.id, { tab: 'make' }); } }), el('button', { textContent: 'Save', onclick: () => save(j.file.blob, fileName(j.name) + '.' + j.file.ext) })); else acts.push(el('button', { className: 'main', textContent: 'Open', onclick: () => { hide(); open(j.id, { tab: 'scenes' }); } })); }
      else if (j.state === 'failed') acts.push(el('button', { className: 'main', textContent: 'Open', onclick: () => { hide(); open(j.id, { tab: j.tab || 'make' }); } }));
      else if (j.state !== 'stopped' && !locked) acts.push(el('button', { textContent: 'Open', onclick: () => { hide(); open(j.id, {}); } }));
      acts.push(isLive(j) ? el('button', { textContent: 'Stop', 'aria-label': `Stop ${j.name}`, onclick: () => stopJob(j) }) : el('button', { className: 'ghost', textContent: 'Clear', 'aria-label': `Remove ${j.name} from this list`, onclick: () => { list.splice(list.indexOf(j), 1); tell(null); } }));
      r = { state: j.state + !!j.file, bar, note, el: el('li', { className: j.state }, el('div', {}, el('b', { textContent: j.name }), note, isLive(j) ? bar : ''), el('div', { className: 'row' }, ...acts)) }; rows.set(k, r);
    }
    r.note.textContent = [plain[j.state], j.state === 'done' ? '' : j.note].filter(Boolean).join('. ').replace('..', '.'); if (j.state === 'prepare' && !j.value) r.bar.removeAttribute('value'); else r.bar.value = j.value; return r.el;
  };
  const same = (parent, kids) => { if (kids.length !== parent.children.length || kids.some((k, i) => parent.children[i] !== k)) parent.replaceChildren(...kids); };
  const speed = () => phone ? '' : el('label', { className: 'inline' }, 'Make at the same time', (() => { const s = el('select', { onchange: () => { most = +s.value; try { localStorage.kothachitroAtOnce = most; } catch { /* private mode */ } next(); tell(null); } }, ...[1, 2, 3].map(n => new Option(n === 1 ? '1 video' : `${n} videos`, n))); s.value = most; return s; })());
  const trayList = el('ul', { className: 'jobs' }), homeList = el('ul', { className: 'jobs' });
  tray.append(el('div', { className: 'row trayhead' }, el('h2', { textContent: 'Your videos in the making' }), el('span', { className: 'grow' }), el('button', { className: 'ghost', textContent: 'Close', onclick: () => hide() })), trayList, el('div', { className: 'row' }, el('button', { className: 'main', id: 'another', textContent: 'Start another video', onclick: () => { hide(); home(true); } }), speed()));
  const head = el('h2'), tip = el('p', { textContent: 'You can start or edit another video meanwhile. Keep this page open.' }); box.append(head, homeList, tip, speed());
  const hide = () => { shown = false; tray.hidden = true; chips.forEach(c => c.setAttribute('aria-expanded', 'false')); };
  const paint = () => {
    const l = live(), v = l.reduce((a, j) => a + j.value, 0) / (l.length || 1), ready = list.filter(j => j.state === 'done').length, bad = list.filter(j => j.state === 'failed').length;
    for (const c of chips) { c.hidden = !list.length; c.classList.toggle('working', !!l.length); const [long, short, end] = l.length ? [`Making ${l.length} video${l.length > 1 ? 's' : ''}: `, `${Math.round(v * 100)}%`, ''] : bad ? ['', bad, ` need${bad > 1 ? '' : 's'} you`] : ready ? ['', ready, ' ready'] : ['', '', 'Stopped']; c.setAttribute('aria-label', `${long}${short}${end}`); c.replaceChildren(...(short === '' ? [end] : [el('span', { textContent: long }), String(short), el('span', { textContent: end })])); c.dataset.kind = l.length ? '' : bad ? 'bad' : 'ready'; }
    const newest = [...list].sort((a, b) => isLive(b) - isLive(a) || (isLive(a) ? a.at - b.at : b.at - a.at)); same(trayList, newest.map(j => row(j, 'tray'))); same(homeList, newest.map(j => row(j, 'home'))); box.hidden = !list.length; head.textContent = l.length ? 'Being made now' : 'Just made'; tip.hidden = !l.length; if (!list.length && shown) hide(); for (const k of rows.keys()) if (!list.some(j => k.endsWith(j.key))) rows.delete(k);
    globalThis.AndroidApp?.working(l.length, Math.round(v * 100));
    document.title = `${l.length ? `(${Math.round(v * 100)}%) ` : ready && document.hidden ? '(Ready) ' : ''}${document.title.replace(/^\((?:\d+%|Ready)\) /, '')}`;
  };
  chips.forEach(c => { c.onclick = () => { shown = tray.hidden; tray.hidden = !shown; if (shown) toast(''); chips.forEach(x => x.setAttribute('aria-expanded', shown)); if (shown) tray.querySelector('button').focus(); }; });
  addEventListener('keydown', e => { if (e.key === 'Escape' && shown) { hide(); e.stopPropagation(); } }, true); document.addEventListener('visibilitychange', paint);
  onJobs(j => { paint(); if (j && !isLive(j) && !j.told) { j.told = true; if (j.state !== 'stopped') toast(j.state === 'done' ? j.mode === 'plan' ? `The storyboard of “${j.name}” is ready.` : `“${j.name}” is ready.` : `“${j.name}” needs you: ${j.note}`); } }); paint(); return paint;
}
