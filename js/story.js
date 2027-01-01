// AI pictures: the whole story becomes a film of pictures that follow the words. The person's own voice and words are never changed.
import { el, toast, ask } from './ui.js';
import { parseScript, toBlocks, fromBlocks, writeBlock, tokens, isEnding, ENDING, isBangla } from './script.js';
import { endWords, PLACES } from './ending.js';
import { channel } from './post-kit.js';
import { ai, api, toBase64 } from './ai.js';
import { fromBase64, toWav } from './audio.js';
import { assets } from './store.js';
import { server, isHuman, isPaid } from './voices.js';
import { runsOf } from './cast.js';
import { SMART, cleanWords } from './art4.js';
import { frameShots } from './shots.js';
import { HEARD, ODD, vocab, cleanShot, drawToon, SETS, TIMES, AIRS, CAMS, MOVES, DOES, FEELS, KINDS, WEARS, HAIR, COVERS, COLOURS } from './toon.js';
import { cleanPerson, drawPerson, sameFaces } from './toon-people.js';
import { MOODS, HITS } from './foley.js';
import { planLocal } from './toon-plan.js';
import { ART } from './art.js';
import { drop, pairs, cap, fold, label } from './kit.js';
export const LOOKS = { toon: 'Story cartoon', real: 'Real-looking', cartoon: 'Cartoon', book: 'Painted storybook' };
export const canHearOnline = () => !!(ai.up && ai.text?.provider === 'gemini');
export const canStory = () => !!(ai.up && ai.text?.provider === 'gemini' && ai.image);
export const keyless = () => ai.image?.provider === 'pollinations';
const FORM = { wide: 'wide', tall: 'tall', square: 'square', classic: 'classic', feed: 'feed' };

let agreed = '';
// What the person already agreed to in this session, to share with the hidden copies.
export const consent = c => { if (c) { agreed = c.agreed || agreed; if (c.told !== undefined) server.told = c.told; } return { agreed, told: server.told }; };
export async function agree(voice, toon) {
  const draws = ai.image && !toon, hosts = `${ai.text.host}${draws ? ` and ${ai.image.host}` : ''}`; if (agreed === hosts || agreed.startsWith(hosts)) return true;
  const ok = await ask({ title: 'Use the online AI?', text: `${voice ? 'Your recording and the words' : 'The words'} of this video, and your description, go to ${ai.text.host}, which ${draws ? `plans and checks the pictures. Descriptions of the pictures go to ${ai.image.host}, which draws them` : voice ? 'writes down what was said and plans the scenes' : 'plans the scenes, and reads the story aloud if you chose a human voice'}. It uses your own free account${draws ? 's' : ''}. On the free plan Google may use what you send to improve its products, so send nothing secret. Kothachitro asks once in each session.`, ok: 'Use it' }); if (ok) agreed = hosts; server.told = !!ok; return !!ok;
}
// Speech needs only 16 kHz, which keeps the upload small.
export async function hearOnline(buffer, lang, about) {
  if (buffer.duration > 420) throw new Error('Online listening takes recordings of up to 7 minutes.');
  const n = Math.ceil(buffer.duration * 16000), c = new OfflineAudioContext(1, n, 16000), s = c.createBufferSource(); s.buffer = buffer; s.connect(c.destination); s.start();
  return (await api('ai/listen', 'POST', { wav: await toBase64(toWav(await c.startRendering())), lang, about })).text;
}

