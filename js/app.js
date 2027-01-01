import { $, el, icon, mmss, ask, toast, phone, hooks } from './ui.js';
import { hand, KEY, addJob, jobOf, live, isLocked, madeFor, onJobs, setupJobs } from './jobs.js';
import { parseScript, toBlocks, isBangla, recKey, writeBlock, ENDING, isEnding } from './script.js';
import { newTakeId } from './duo.js';
import { buildTimeline, renderFrame } from './render.js';
import * as A from './audio.js';
import { exportVideo, frameSize, dropStored, srt } from './export.js';
import { cleanProject, newId, History } from './project.js';
import { projects, videos, assets, migrate } from './store.js';
import { loadFonts } from './fonts.js';
import { server, connect, isHuman, isPaid, spare, makeVoices, takeFor, recordings, forgetClone, forgetTake, nearest, recorded, heardTake, keepTakes, takeKeep } from './voices.js';
import { listen, canHear, rest, clearVoice, canClear, soundAdvice } from './local.js';
import { matchTimes, toText, cutPoints } from './heard.js';
import { PLACES_TO_POST } from './social.js';
import { kitFor, channel } from './post-kit.js';
import { clipsOf } from './clips.js';
import { shortWords, tailFor } from './endings.js';
import { PLACES } from './ending.js';
import { inside, tellHome } from './studio.js';
import { setupHome } from './home.js';
import { setupMove } from './moved.js';
import { connectAI } from './ai.js';
import { THEMES } from './themes.js';
import { runCheck, fixAll } from './check.js';
import { planAll } from './board.js';
import { setEnding, makeFilm, agree, canStory, canHearOnline, plannerSays, consent } from './story.js';
import { makePanels, TABS } from './panels.js';
import { makeTimeline } from './timeline.js';
import { setupPlacing } from './place.js';
import { buffer as sounds } from './music.js';
import { score } from './foley.js';

const view = $('view'), g = view.getContext('2d', { alpha: false });
let time = 0, playFrom = null, playing = null, busy = false, music = null, tab = 'script', history = null, sizes = {};
try { sizes = JSON.parse(localStorage.kothachitroExport || '{}'); } catch { /* private mode */ }
const app = {
  version: 0, report: null, checking: '', lastPlan: null, element: null, hits: null, p: null, scenes: [], problems: [], selected: 0, media: new Map(), video: null, job: null, result: null, posts: [], settings: { quality: phone ? '720' : '1080', fps: '30', light: (navigator.deviceMemory || 8) <= 3, ...sizes },
  wide: () => getComputedStyle($('inspect')).display !== 'none',
  saveSettings(s) { app.settings = s; try { localStorage.kothachitroExport = JSON.stringify(s); } catch { /* private mode */ } },
};

// ---------- changes, saving, undo ----------
const core = () => { const { id, name, created, updated, format, version, musicName, ...rest } = app.p; return JSON.stringify(rest); };
let saveTimer, stepTimer, drawTimer;
let frozen = !!hand && hand.mode === 'make'; // a hidden copy that only draws never writes to the project
async function saveNow() {
  clearTimeout(saveTimer); saveTimer = null; if (!app.p || frozen) return;
  try { await projects.set(app.p.id, app.p); $('saved').textContent = 'Saved'; } catch (e) { $('saved').textContent = 'Not saved'; toast(`This change could not be saved: ${e.message}`); }
}
function saveSoon() { app.p.updated = Date.now(); $('saved').textContent = 'Saving'; clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 500); }
function step() { clearTimeout(stepTimer); stepTimer = null; history.push(core()); undoButtons(); }
app.commit = () => { if (stepTimer) step(); }; // a finished action is one undo step of its own
const undoButtons = () => { $('undo').disabled = !history.past.length; $('redo').disabled = !history.next.length; };
app.change = (part, { select } = {}) => {
  pause(); Object.assign(app.p, part); saveSoon(); clearTimeout(stepTimer); stepTimer = setTimeout(step, 600); $('undo').disabled = false;
  if (select !== undefined) { const moved = select !== app.selected || toBlocks(app.p.source).length !== app.scenes.length; app.selected = select; clearTimeout(drawTimer); if (moved) app.element = null; refresh(); if (moved) { jump(select); app.showPanel(); } else if (sceneAt() !== select) jump(select); return; }
  if ('source' in part) { clearTimeout(drawTimer); drawTimer = setTimeout(async () => { await loadRecordings(); refresh(); inspector(); }, 180); } else refresh();
};
function travel(way) {
  if (stepTimer) step();
  const s = history[way](); if (!s) return;
  pause(); Object.assign(app.p, JSON.parse(s)); saveSoon(); undoButtons(); loadRecordings().then(() => { refresh(); app.showPanel(); });
}

