// Two people talking: their recordings become turns, and the turns become scenes with two characters.
import { el, toast } from './ui.js';
import { drop, file } from './kit.js';
import * as A from './audio.js';
import { listen, canHear, clearVoice, soundAdvice } from './local.js';
import { toText, matchTimes, cutPoints, fixWords } from './heard.js';
import { cut } from './plan.js';
import { writeBlock, fromBlocks, parseScript } from './script.js';
import { newCharacter } from './actor.js';
import { mono } from './voices.js';
export const newTakeId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => String.fromCharCode(97 + b % 26)).join('');
export const cleanName = n => n.replace(/[|[\]\n;=]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40).normalize('NFC');
// “1.mp3”, “02 Rina.m4a” and “৩.wav” say when a part is spoken. Returns the number, or null.
export const orderOf = name => { const m = name.replace(/\.[^.]*$/, '').replace(/[০-৯]/g, d => d.charCodeAt(0) - 0x9e6).match(/\d+/); return m && m[0].length < 7 ? +m[0] : null; };
// The parts in speaking order, each with its person: the one named in the file name, or else 1, 3, 5 the first and 2, 4, 6 the second.
export function fileOrder(files, names, after = 0) {
  const by = new Intl.Collator('en', { numeric: true }), list = files.map(f => ({ file: f, no: orderOf(f.name) })).sort((a, b) => (a.no ?? Infinity) - (b.no ?? Infinity) || by.compare(a.file.name, b.file.name)), used = new Set(); let last = after;
  return list.map(x => { const own = x.no !== null && !used.has(x.no), no = own ? x.no : Math.floor(last) + 1; used.add(no); last = Math.max(last, no); const n = x.file.name.normalize('NFC').toLowerCase(), hit = names.map(q => q && n.includes(q.toLowerCase())); return { file: x.file, no, who: hit[0] !== hit[1] ? (hit[0] ? 0 : 1) : no % 2 ? 0 : 1 }; });
}
const inside = (heard, x, y) => heard.filter(w => (w.start + w.end) / 2 >= x && (w.start + w.end) / 2 < y).map(w => ({ ...w, start: Math.max(0, w.start - x), end: Math.min(y - x, w.end - x) }));
// Each turn becomes one scene, or a few when it is long. Returns the script and the sound of each scene.
export function dialogue(list, names, place = 'home') {
  const blocks = [], clips = [], safe = s => s.replace(/[[\]#]/g, '').replace(/\s+/g, ' ').trim();
  for (const t of list) {
    const text = safe(t.text); if (!text) continue; let parts = parseScript(cut(text)).scenes.map(s => s.speech).filter(Boolean), at = parts.length > 1 ? cutPoints(parts, t.heard, A.speechSpans(A.loudness(t.buffer)), t.buffer.duration) : null; if (!at) { parts = [text]; at = { cuts: [0, t.buffer.duration] }; }
    parts.forEach((speech, i) => { const id = newTakeId(), x = i ? at.cuts[i] : 0, y = i === parts.length - 1 ? t.buffer.duration : at.cuts[i + 1], set = { place, when: 'day', cam: 'none', take: id }; if (blocks.length) set.go = 'none';
      blocks.push(writeBlock({ heading: '', visual: '', voice: '', speech, set, say: names[t.who], actors: names.map((name, k) => ({ name, set: { do: k === t.who ? 'talk' : 'stand', x: k ? 24 : -24, look: k ? 'left' : 'right' } })) })); clips.push({ id, buffer: A.slice(t.buffer, x, y), heard: inside(t.heard, x, y) }); });
  }
  return { source: fromBlocks(blocks), clips };
}
export const twoPeople = names => names.map((n, i) => { const c = newCharacter(n); c.look.shirt = i ? '#1F7FB8' : '#E23D74'; return c; });

// The panel in the guided start.
export function duoPanel(S, changed) {
  const D = S.duo ||= { names: ['', ''], turns: [] }, root = el('div', { className: 'talk' }), state = el('p', { role: 'status' }); let stop = null, busy = false, note = '', count = '';
  const say = t => { note = count + t; state.textContent = note; }, lang = () => S.lang || 'bn', nameOf = k => cleanName(D.names[k]) || ['প্রথম জন', 'দ্বিতীয় জন'][k];
  const step = (s, v) => say(s === 'clear' ? `Clearing up the sound: ${Math.round(v * 100)}%` : s === 'load' ? `Getting the listener ready, only this once: ${Math.round(v * 100)}%` : `Listening: ${Math.round(v * 100)}%`);
  const open = async f => { try { return mono(await A.decode(await f.arrayBuffer())); } catch { throw new Error('That file has no sound this browser can read. Try MP3, M4A or WAV.'); } };
  const work = async f => { if (busy) return; busy = true; paint(); try { await f(); } catch (e) { say(e.message); } busy = false; paint(); changed(); };
  const place = t => { D.turns = D.turns.filter(x => Math.floor(x.no) !== t.no); D.turns.push(t); D.turns.sort((a, b) => a.no - b.no); }, last = () => Math.max(0, ...D.turns.map(t => t.no));
  const part = async (f, who, no) => { const b = await clearVoice(await open(f), step), heard = await listen(b, lang(), step); if (!heard.length) throw new Error('No words were heard in it.'); place({ who, no, advice: soundAdvice(b.report), buffer: b, heard, text: fixWords(toText(heard), `${S.about} ${D.names.join(' ')}`) }); };
  const add = (who, f) => work(async () => { say('Opening the recording.'); await part(f, who, Math.floor(last()) + 1); say('Added. Now the next person can speak.'); });
  // many files at once; one that cannot be used does not stop the others
  const addFiles = files => work(async () => { const list = fileOrder([...files], D.names.map(cleanName), last()), bad = []; for (const [i, x] of list.entries()) { count = list.length > 1 ? `File ${i + 1} of ${list.length} (${x.file.name}). ` : ''; try { await part(x.file, x.who, x.no); } catch (e) { bad.push(`${x.file.name}: ${e.message}`); } } count = ''; const ok = list.length - bad.length; say(`${ok ? `Added ${ok} file${ok > 1 ? 's' : ''} in order. Check who says what, and correct wrong words.` : ''}${bad.length ? ` Not used: ${bad.join(' ')}` : ''}`.trim()); });
  const record = (id, label, done) => { const on = stop?.id === id; return el('button', { className: on ? 'main live' : 'main', disabled: busy || !canHear(lang()) || (stop && !on), textContent: on ? 'Stop' : label, onclick: async () => { if (on) { const s = stop; stop = null; const f = await s.end(); return done(f); } try { stop = { id, end: await A.startRecording() }; say('Recording.'); paint(); } catch (e) { toast(e.name === 'NotAllowedError' ? 'Allow the microphone in the browser, then try again.' : e.message); } } }); };
  // one turn can hold both people when they spoke without a pause
  const splitTurn = (i, box) => { const t = D.turns[i], a = box.value.slice(0, box.selectionStart).trim(), b = box.value.slice(box.selectionStart).trim(); if (!a || !b) return toast('Tap between two words in the text first, then press Split.'); const m = matchTimes(a + ' ' + b, t.heard).words, k = a.split(/\s+/).length, x = m[k] ? (m[k - 1].end + m[k].start) / 2 : t.buffer.duration * a.length / (a.length + b.length); if (x < .1 || x > t.buffer.duration - .1) return toast('That part is too short to cut.'); D.turns.splice(i, 1, { ...t, text: a, buffer: A.slice(t.buffer, 0, x), heard: inside(t.heard, 0, x) }, { who: 1 - t.who, no: t.no + .01, text: b, buffer: A.slice(t.buffer, x, t.buffer.duration), heard: inside(t.heard, x, t.buffer.duration) }); paint(); changed(); };
  let player; const play = t => { player?.pause(); const u = URL.createObjectURL(A.toWav(t.buffer)); player = new Audio(u); player.onended = () => URL.revokeObjectURL(u); player.play().catch(() => {}); };
  let named = []; const withName = (e, f) => { const w = () => { e.textContent = f(); }; w(); named.push(w); return e; }; // names change in place, so the keyboard stays open
  const paint = () => {
    named = [];
    const field = k => el('label', {}, `Name of person ${k + 1}`, el('input', { type: 'text', maxLength: 40, value: D.names[k], placeholder: ['রিনা', 'রাফি'][k], oninput: e => { D.names[k] = e.target.value; for (const f of named) f(); } })), ok = canHear(lang());
    root.replaceChildren(drop('Language you both speak', [['bn', 'বাংলা'], ['en', 'English']], lang(), v => { S.lang = v; S.fixed = true; paint(); }), el('div', { className: 'two' }, field(0), field(1)),
      el('div', { className: 'row' }, file('Choose the audio files', 'audio/*,video/mp4,video/webm', f => addFiles(f), true)),
      el('small', { textContent: 'Name the files 1, 2, 3 in speaking order and choose them all together. 1, 3 and 5 go to the first person, 2, 4 and 6 to the second. You can change each one below.' }),
      el('small', { textContent: 'Or record here, one after the other:' }),
      el('div', { className: 'two' }, ...[0, 1].map(k => (b => stop?.id === k ? b : withName(b, () => `Record ${nameOf(k)}`))(record(k, '', f => add(k, f))))),
      ok ? '' : el('p', { className: 'bad', textContent: 'The listener for this language is not in this copy.' }), state,
      D.turns.length ? el('ol', { className: 'turns' }, ...D.turns.map((t, i) => { const box = el('textarea', { rows: Math.min(6, Math.max(2, Math.ceil(t.text.length / 34))), value: t.text, 'aria-label': `Words of turn ${i + 1}`, oninput: e => { t.text = e.target.value; changed(); } }); return el('li', { className: t.who ? 'b' : 'a' }, el('div', { className: 'row' }, el('b', { textContent: `${i + 1}.` }), el('button', { textContent: 'Listen', onclick: () => play(t) }), ...[0, 1].map(k => withName(el('button', { 'aria-pressed': t.who === k, onclick: () => { t.who = k; paint(); } }), () => nameOf(k)))), t.advice ? el('small', { className: 'bad', textContent: t.advice }) : '', box, el('div', { className: 'row' }, el('button', { textContent: 'Split at the cursor', onclick: () => splitTurn(i, box) }), el('button', { textContent: 'Remove', onclick: () => { D.turns.splice(i, 1); paint(); changed(); } }))); })) : '');
    state.textContent = note;
  }; paint();
  return { root, fix: about => { let n = 0; for (const t of D.turns) { const x = fixWords(t.text, about); if (x !== t.text) { t.text = x; n++; } } if (n) { paint(); toast('Words were corrected from your description.'); } }, names: () => { const n = [nameOf(0), nameOf(1)]; if (n[0].toLowerCase() === n[1].toLowerCase()) throw new Error('Give the two people different names.'); return n; }, ready: () => !busy && !stop && D.turns.some(t => t.text.trim()), close: () => { player?.pause(); if (stop) { stop.end(); stop = null; } } };
}