const bare = w => w.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
// The word at which a picture starts. The AI copies the words; when they are not found, the pictures share the scene evenly.
export function placeShots(speech, starts) {
  const list = tokens(speech).map(bare), n = list.length, at = starts.map((t, i) => { if (!i) return 0; const k = tokens(t).map(bare).filter(Boolean); if (!k.length) return -1; for (const m of [k.length, 2, 1]) { const q = k.slice(0, m); if (m > k.length) continue; for (let j = 0; j + q.length <= n; j++) if (q.every((w, z) => list[j + z] === w)) return j; } return -1; });
  let last = 0; return at.map((a, i) => { if (!i) return 0; let next = n, ahead = 1; for (let j = i + 1; j < at.length; j++) { if (at[j] > last) { next = at[j]; break; } ahead++; } const v = a > last ? a : Math.round(last + (next - last) / (ahead + 1)); return last = Math.min(Math.max(v, last + 1), Math.max(0, n - 1)); });
}
const shotId = () => 'ai-' + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 7);

// Asks for the film and writes it into the script. Everything that is spoken stays letter for letter.
export async function planStory(app, fresh) {
  const { scenes } = parseScript(app.p.source), T = app.video.timeline, talk = scenes.map((s, i) => [s, i]).filter(([s]) => s.speech);
  const j = await api('ai/story', 'POST', { scenes: talk.map(([s, i]) => ({ text: s.speech, seconds: Math.round((T.scenes[i]?.take.duration || 3) * 10) / 10 })), about: app.p.about || app.p.name, fresh: !!fresh });
  const blocks = toBlocks(app.p.source), shots = [], per = new Map(); for (const s of j.shots) { if (!per.has(s.scene)) per.set(s.scene, []); per.get(s.scene).push(s); }
  talk.forEach(([s, i], n) => {
    const seconds = T.scenes[i]?.take.duration || 3, mine = (per.get(n + 1) || []).slice(0, Math.max(1, Math.min(tokens(s.speech).length, Math.floor(seconds / 1.6)))); if (!mine.length) return; // a scene without its own picture goes on with the one before
    const at = placeShots(s.speech, mine.map(x => x.starts)), items = []; mine.forEach((x, k) => { if (k && at[k] <= at[k - 1]) return; const id = shotId(); shots.push({ id, prompt: x.prompt, short: x.short || '', people: x.people }); items.push(`${id} @${at[k]} ${x.move}${x.air !== 'none' ? ' ' + x.air : ''}`); });
    const set = { ...s.set }; for (const k of ['place', 'when', 'cam', 'board', 'theme']) delete set[k]; blocks[i] = writeBlock({ heading: s.heading, visual: `[shots: ${items.join(' > ')}]`, voice: s.voice, speech: s.speechText, set: { ...set, go: i ? 'fade' : undefined }, adds: s.adds, caption: s.caption });
  });
  // a scene the AI forgot shows the last picture of the scene before it
  let last = ''; blocks.forEach((b, i) => { const s = parseScript(b).scenes[0], v = s?.visual; if (v?.type === 'shots') { last = v.items.at(-1).text; return; } if (s?.speech && last && !s.visual) blocks[i] = writeBlock({ heading: s.heading, visual: `[shots: ${last} @0 out]`, voice: s.voice, speech: s.speechText, set: s.set, adds: s.adds, caption: s.caption }); });
  if (j.title && !app.scenes[0]?.heading && /^Untitled|\.\.\.$/.test(app.p.name)) app.p.name = j.title;
  app.commit(); app.change({ source: fromBlocks(blocks), film: { ...app.p.film, people: j.people, shots }, look: { ...app.p.look, avatar: false } }, { select: 0 }); app.commit(); return shots.length;
}