// ---------- preview ----------
function refresh() {
  const r = parseScript(app.p.source); app.scenes = r.scenes; app.problems = r.problems;
  app.selected = Math.max(0, Math.min(app.selected, app.scenes.length - 1));
  app.video = { timeline: buildTimeline(app.scenes, app.scenes.map(s => takeFor(app.p, s) || A.silentTake(s.speech)), app.p.shape, app.p.look), look: app.p.look, shape: app.p.shape, media: app.media, cast: app.p.cast, title: app.p.opens ? app.p.title : '', credit: app.p.film?.credit, toon: app.p.film?.look === 'toon' ? app.p.film : null, end: endCard(app.p) };
  const [w, h] = frameSize(app.p.shape, app.settings.light ? 432 : 720); if (view.width !== w || view.height !== h) { view.width = w; view.height = h; }
  const mark = JSON.stringify([{ ...app.p, updated: 0 }, app.settings, [...app.media.keys()], app.video.timeline.scenes.map(s => [!!s.take.buffer, s.duration])]); if (mark !== app.mark) { app.mark = mark; app.version++; } // so a check stays valid until the video really changes
  if ($('problems')) $('problems').textContent = app.problems.join('\n');
  $('strip').replaceChildren(...app.scenes.map((s, i) => { const ready = !s.speech || !!takeFor(app.p, s); return el('button', { className: ready ? 'ready' : '', title: ready ? 'Voice ready' : 'No voice yet', textContent: `${i + 1}. ${s.heading || s.speech || 'Scene'}`, onclick: () => app.selectScene(i, true) }); }));
  $('openMake').disabled = !app.scenes.length; draw(); timeline();
}
app.refresh = refresh; app.tab = () => tab;
// Choosing a style brings its own way of captioning; colours the person picked stay.
app.useStyle = k => { const l = app.p.look, was = THEMES[l.theme]?.capStyle; app.change({ look: { ...l, theme: k, cap: { ...l.cap, style: l.cap.style === was || l.cap.style === 'word' ? THEMES[k].capStyle : l.cap.style } } }); };
app.pictureFile = k => assets(app.p.id).get('img:' + k);
app.checkInput = () => ({ video: app.video, problems: app.problems, sound: sound(), settings: app.settings, ops: { ...app.ops, useHeard: app.useHeard, voices: async again => { if (again) app.scenes.forEach(s => forgetTake(app.p, s)); const why = await app.voices(); if (why) throw new Error(why); }, look: part => app.change({ look: { ...app.p.look, ...part } }), change: part => app.change(part), settings: part => { app.saveSettings({ ...app.settings, ...part }); refresh(); } } });
// Auto mode: plan, voices, check, repair, video. It stops and says why when something needs the person.
app.auto = async useAI => {
  try {
    if (app.p.film) { // the voice comes first, because its length decides how many pictures there are
      const toon = app.p.film.look === 'toon'; if (!toon && !canStory()) { go('scenes'); return toast('AI pictures need both free keys. Add them in AI settings on the first screen.'); } if ((!toon || canHearOnline()) && !await agree(false, toon) && !toon) return go('scenes');
      const why = await app.voices(); if (why) { go('voice'); return toast(why); } go('scenes'); if (!await makeFilm(app)) return;
    } else { toast('Planning the scenes'); if (!await planAll(app, useAI)) return go('scenes'); }
    if (app.p.ending && !app.scenes.some(isEnding)) setEnding(app, true);
    const why = await app.voices(); if (why) { go('voice'); return toast(why); }
    go('make'); const r = await runCheck(app); if (r?.found.some(f => f.fix && f.level !== 'suggestion')) await fixAll(app);
    if (!app.report || app.report.found.some(f => f.level === 'critical')) return toast('Some things must be fixed before the video can be made. They are listed here.');
    await app.make({ quality: +app.settings.quality, fps: +app.settings.fps });
  } catch (e) { toast(e.message); if (app.p) app.showPanel(); }
};
const timeline = () => tl.set({ timeline: app.video.timeline, selected: app.selected, music: app.p.musicName || (app.p.tune && 'Kothachitro tune'), time: () => time, follow: () => !!playing }) || tl.head(time);
function draw() {
  time = Math.max(0, Math.min(time, app.video.timeline.duration)); app.hits = playing ? null : []; renderFrame(g, app.video, time, app.hits); if (!playing) outline();
  const d = app.video.timeline.duration; $('clock').textContent = `${mmss(time)} / ${mmss(d)}`; $('seek').value = d ? time / d * 1000 : 0; tl.head(time);
  const i = sceneAt(); [...$('strip').children].forEach((b, j) => { if (b.classList.toggle('now', j === i) && playing && playing.shown !== i) { playing.shown = i; $('strip').scrollTo({ left: b.offsetLeft - 60 }); } });
}
const sceneAt = () => app.video.timeline.scenes.findIndex(s => time < s.end);
const sound = () => ({ music: music || (app.p.tune ? sounds('tune', app.p.tune) : null), level: app.p.musicLevel, duck: app.p.duck, volume: app.p.volume, effects: app.p.effects, even: app.p.even, polished: app.p.polish, story: storySound(), storyLevel: app.p.story });
const storySound = () => { if (!app.p.story || !app.video.toon) return null; const t = app.video.timeline; if (scored?.t !== t || scored.f !== app.p.film) scored = { t, f: app.p.film, s: score(t, app.p.film) }; return scored.s; }; let scored = null; app.storySound = storySound;
let heard = null;
app.hush = () => { try { heard?.stop(); } catch { /* ended */ } heard = null; };
app.hear = (b, level = 1) => { pause(); app.hush(); const ctx = A.audioContext(), n = ctx.createBufferSource(), v = ctx.createGain(); ctx.resume(); v.gain.value = level; n.buffer = b; n.connect(v).connect(ctx.destination); n.start(); heard = n; };
app.setTune = async k => { if (app.p.musicName) await app.setMusic(null); app.change({ tune: k }); app.showPanel(); };
const seek = t => { pause(); playFrom = null; time = t; draw(); };
// Jump to where the scene's drawing can be seen, not to its empty first moment.
const jump = i => { const s = app.video.timeline.scenes[i]; if (s) seek(Math.min(s.end - .4, s.start + (s.reveals.at(-1) ?? .1) + .7)); if (s) playFrom = s.start; }; // Play still starts from the beginning of the scene
app.showScene = i => jump(i);
app.selectScene = (i, go) => { if (i !== app.selected) app.element = null; app.selected = i; const s = app.video.timeline.scenes[i]; if (go && s) { if (playing) { seek(s.start + .02); play(); } else jump(i); } timeline(); if (tab === 'scenes') app.showPanel(); else inspector(); };
app.followCursor = t => { const i = toBlocks(t.value.slice(0, t.selectionStart) + '\u200b').length - 1; if (i !== app.selected && app.scenes[i]) { app.selected = i; if (!playing) jump(i); timeline(); inspector(); } };
function setPlay(on) { $('play').replaceChildren(icon(on ? 'pause' : 'play')); $('play').setAttribute('aria-label', on ? 'Pause' : 'Play'); }
function pause() { if (!playing) return; playing.nodes.forEach(n => { try { n.stop(); } catch { /* ended */ } }); cancelAnimationFrame(playing.raf); playing = null; setPlay(false); }
app.pause = pause;
app.voices = async () => {
  const make = () => makeVoices(app.p, app.scenes, (a, b, text) => { toast(text || `Making voices: ${a} of ${b}`); if (!text) refresh(); }); let problem = await make(), swapped = '';
  // The free human voice has a daily limit. The video is still finished, in one voice from start to end, and the change is said.
  if (problem && isHuman(app.p.voice)) { const v = spare(app.p.voice, app.p.source), why = problem.replace(/[.\s]*$/, '.'); app.change({ voice: v }); swapped = `The human voice could not be used: ${why} This video uses “${server.voices[v] || v}” instead. You can choose the human voice again under Voice.`; problem = await make(); }
  if (swapped) app.swapped = swapped;
  const lost = [...new Set(app.scenes.flatMap(s => takeFor(app.p, s)?.lost || []))];
  toast(problem || swapped || (lost.length ? `The offline voice cannot read: ${lost.slice(0, 5).join(', ')}. Add them under Voice, “Fix how a word is said”.` : '')); refresh(); return problem;
};
async function play() {
  if (busy || !app.scenes.length) return;
  const ctx = A.audioContext(), id = app.p.id; ctx.resume(); busy = true; $('play').disabled = true;
  try { const problem = await app.voices(); if (problem) toast(`${problem} Playing without it.`); } finally { busy = false; $('play').disabled = false; }
  if (app.p?.id !== id || $('studio').hidden) return;
  if (playFrom !== null) { time = playFrom; playFrom = null; }
  if (time >= app.video.timeline.duration - .05) time = 0;
  app.hush(); const from = time, t0 = ctx.currentTime + .06, d = app.video.timeline.duration, lag = ctx.outputLatency || 0;
  playing = { nodes: A.schedule(ctx, ctx.destination, app.video.timeline, sound(), from, d, t0) }; setPlay(true);
  const tick = () => { if (!playing) return; time = Math.max(from, from + ctx.currentTime - t0 - lag); if (time >= d) { pause(); draw(); return; } draw(); playing.raf = requestAnimationFrame(tick); }; tick();
}

// ---------- pictures, music, recordings ----------
const box = () => assets(app.p.id);
app.addPictures = async list => { let last = ''; for (const f of list) { const name = f.name.replace(/\.\w+$/, '').replace(/[[\]|:;>\n]/g, ' ').trim() || 'picture'; try { app.media.set(name, await createImageBitmap(f)); last = name; } catch { toast(`${f.name} is not a picture this browser can open.`); continue; } await box().set('img:' + name, f).catch(() => toast('The picture works now, but there was no space to save it.')); } refresh(); return last; };
app.removePicture = async k => { app.media.delete(k); await box().del('img:' + k); refresh(); app.showPanel(); };
app.setMusic = async f => {
  pause();
  if (f) { try { music = await A.decode(await f.arrayBuffer()); } catch { return toast('That music file could not be read.'); } await box().set('music', f).catch(() => toast('The music works now, but there was no space to save it.')); } else { music = null; await box().del('music'); }
  app.p.musicName = f ? f.name : ''; if (f) app.p.tune = ''; saveSoon(); refresh(); app.showPanel();
};
const saveHeard = (k, heard) => box().set('heard:' + k, new Blob([JSON.stringify(heard)], { type: 'application/json' })).catch(() => {});
app.cleaned = new Set(); // recordings whose noise was taken out, with the original kept
const clearing = (step, v) => toast(step === 'load' ? `Getting the sound cleaner ready: ${Math.round(v * 100)}%` : `Clearing up the sound: ${Math.round(v * 100)}%`);
app.clear = async b => { try { const c = await clearVoice(b, clearing); return c; } catch (e) { console.warn('The sound was not cleaned:', e.message); return b; } };
// A new recording from the microphone or a file: cleaned first, then kept.
app.newRecording = async (s, b) => { const c = await app.clear(b), say = soundAdvice(c.report); await app.addRecording(s, c); if (say) toast(say); };
// Between the cleaned sound and the original, both ways. The times of the words stay the same.
app.swapSound = async s => { const k = recKey(s), take = recorded(s); if (!take?.buffer) return; let b; if (app.cleaned.has(k)) { const raw = await box().get('raw:' + k); if (!raw) return; b = await A.decode(await raw.arrayBuffer()); } else { b = await app.clear(take.buffer); if (!b.raw) return toast('The sound could not be cleaned here.'); } await app.addRecording(s, b, take.heard); app.showPanel(); };
app.canClear = canClear;
app.addRecording = async (s, b, heard) => { const k = recKey(s); recordings.set(k, heardTake(s.speech, b, heard)); await box().del('heard:' + k).catch(() => {}); await box().set('rec:' + k, A.toWav(b)).catch(() => toast('The recording works now, but there was no space to save it.')); if (b.raw) await box().set('raw:' + k, A.toWav(b.raw)).catch(() => {}); else await box().del('raw:' + k).catch(() => {}); app.cleaned[b.raw ? 'add' : 'delete'](k); if (heard) await saveHeard(k, heard); refresh(); if (!heard) { if (tab === 'voice') app.showPanel(); await app.readRecording(s); } };
// Subtitles for a recording: the recording is listened to on this device, and every written word gets the time it was really said.
const langOf = t => isBangla(t) ? 'bn' : 'en';
app.readRecording = async s => {
  const k = recKey(s), take = recordings.get(k), lang = langOf(s.speech), id = app.p.id; if (!take?.buffer || take.heard || !canHear(lang)) return false;
  try { const heard = await listen(take.buffer, lang, (step, v) => toast(step === 'load' ? `Getting the listener ready: ${Math.round(v * 100)}%` : 'Listening to your recording')); if (app.p?.id !== id || recordings.get(k) !== take) return false; recordings.set(k, heardTake(s.speech, take.buffer, heard)); await saveHeard(k, heard); refresh(); toast(!heard.length ? 'No words were heard in that recording.' : recordings.get(k).differs ? 'What you said is different from the script. See the Voice panel.' : 'Subtitles now follow your voice.'); return true; } catch (e) { toast(`Your recording is saved, but it could not be read for subtitles: ${e.message}`); return false; }
};
// A scene that is cut in two takes its recording along: each half gets its own part of the sound.
app.splitRecording = (s, first, second) => {
  const r = recorded(s); if (!r?.buffer) return null; const m = matchTimes(first + ' ' + second, r.heard || []).words, n = first.split(/\s+/).length, w = m.length ? m : r.words, x = w[n] ? (w[n - 1].end + w[n].start) / 2 : r.buffer.duration / 2, D = r.buffer.duration;
  return [[first, 0, x], [second, x, D]].map(([text, a, b]) => { const id = newTakeId(), buf = A.slice(r.buffer, a, b), heard = r.heard?.filter(w => (w.start + w.end) / 2 >= a && (w.start + w.end) / 2 < b).map(w => ({ ...w, start: Math.max(0, w.start - a), end: Math.min(b - a, w.end - a) })); recordings.set('@' + id, heardTake(text, buf, heard)); if (app.cleaned.has(recKey(s))) { app.cleaned.add('@' + id); box().get('raw:' + recKey(s)).then(async w => w && box().set('raw:@' + id, A.toWav(A.slice(await A.decode(await w.arrayBuffer()), a, b)))).catch(() => app.cleaned.delete('@' + id)); } box().set('rec:@' + id, A.toWav(buf)).catch(() => toast('There was no space to save the two halves of the recording.')); if (heard) saveHeard('@' + id, heard); return id; });
};
app.readAll = async () => { for (const s of app.scenes) if (recordings.has(recKey(s))) await app.readRecording(s); app.showPanel(); };
// The person said something else than was written: their own words become the text and the subtitle.
app.useHeard = async i => {
  const s = app.scenes[i], take = s && recorded(s); if (!take?.heard?.length) return; const text = toText(take.heard).replace(/[[\]#]/g, ''), old = s.speech; app.commit(); app.ops.put(i, { speech: text, caption: '' }); app.commit(); const now = app.scenes[i]?.speech; if (!now || now === old) return;
  await app.addRecording(app.scenes[i], take.buffer, take.heard); app.showPanel(); toast('The scene now has the words you said. Check the spelling of names.');
};
app.removeRecording = async s => { const k = recKey(s); recordings.delete(k); await box().del('rec:' + k); await box().del('raw:' + k); app.cleaned.delete(k); await box().del('heard:' + k); refresh(); app.showPanel(); };
app.addWhole = async f => {
  const { mono } = await import('./voices.js'), list = app.scenes.filter(s => s.speech); if (!list.length) return toast('Write the script first.');
  try {
    const whole = await app.clear(mono(await A.decode(await f.arrayBuffer()))), texts = list.map(s => s.speech), lang = langOf(texts.join(' ')); // cut by the words that were said; by pauses alone when that is not possible
    if (canHear(lang)) try { const cutUp = byWords(whole, await listen(whole, lang, (step, v) => toast(step === 'load' ? `Getting the listener ready: ${Math.round(v * 100)}%` : `Listening: ${Math.round(v * 100)}%`)), texts); if (cutUp) { for (let i = 0; i < list.length; i++) await app.addRecording(list[i], cutUp[i].buffer, cutUp[i].heard); app.showPanel(); return toast(`Found your ${list.length} scenes in the recording. Subtitles follow your voice.`); } } catch (e) { console.warn('Listening failed, cutting by pauses:', e.message); }
    const parts = A.splitRecording(whole, texts); if (!parts) return toast(`Not enough pauses to find ${list.length} scenes. Pause for a second between scenes, or record them one by one.`); for (let i = 0; i < list.length; i++) await app.addRecording(list[i], parts[i]); app.showPanel(); toast(`Split into ${parts.length} scenes. Play it to check the cuts.`); } catch { toast('That file has no sound this browser can read. Try MP3, M4A or WAV.'); }
};
const byWords = (b, heard, texts) => { const p = cutPoints(texts, heard, A.speechSpans(A.loudness(b)), b.duration); return p && texts.map((_, i) => { const [x, y] = [p.cuts[i], p.cuts[i + 1]]; return { buffer: A.slice(b, x, y), heard: heard.filter(w => (w.start + w.end) / 2 >= x && (w.start + w.end) / 2 < y).map(w => ({ ...w, start: Math.max(0, w.start - x), end: Math.min(y - x, w.end - x) })) }; }); };
app.byWords = byWords;
async function loadRecordings() { for (const s of parseScript(app.p.source).scenes) { const k = recKey(s); if (!s.speech || recordings.has(k)) continue; const b = await box().get('rec:' + k).catch(() => null); if (b && await box().get('raw:' + k).catch(() => null)) app.cleaned.add(k); if (b) try { const sound = await A.decode(await b.arrayBuffer()), h = await box().get('heard:' + k).catch(() => null); recordings.set(k, heardTake(s.speech, sound, h ? JSON.parse(await h.text()) : undefined)); } catch { /* unreadable */ } } }
app.saveSample = async (b, text, consent) => { const url = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(A.toWav(b)); }), r = await fetch('api/my-voice', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ wav: url.split(',')[1], text, consent }) }); if (!r.ok) return toast((await r.json()).error); server.mine = true; forgetClone(); app.change({ voice: 'mine' }); };
app.deleteSample = async () => { await fetch('api/my-voice', { method: 'DELETE' }); server.mine = false; forgetClone(); if (app.p.voice === 'mine') app.change({ voice: nearest('bn-BD-NabanitaNeural') }); app.showPanel(); };