const small = async (blob, most, square) => { const b = await createImageBitmap(blob), k = Math.min(1, most / Math.max(b.width, b.height)), c = new OffscreenCanvas(square ? most : Math.round(b.width * k), square ? most : Math.round(b.height * k)), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; if (square) { const q = Math.min(b.width, b.height); g.drawImage(b, (b.width - q) / 2, 0, q, q, 0, 0, most, most); } else g.drawImage(b, 0, 0, c.width, c.height); b.close(); return toBase64(await c.convertToBlob({ type: 'image/jpeg', quality: .88 })); };
const refs = new Map(); // the faces of this project, once per session
async function faceOf(app, p) {
  const key = `${app.p.id}/${app.p.film.look}/${p.look}`; if (!refs.has(key)) refs.set(key, (async () => {
    const box = assets(app.p.id), name = `face:${app.p.film.look}:${p.id}`, old = await box.get(name).catch(() => null); let blob = old?.look === p.look ? old.blob : null;
    if (!blob) { const j = await api('ai/shot', 'POST', { prompt: `Portrait from the waist up of one person, facing the camera, plain light grey background, even light. ${p.look}`, look: app.p.film.look, shape: 'square' }); blob = new Blob([fromBase64(j.image)], { type: j.type }); await box.set(name, { look: p.look, blob }).catch(() => {}); }
    return small(blob, 500, true); })().catch(e => { refs.delete(key); throw e; })); return refs.get(key);
}
export async function drawShot(app, shot) {
  const id = app.p.id, film = app.p.film, people = shot.people.map(k => film.people.find(p => p.id === k)).filter(Boolean), slow = keyless(), references = slow ? [] : await Promise.all(people.map(p => faceOf(app, p)));
  const j = await api('ai/shot', 'POST', { short: shot.short, prompt: shot.prompt + (people.length ? ` The people: ${people.map(p => p.look).join(' And: ')}` : ''), look: film.look, shape: FORM[app.p.shape] || (app.p.shape.includes(':') ? 'square' : 'wide'), references });
  if (app.p?.id !== id) throw new DOMException('Another video was opened', 'AbortError'); const blob = new Blob([fromBase64(j.image)], { type: j.type }); if (j.credit) film.credit = j.credit; app.media.set(shot.id, await createImageBitmap(blob)); await assets(id).set('img:' + shot.id, blob).catch(() => toast('The picture works now, but there was no space to save it.')); return blob;
}
export const waiting = app => (app.p.film?.shots || []).filter(s => !app.media.has(s.id) && app.p.source.includes(s.id));