// ---------- making the video ----------
// In the studio, a video goes on the list of videos in the making (jobs.js). A hidden copy does the work.
async function queue(list, quality, fps) {
  if (app.job || !app.scenes.length) return; pause(); if (stepTimer) step(); await saveNow();
  const job = addJob({ id: app.p.id, name: app.p.name, mode: 'make', list, settings: { ...app.settings, quality, fps }, live: { p: structuredClone(app.p), media: new Map(app.media), recordings: new Map(recordings), music, planner: app.planner, swapped: app.swapped } });
  if (job) { if (!list.every(x => x.keys || x.shorts)) { app.result = null; app.posts = []; } app.showPanel(); toast('The video is being made. You can go on, or start another video, meanwhile.'); }
}
if (!hand) Object.defineProperty(app, 'job', { get: () => app.p ? jobOf(app.p.id) : null });
const makeAll = (...a) => hand ? drawAllShapes(...a) : queue(...a);
// One video, in the size you see. Another size is made only when it is asked for: drawn again for that frame, with the same voice and pictures, so nothing is cut off.
app.make = ({ quality, fps }) => makeAll([{ shape: app.p.shape }, ...(app.p.shorts.n ? [{ shorts: true }] : [])], quality, fps);
app.cutShorts = () => makeAll([{ shorts: true }], +(app.result?.quality || app.settings.quality), +(app.result?.fps || app.settings.fps));
app.playPart = async (from, to) => { pause(); app.hush(); seek(from); clearTimeout(app.partStop); await play(); const watch = () => { if (!playing) return; if (time >= to) return pause(); app.partStop = setTimeout(watch, 60); }; watch(); };
app.clips = () => clipsOf(app.p, app.video.timeline);
app.resize = shape => makeAll([{ shape, keys: Object.keys(PLACES_TO_POST).filter(k => PLACES_TO_POST[k].shape === shape) }], +(app.result?.quality || app.settings.quality), +(app.result?.fps || app.settings.fps));
// Who the ending is for. It is drawn the same way in every style.
function endCard(p) { const ch = channel(); return { name: ch.name, places: PLACES.filter(k => ch[k]), scary: (p.film?.shots || []).filter(x => x.mood === 'scary').length > 1 }; }
// The last seconds of every short: where the whole story is. Its voice is made once; without a free voice the words are only shown.
async function shortCard(app, clips) {
  const ch = channel(); if (!app.p.shorts.end || !ch.name && !ch.youtube) return null; const speech = shortWords(app.p), s = parseScript(writeBlock({ heading: '', visual: `[shots: ${ENDING} @0]`, voice: '', speech, set: { go: 'none', hold: 1 } })).scenes[0];
  if (!isHuman(app.p.voice) && !isPaid(app.p.voice) && app.p.voice !== 'mine') await makeVoices(app.p, [s], () => {}).catch(() => {});
  return { s, take: takeFor(app.p, s) || A.silentTake(speech), end: { ...endCard(app.p), places: [PLACES.find(k => ch[k]) || 'youtube'], one: true } };
}
function shortVideo(app, clip, card, look, kit) {
  const own = app.scenes.slice(clip.a, clip.b + 1).map(s => ({ ...s, set: { ...s.set, captions: '' } })), all = card ? [...own, card.s] : [...own], takes = own.map(s => takeFor(app.p, s) || A.silentTake(s.speech)); if (card) takes.push(card.take); look.shorts = true;
  // YouTube counts up to three minutes as a Short, with the last card too
  let T = buildTimeline(all, takes, 'tall', look); while (T.duration > 178 && own.length > 1) { own.pop(); all.splice(own.length, 1); takes.splice(own.length, 1); T = buildTimeline(all, takes, 'tall', look); }
  return { ...app.video, shape: 'tall', look, media: new Map(app.media), cast: structuredClone(app.p.cast), ...(card ? { end: card.end } : {}), title: app.p.film?.look === 'toon' ? kit?.story.parts[0].hooks[0] || '' : '', strap: app.p.title || (/^Untitled/.test(app.p.name) ? '' : app.p.name), timeline: T };
}
async function drawAllShapes(list, quality, fps) {
  if (app.job || !app.scenes.length) return;
  pause(); if (app.result) URL.revokeObjectURL(app.result.url); app.result = null; app.posts.forEach(r => URL.revokeObjectURL(r.url)); app.posts = [];
  const job = app.job = { note: 'Making the voices first.', value: 0, stop: new AbortController() }, name = app.p.name; let note = '', failed = ''; await saveNow(); frozen = true; hand.note(job.note, 0); if (hand.mode === 'make') hand.drawing();
  try {
    const problem = await app.voices(); if (problem) throw new Error(problem); if (job.stop.signal.aborted) throw new DOMException('Stopped', 'AbortError'); rest(); hand.drawing();
    const tail = list.some(x => !x.shorts) ? await tailFor(app.p) : null, picked = list.some(x => x.shorts) ? app.clips() : [], card = picked.length ? await shortCard(app, picked) : null, PHONE = ['shorts', 'fbreel', 'igreel', 'tiktok']; list = list.flatMap(x => x.shorts ? picked.map((c, i) => ({ shape: 'tall', keys: PHONE, clip: { ...c, n: i, of: picked.length } })) : [x]);
    if (!list.length) throw new Error('This video is too short to cut Shorts from. Choose “Reels, Shorts and TikTok” under “Another size” instead.');
    for (const [n, { shape, keys, clip }] of list.entries()) {
      const t0 = performance.now(), look = structuredClone(app.p.look), of = list.length > 1 ? clip ? `: short ${clip.n + 1} of ${clip.of}` : picked.length ? ': the full one' : ` ${n + 1} of ${list.length}` : ''; if (keys) { look.safe = true; look.captions = true; }
      const own = clip ? app.scenes.slice(clip.a, clip.b + 1) : app.scenes, kitOf = tl => { try { return kitFor(app.p, own, shape, keys, clip, tl, tl ? srt(tl) : ''); } catch (e) { console.error(e); return undefined; } }, kit0 = clip ? kitOf() : null;
      const snap = clip ? shortVideo(app, clip, card, look, kit0) : { ...app.video, shape, look, media: new Map(app.media), cast: structuredClone(app.p.cast), timeline: keys ? buildTimeline(app.scenes.map(s => ({ ...s, set: { ...s.set, captions: '' } })), app.scenes.map(s => takeFor(app.p, s) || A.silentTake(s.speech)), shape, look) : app.video.timeline }, kit = kitOf(snap.timeline);
      const { blob, codec, ext, disk } = await exportVideo(snap, { quality, fps, keep: n > 0, tail: clip ? null : tail, sound: clip ? { ...sound(), story: app.p.story && snap.toon ? score(snap.timeline, snap.toon) : null } : sound(), signal: job.stop.signal, onRetry: () => { job.note = 'The graphics chip failed, so it is starting again without it.'; hand.note(job.note, job.value); }, onProgress: v => { job.value = (n + v) / list.length; job.note = v > .04 ? `Drawing video${of || ''}. About ${Math.ceil((performance.now() - t0) / 1000 * (1 / v - 1))} seconds left${of ? ' for this one' : ''}.` : `Drawing video${of || ''}.`; hand.note(job.note, job.value); } });
      const d = snap.timeline.duration + (!clip && tail ? tail.duration : 0); note = `Done: ${mmss(d)}, ${(blob.size / 1e6).toFixed(1)} MB.${codec === 'avc' ? '' : codec === 'recorded' ? ' Recorded by playing it once, because this browser has no video encoder.' : ` Saved with ${codec.toUpperCase()}, because this browser has no H.264 encoder.`}${app.swapped ? ' ' + app.swapped : ''}${app.p.film?.look === 'toon' && app.planner && app.planner !== 'gemini' ? ' ' + plannerSays(app) : ''}`;
      const s0 = snap.timeline.scenes[0], r = { blob, ext, name, note, quality, fps, shape, keys, clip: clip && { n: clip.n, of: clip.of, from: clip.from, to: clip.to }, timeline: snap.timeline, video: snap, at: Math.min(s0.end - .3, (s0.reveals.at(-1) ?? .5) + .9), url: '', kit }; if (keys) app.posts.push(r); else app.result = r;
      r.kept = await keepVideo({ name: clip ? `${name} - Short ${clip.n + 1}` : keys ? `${name} (${keys.map(k => PLACES_TO_POST[k].name).join(', ')})` : name, blob, ext, duration: d, at: Date.now(), kit: r.kit }); await hand.made(r); if (r.kept) await dropStored(disk);
    }
  } catch (e) { failed = note = e.name === 'AbortError' ? 'Stopped.' : e.message; if (e.name !== 'AbortError') console.error(e); }
  app.job = null; app.outcome = { ok: !failed, note };
}
async function keepVideo(v) { const id = newId(); try { await videos.set(id, { id, ...v }); return id; } catch { await hand.ask({ title: 'Save this video now', text: 'There was no space to keep a copy in the browser. It is lost when this page closes.' }); return ''; } }