// Makes every picture that is still missing, two at a time. What is ready stays, so it can go on later.
export async function drawAll(app, note = toast) {
  const list = waiting(app), all = list.length; let done = 0, stop = null; if (!all) return 0;
  const work = async () => { for (let s; !stop && (s = list.shift());) try { done++; note(`Drawing picture ${done} of ${all}${keyless() ? `. The free way makes one in 45 seconds: about ${Math.max(1, Math.ceil((all - done + 1) * .8))} minutes left` : ''}`); await drawShot(app, s); app.refresh(); } catch (e) {
    if (e.name === 'AbortError' || /used up|key|not found|reached/i.test(e.message)) { stop = e; return; } try { await drawShot(app, { ...s, prompt: s.prompt, people: [] }); app.refresh(); } catch (x) { stop ||= x; } } };
  await Promise.all(keyless() ? [work()] : [work(), work()]); app.refresh(); if (stop) throw stop; return all;
}
// A second look at all pictures together. Clear faults are drawn again, once.
export async function review(app, note = toast) {
  const list = app.p.film.shots.filter(s => app.media.has(s.id) && app.p.source.includes(s.id)); if (!list.length) return 0; note('Looking at every picture once more'); let bad = [];
  try { const shots = []; for (const s of list) { const f = await assets(app.p.id).get('img:' + s.id); shots.push({ prompt: s.prompt, image: await small(f, 512) }); } bad = (await api('ai/review', 'POST', { shots })).bad; } catch (e) { console.warn('The pictures were not checked:', e.message); return 0; }
  let fixed = 0; for (const b of bad.slice(0, keyless() ? 3 : Math.max(3, Math.ceil(list.length * .4)))) { const s = list[b.n - 1]; if (!s) continue; note(`Improving picture ${++fixed} of ${bad.length}: ${b.why}`); const next = { ...s, prompt: b.prompt || s.prompt, short: b.short || s.short }; try { await drawShot(app, next); s.prompt = next.prompt; s.short = next.short; } catch (e) { if (/used up/.test(e.message)) break; } } if (fixed) app.change({ film: { ...app.p.film } }); return fixed;
}
// A long story goes to Gemini in pieces of sixty scenes. Each piece knows the people of the ones before, so everybody keeps their face.
async function directed(app, given, about) {
  const SIZE = given.length > 75 ? 60 : 80, people = [], shots = [], known = new Map((app.p.film?.cast || []).map(p => [p.name, p.kind])), key = n => n.normalize('NFC').toLowerCase().trim();
  for (let from = 0; from < given.length; from += SIZE) {
    if (given.length > SIZE) toast(`Understanding the whole story: ${Math.round(from / given.length * 100)}%`);
    const names = [...known].map(([n, k]) => `${n} (${(KINDS[k] || k || 'person').toLowerCase()})`).join(', '), tail = from ? ` This is the next piece of a longer story. Just before it: “${given.slice(Math.max(0, from - 4), from).map(s => s.text).join(' ').slice(-600)}”` : '';
    const j = await api('ai/story', 'POST', { scenes: given.slice(from, from + SIZE), about: ([about || app.p.name, names ? `People already known from an earlier part. Use exactly these names for them: ${names}.` : ''].filter(Boolean).join(' ') + tail).slice(0, 1500), toon: vocab() }), ids = new Map();
    for (const p of j.people || []) { const old = people.find(q => key(q.name || '') === key(p.name || '')) || p.teller && people.find(q => q.teller); if (old) { ids.set(p.id, old.id); continue; } let id = p.id; if (people.some(q => q.id === id)) id = `${id}x${from / SIZE}`.slice(0, 20); ids.set(p.id, id); people.push({ ...p, id }); known.set(p.name, p.kind); }
    for (const s of j.shots || []) shots.push({ ...s, scene: s.scene + from, who: (s.who || []).map(w => ({ ...w, id: ids.get(w.id) ?? w.id })), ...(s.voice ? { voice: ids.get(s.voice) ?? s.voice } : {}) });
  }
  const seen = new Map(people.map(p => [p.id, 0])); for (const s of shots) for (const w of s.who) seen.set(w.id, (seen.get(w.id) || 0) + 1);
  return { people: people.length > 12 ? [...people].sort((a, b) => !!b.teller - !!a.teller || seen.get(b.id) - seen.get(a.id)).slice(0, 12) : people, shots };
}
// Story cartoon: Gemini directs when it is there, otherwise the words themselves do. Nothing is drawn by an AI.
export async function planToon(app) {
  const { scenes } = parseScript(app.p.source), T = app.video.timeline, talk = scenes.map((s, i) => [s, i]).filter(([s]) => s.speech && !isEnding(s)), given = talk.map(([s, i]) => ({ text: s.speech, seconds: Math.round((T.scenes[i]?.take.duration || 3) * 10) / 10 })), about = app.p.about || '';
  let j = null, why = !ai.up ? 'phone' : !canHearOnline() ? 'key' : !agreed ? 'no' : given.length > 360 ? 'It has more than 360 scenes.' : ''; if (canHearOnline() && agreed && given.length <= 360) try { j = await directed(app, given, about); } catch (e) { why = e.message; toast(`Gemini could not plan it, so the studio did: ${e.message}`); }
  const byAI = !!j; app.planner = byAI ? 'gemini' : why || 'key'; j ||= planLocal(given, about); const people = sameFaces(j.people.map(cleanPerson), app.p.film?.cast), blocks = toBlocks(app.p.source), shots = [], spare = byAI ? planLocal(given, about) : j;
  talk.forEach(([s, i], n) => {
    let mine = j.shots.filter(x => x.scene === n + 1), cast = people; if (!mine.length) { mine = spare.shots.filter(x => x.scene === n + 1).map(x => ({ ...x, who: x.who.map((w, k) => people[k] ? { ...w, id: people[k].id } : null).filter(Boolean) })); }
    const seconds = given[n].seconds; mine = mine.slice(0, Math.max(1, Math.min(tokens(s.speech).length, Math.floor(seconds / 1.3)))); const at = mine.every(x => Number.isFinite(x.word)) ? mine.map(x => x.word) : placeShots(s.speech, mine.map(x => String(x.starts || ''))), items = []; let before = -1;
    mine.forEach((x, k) => { if (k && at[k] <= before) return; before = k ? at[k] : 0; const id = shotId(); shots.push(cleanShot({ ...x, id }, cast)); items.push(`${id} @${before}`); });
    const set = { ...s.set }; for (const k of ['place', 'when', 'cam', 'board', 'theme']) delete set[k]; blocks[i] = writeBlock({ heading: s.heading, visual: `[shots: ${items.join(' > ')}]`, voice: s.voice, speech: s.speechText, set: { ...set, go: i ? 'none' : undefined, hold: set.hold ?? (n === talk.length - 1 ? .9 : T.scenes[i]?.take.heard ? undefined : .35) }, adds: s.adds, caption: s.caption });
  });
  app.commit(); app.change({ source: fromBlocks(blocks), film: { look: 'toon', people, shots, ...(app.p.film?.cast ? { cast: app.p.film.cast } : {}) }, look: { ...app.p.look, avatar: false } }, { select: 0 }); server.plainCast = ''; setEnding(app, app.p.ending); app.commit(); return shots.length;
}
/** Adds the channel's ending after the last scene, or takes it away. Its words are in the script, so they can be changed like any others. */
export function setEnding(app, on) {
  const blocks = toBlocks(app.p.source).filter(b => !isEnding(parseScript(b).scenes[0])), film = app.p.film, toon = film?.look === 'toon', ch = channel(), places = PLACES.filter(k => ch[k]), bn = isBangla(app.p.source), shots = (film?.shots || []).filter(s => s.id !== ENDING);
  if (on && !app.p.endOwn && blocks.length && (ch.name || places.length)) {
    const scary = shots.filter(s => s.mood === 'scary').length > 1, own = app.p.endText, speech = own && isBangla(own) === bn ? own : endWords(ch, { bn, scary, story: !!film }); if (toon) shots.push(cleanShot({ id: ENDING, set: 'void', time: 'night', cam: 'wide', who: [], things: [], mood: scary ? 'scary' : 'calm', end: { name: ch.name, places, scary } }, film.people));
    blocks.push(writeBlock({ heading: '', visual: `[shots: ${ENDING} @0]`, voice: '', speech, set: { go: 'none', hold: 1.6 } }));
  }
  app.change({ ending: on, source: fromBlocks(blocks), ...(toon ? { film: { ...film, shots } } : {}) });
}
export async function makeFilm(app, fresh) {
  if (app.p.film.look === 'toon') { const id = app.p.id; toast('Understanding the whole story'); if (fresh || !app.p.film.shots.length || !/\[shots:/.test(app.p.source)) await planToon(app); toast(''); return app.p?.id === id; }
  const id = app.p.id; toast('Understanding the whole story'); if (fresh || !app.p.film.shots.length || !/\[shots:/.test(app.p.source)) await planStory(app, fresh); if (app.p?.id !== id) return false;
  const n = await drawAll(app); if (n) await review(app); toast(''); return true;
}

// Who planned the pictures, in plain words: a weaker plan is never a surprise.
export const plannerSays = app => app.planner === 'gemini' ? 'Gemini planned these pictures.' : { key: 'The simple planner made these pictures. Add a free Gemini key in AI settings, and Gemini plans them much better.', no: 'The simple planner made these pictures, because the online AI was not allowed.', phone: 'The simple planner made these pictures. On your computer, with a free Gemini key, Gemini plans them much better.' }[app.planner] || `The simple planner made these pictures, because Gemini could not: ${app.planner.replace(/[.\s]*$/, '')}. Press “Plan the whole story again with Gemini” to try once more.`;
// The pictures of one scene, each with its description and a button to draw it again.
function toonBox(app) {
  const f = app.p.film, s = app.scenes[app.selected], save = () => { app.change({ film: { ...f } }); app.showPanel(); }, names = list => list.map(x => [x, cap(x)]), things = [['', 'Nothing'], ...Object.keys(ART).sort().map(x => [x, cap(x)])];
  const shots = s?.visual?.type === 'shots' ? s.visual.items.map((it, n) => { const x = f.shots.find(q => q.id === it.text); if (!x) return ''; const c = el('canvas', { width: 288, height: 162 }); drawToon(c.getContext('2d'), x, f, 1, .4, 2, 288, 162, 0); const set = (o, k) => v => { o[k] = v; save(); };
    return el('li', {}, c, el('div', { className: 'picks' }, drop('Place', pairs(SETS), x.set, set(x, 'set')), drop('Light', names(Object.keys(TIMES)), x.time, set(x, 'time')), drop('Air', pairs(AIRS), x.air, set(x, 'air')), drop('Camera', pairs(CAMS), x.cam, set(x, 'cam')), drop('Camera moves', names(MOVES), x.move, set(x, 'move')), drop('Mood', [['', 'By itself'], ...pairs(MOODS)], x.mood || '', v => { if (v) x.mood = v; else delete x.mood; save(); }), drop('Sound', [['', 'By itself'], ...pairs(HITS)], x.sound?.[0] || '', v => { if (v) x.sound = [v]; else delete x.sound; save(); }), drop('Object', things, x.things[0]?.what || '', v => { x.things = v ? [{ what: v, x: x.things[0]?.x ?? 45, ...(v in SMART && x.things[0]?.text ? { text: x.things[0].text } : {}) }] : []; if (v in SMART) x.cam = 'detail'; save(); }), x.things[0]?.what in SMART ? label('What it shows: ' + SMART[x.things[0].what][3], el('input', { type: 'text', value: x.things[0].text || '', maxLength: 220, onchange: e => { const t = cleanWords(e.target.value); if (t) x.things[0].text = t; else delete x.things[0].text; save(); } })) : '',
      s.speech && runsOf(s.speech)?.some(r => r.said) ? drop('Who speaks', [['', 'The storyteller'], ...f.people.map(p => [p.id, p.name])], x.voice || x.who.find(w => w.say)?.id || '', v => { if (v) x.voice = v; else { delete x.voice; x.who.forEach(w => { delete w.say; }); } save(); }) : '', s.speech && runsOf(s.speech)?.some(r => r.said) ? drop('Heard', pairs(HEARD), x.heard || 'plain', v => { if (v === 'plain') delete x.heard; else x.heard = v; save(); }) : '', ...x.who.map(w => fold(`${n + 1}. ${f.people.find(p => p.id === w.id)?.name || w.id}`, drop('Does', names(DOES), w.act, set(w, 'act')), drop('Feels', names(FEELS), w.feel, set(w, 'feel')), drop('Not right', pairs(ODD), w.odd || 'none', v => { if (v === 'none') delete w.odd; else w.odd = v; save(); }), drop('Holds', things.filter(([k]) => !(k in SMART)), w.item || '', v => { if (v) w.item = v; else delete w.item; save(); }), el('button', { textContent: 'Take out of this picture', onclick: () => { x.who = x.who.filter(q => q !== w); save(); } }))), x.who.length < 3 && f.people.some(p => !x.who.some(w => w.id === p.id)) ? drop('Add a person', [['', 'Choose'], ...f.people.filter(p => !x.who.some(w => w.id === p.id)).map(p => [p.id, p.name])], '', v => { if (v) { x.who.push({ id: v, x: 60, act: 'stand', feel: 'calm', look: -.6 }); save(); } }) : '')); }) : [];
  const folk = f.people.map(p => { const c = el('canvas', { width: 90, height: 140 }), g = c.getContext('2d'); g.translate(45, 134); g.scale(.235, .235); drawPerson(g, p, { t: 1, L: { mul: [255, 255, 255] } }); const put = k => v => { Object.assign(p, cleanPerson({ ...p, [k]: v })); save(); }; return el('li', {}, c, fold(p.name, drop('Voice', [['', p.teller ? 'The storyteller’s own' : 'By itself'], ...Object.entries(server.voices).filter(([k]) => !isHuman(k) && !isPaid(k))], p.voice || '', v => { if (v) p.voice = v; else delete p.voice; save(); }), drop('Who', pairs(KINDS), p.kind, put('kind')), drop('Clothes', pairs(WEARS), p.wear, put('wear')), drop('Colour', names(Object.keys(COLOURS)), p.c1, put('c1')), drop('Second colour', names(Object.keys(COLOURS)), p.c2, put('c2')), drop('Hair', pairs(HAIR), p.hair, put('hair')), drop('On the head', pairs(COVERS), p.cover, put('cover')), drop('Skin', ['1', '2', '3', '4', '5'].map(x => [x, x]), String(p.skin), v => put('skin')(+v)), ...[['glasses', 'Glasses'], ['beard', 'Beard'], ['stubble', 'Light beard'], ['moustache', 'Moustache']].map(([k, t]) => el('label', { className: 'tick' }, el('input', { type: 'checkbox', checked: p[k], onchange: e => put(k)(e.target.checked) }), t)))); });
  return [el('div', { className: 'shots toon' }, app.planner ? el('p', { className: 'planner' + (app.planner === 'gemini' ? '' : ' weak'), textContent: plannerSays(app) }) : '', el('button', { id: 'replan', textContent: canHearOnline() ? 'Plan the whole story again with Gemini' : 'Plan the whole story again', onclick: async e => { e.currentTarget.disabled = true; try { if (canHearOnline()) await agree(false, true); await planToon(app); toast('Done.'); } catch (x) { toast(x.message); } app.showPanel(); } }), folk.length ? el('b', { textContent: 'The people' }) : '', el('ul', { className: 'folk' }, ...folk), shots.length ? el('b', { textContent: `Pictures in scene ${app.selected + 1}` }) : '', el('ul', {}, ...shots))];
}
export function shotBox(app) {
  if (app.p.film?.look === 'toon') return toonBox(app);
  const f = app.p.film, s = app.scenes[app.selected]; if (!f || !canStory()) return []; const left = waiting(app).length, run = fn => async e => { const b = e.currentTarget; if (!await agree(false)) return; b.disabled = true; try { await fn(); toast('Done.'); } catch (x) { toast(x.message); } app.refresh(); app.showPanel(); };
  const list = s?.visual?.type === 'shots' ? s.visual.items.map(it => { const shot = f.shots.find(x => x.id === it.text); if (!shot) return ''; const c = el('canvas', { width: 180, height: 180 }), text = el('textarea', { rows: 4, value: shot.prompt, 'aria-label': 'What this picture shows, in English', onchange: () => { shot.prompt = text.value.trim() || shot.prompt; shot.short = ''; app.change({ film: { ...f } }); } }), im = app.media.get(shot.id); if (im) frameShots(c.getContext('2d'), im, 180, 180); return el('li', {}, c, text, el('button', { textContent: im ? 'Draw it again' : 'Draw it', onclick: run(() => drawShot(app, shot)) })); }) : [];
  return [el('div', { className: 'shots' }, left ? el('button', { className: 'main', id: 'moreShots', textContent: `Draw the ${left} missing picture${left > 1 ? 's' : ''}`, onclick: run(() => drawAll(app)) }) : '', list.length ? el('b', { textContent: `Pictures in scene ${app.selected + 1}` }) : '', el('ul', {}, ...list))];
}