// ---------- studio frame ----------
const tl = makeTimeline($('tlCanvas'), { seek, select: i => app.selectScene(i, false) });
const { panels, sceneEditor, sceneOps, recordingNow } = makePanels(app); app.ops = sceneOps;
const outline = setupPlacing(app, view, { ops: sceneOps, busy: () => !!playing, sceneAt, draw, pick: i => { app.selected = i; timeline(); inspector(); } });
function inspector() { if (app.wide() && !$('inspect').contains(document.activeElement)) $('inspect').replaceChildren(...sceneEditor()); }
app.showPanel = () => { if (recordingNow()) return; const top = $('panel').scrollTop, same = $('panel').dataset.tab === tab; $('panel').replaceChildren(...panels[tab]()); $('panel').dataset.tab = $('studio').dataset.tab = tab; $('panel').scrollTop = same ? top : 0; for (const b of $('rail').children) b.setAttribute('aria-selected', b.dataset.tab === tab); document.activeElement?.closest?.('#inspect') && document.activeElement.matches('button') && document.activeElement.blur(); inspector(); };
const go = t => { if (recordingNow()) return toast('Stop the recording first.'); if (t === 'make') app.makeView = 'video'; tab = t; app.showPanel(); }; app.go = go;
$('rail').append(...TABS.map(([k, t, i]) => { const b = el('button', { role: 'tab', onclick: () => go(k) }, icon(i), t); b.dataset.tab = k; return b; }));
for (const [id, n] of [['goHome', 'back'], ['undo', 'undo'], ['redo', 'redo'], ['prev', 'prev'], ['next', 'next']]) $(id).append(icon(n)); setPlay(false);
for (const b of document.querySelectorAll('.theme')) { b.append(icon('moon')); b.onclick = () => { const t = document.documentElement.dataset.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; try { localStorage.kothachitroTheme = t; } catch { /* private mode */ } if (app.video) timeline(); }; }
$('play').onclick = () => playing ? pause() : play(); $('seek').oninput = e => seek(e.target.value / 1000 * app.video.timeline.duration);
const hop = d => { if (app.scenes.length) app.selectScene(Math.max(0, Math.min(app.scenes.length - 1, sceneAt() + d)), true); }; $('prev').onclick = () => hop(-1); $('next').onclick = () => hop(1);
$('undo').onclick = () => travel('undo'); $('redo').onclick = () => travel('redo'); $('openMake').onclick = () => go('make'); $('goHome').onclick = () => { location.hash = ''; };
$('title').onclick = async () => { const n = await ask({ title: 'Rename video', value: app.p.name, ok: 'Rename' }); if (n) { app.p.title ? app.retitle(n) : (app.p.name = $('title').textContent = n, saveSoon()); app.showPanel(); } };
// The title that the person gave is also the name of the video.
app.retitle = t => { if (t.trim()) $('title').textContent = app.p.name = t.trim().slice(0, 90); app.change({ title: t.slice(0, 90) }); };
$('tlZoom').oninput = e => tl.zoom(+e.target.value); $('tlToggle').onclick = () => { const h = $('tlBox').hidden = !$('tlBox').hidden; $('tlToggle').setAttribute('aria-expanded', !h); };
addEventListener('keydown', e => {
  if ($('studio').hidden || document.querySelector('dialog[open]')) return;
  const typing = e.target.matches('textarea,input[type=text],select'), mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  const act = mod && k === 'z' ? () => travel(e.shiftKey ? 'redo' : 'undo') : mod && k === 'y' ? () => travel('redo') : mod && k === 's' ? () => saveNow() : mod && k === 'd' ? () => app.scenes.length && sceneOps.copy(app.selected) : typing || mod || e.altKey ? null
    : (k === 'delete' || k === 'backspace') && /^(add|actor)\d/.test(app.element || '') ? () => { if (app.element.startsWith('actor')) { const n = +app.element.slice(5), s = app.scenes[app.selected]; app.element = null; app.commit(); if (s) sceneOps.put(app.selected, { actors: s.actors.filter((_, i) => i !== n) }); app.commit(); return app.showPanel(); } const n = +app.element.slice(3), s = app.scenes[app.selected]; app.element = null; if (s) sceneOps.put(app.selected, { adds: s.adds.filter((_, i) => i !== n) }); app.showPanel(); } : k === 'escape' ? () => { app.element = null; draw(); } : k === ' ' && !e.target.matches('button,summary,input') ? () => $('play').click() : e.target.matches('input') ? null : k === 'arrowleft' ? () => seek(time - 1) : k === 'arrowright' ? () => seek(time + 1) : k === 'pageup' ? () => hop(-1) : k === 'pagedown' ? () => hop(1) : null;
  if (act) { e.preventDefault(); act(); }
});
matchMedia('(max-width:1180px)').onchange = () => { if (app.p) app.showPanel(); };
addEventListener('pagehide', () => { if (saveTimer) saveNow(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && saveTimer) saveNow(); });

async function openProject(id) {
  const snap = hand?.snap, raw = snap?.p || await projects.get(id).catch(() => null); if (!raw) { toast('That video is not in this browser.'); location.hash = ''; return; }
  app.p = cleanProject(raw); app.selected = 0; app.element = null; time = 0; playFrom = null; tab = 'script'; app.media.clear(); recordings.clear(); app.cleaned.clear(); music = null; app.swapped = app.planner = ''; app.report = app.lastPlan = null; app.checking = ''; ({ result: app.result, posts: app.posts } = madeFor(id));
  if (snap) { for (const [k, v] of snap.media) app.media.set(k, v); for (const [k, v] of snap.recordings) recordings.set(k, v); music = snap.music; app.planner = snap.planner; app.swapped = snap.swapped; }
  else for (const [k, b] of await box().list()) try { if (k.startsWith('img:')) app.media.set(k.slice(4), await createImageBitmap(b)); if (k === 'music') music = await A.decode(await b.arrayBuffer()); } catch { /* skip a damaged file */ }
  if (!snap) await loadRecordings(); if (server.up && app.p.voice !== 'mine' && !server.voices[app.p.voice]) app.p.voice = nearest(app.p.voice, app.p.source);
  history = new History(core()); undoButtons(); $('title').textContent = app.p.name; $('saved').textContent = 'Saved';
  $('home').hidden = true; $('studio').hidden = false; refresh(); app.showPanel(); const m = app.startMode; app.startMode = null; if (m?.tab) { go(m.tab); if (m.tab === 'scenes' && app.scenes.length) app.selectScene(0, true); } document.title = `${app.p.name} – Kothachitro`;
}
// The hidden copy: makes one video or storyboard from beginning to end, tells the visible studio about it, and is then removed.
async function work() {
  let said = ''; hooks.toast = t => { if (t) { said = t; hand.note(t); } }; hooks.ask = async q => { const r = await hand.ask(q); hand.agreed(consent()); return r; };
  consent(hand.consent); keepTakes(hand.takes); app.settings = { ...app.settings, ...hand.settings }; hand.met();
  try {
    await openProject(hand.id); if (!app.p) return hand.end({ ok: false, note: 'That video is not in this browser any more.' }); const make = { quality: +app.settings.quality, fps: +app.settings.fps };
    if (hand.mode === 'plan') { const ok = await plan(hand.ai); if (stepTimer) step(); await saveNow(); return hand.end({ ok, note: ok ? '' : said || 'The scenes could not be planned.', tab, takes: takeKeep() }); }
    if (hand.mode === 'make') await drawAllShapes(hand.shapes || [{ shape: app.p.shape }], make.quality, make.fps); else await app.auto(hand.ai);
    if (!app.outcome) { if (stepTimer) step(); await saveNow(); } hand.end({ ...(app.outcome || { ok: false, note: said || 'Something in the video needs your choice.' }), tab: app.outcome ? 'make' : tab, takes: takeKeep() });
  } catch (e) { console.error(e); hand.end({ ok: false, note: e.message, tab }); }
}
// The storyboard: plan every scene, then the person looks at it.
async function plan(useAI) {
  if (app.p.film) { const toon = app.p.film.look === 'toon'; if ((!toon || canHearOnline()) && !await agree(false, toon) && !toon) return go('scenes'), false; const why = await app.voices(); if (why) { go('voice'); toast(why); return false; } go('scenes'); return makeFilm(app); }
  toast('Planning the scenes'); await planAll(app, useAI); if (app.p.ending && !app.scenes.some(isEnding)) setEnding(app, true); return true;
}
let showHome;
async function route() {
  const id = location.hash.match(/^#v=([a-z0-9]+)$/)?.[1];
  if (id && isLocked(id)) { toast('This video is being prepared. It opens as soon as its scenes are ready.'); location.hash = ''; return; }
  if (id && id === app.p?.id && !$('studio').hidden) return;
  pause(); app.hush(); if (stepTimer) step(); if (saveTimer) await saveNow();
  if (id) return openProject(id);
  $('studio').hidden = true; $('home').hidden = false; document.title = 'Kothachitro কথাচিত্র'; showHome();
}
await loadFonts(); await Promise.all([connect(), connectAI()]); await migrate().catch(e => console.warn('Old project not moved:', e));
globalThis.kothachitro = app; // for the tests and jobs.js
app.pause = () => pause(); // Creator Studio calls it when the person goes to another page
if (KEY) { if (hand) work(); } else {
  const open = (id, start) => {
    if (!['auto', 'assisted', 'make'].includes(start?.mode)) { app.startMode = start || null; if (location.hash === `#v=${id}` && app.p?.id === id && !$('studio').hidden) { if (start?.tab) go(start.tab); return; } location.hash = `v=${id}`; return; }
    projects.get(id).then(p => { addJob({ id, name: p.name, mode: start.mode === 'assisted' ? 'plan' : start.mode, ai: !!start.ai, list: start.shapes, settings: { ...app.settings, ...start.settings } }); if (!$('studio').hidden) return; showHome(); $('jobBox').scrollIntoView({ block: 'center' }); }).catch(e => toast(e.message));
  };
  const home = setupHome(open); showHome = (...a) => home(...a); setupJobs(open, start => { if (location.hash) { location.hash = ''; setTimeout(() => home(start), 80); } else home(start); });
  let seen = ''; onJobs(j => {
    const jobs = live().map(x => ({ id: x.id, name: x.name, value: x.value, waiting: x.state === 'wait' }));
    if (!j) return tellHome({ jobs }); const step = j.key + j.state, moved = step !== seen; seen = step; tellHome({ jobs, ready: moved && j.state === 'done' && j.mode !== 'plan' ? j.name : '', failed: moved && j.state === 'failed' ? j.name : '' }); if (app.p?.id === j.id) { if (j.file && app.result !== madeFor(j.id).result || madeFor(j.id).posts !== app.posts) ({ result: app.result, posts: app.posts } = madeFor(j.id)); app.onJob?.(); if (moved && !$('studio').hidden && tab === 'make') app.showPanel(); }
    if (moved && $('studio').hidden && $('maker').hidden) { showHome(); if (j.mode === 'plan' && j.state === 'done' && !document.querySelector('dialog[open]')) open(j.id, { tab: 'scenes' }); }
  }); addEventListener('hashchange', route); route(); if (inside) setupMove(() => { if (!$('home').hidden) showHome(); }).catch(e => console.warn(e));
}
if (!inside && !globalThis.AndroidApp && !KEY && 'serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').then(async () => {
  // one quiet reload on the very first visit, before anything is typed, so that the voice may use all cores
  await navigator.serviceWorker.ready; if (crossOriginIsolated || !server.phone) return; if (!navigator.serviceWorker.controller) await new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
  let once; try { once = sessionStorage.kothachitroCores; sessionStorage.kothachitroCores = '1'; } catch { once = '1'; } if (!once && !app.p && !location.hash && $('maker').hidden && !document.querySelector('dialog[open]')) location.reload();
}).catch(() => { /* works without it, but not offline */ });
let offer; addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; $('install').hidden = false; }); $('install').onclick = async () => { await offer?.prompt(); $('install').hidden = true; };
