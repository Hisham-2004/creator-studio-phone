// Creator Studio. Copyright (c) 2026 Abrar Hisham. All rights reserved.
// How a video and its shorts end: with the channel, with a video of the person's own, or with nothing. All of it can be changed.
import * as MB from '../vendor/mediabunny.min.mjs';
import { el, toast, mmss } from './ui.js';
import { tick, drop, file } from './kit.js';
import { files } from './store.js';
import { decode } from './audio.js';
import { endWords } from './ending.js';
import { moreWords } from './clips.js';
import { isBangla, isEnding } from './script.js';
import { channel, setChannel } from './post-kit.js';
import { setEnding } from './story.js';
const KEY = 'ending-video', WISH = 'kothachitroEnding';
/** One ending video for every project, kept in this browser. */
export const ownEnding = () => files.get(KEY).catch(() => null);
async function readVideo(blob) {
  const input = new MB.Input({ source: new MB.BlobSource(blob), formats: MB.ALL_FORMATS }); try { const v = await input.getPrimaryVideoTrack(); if (!v || !await v.canDecode()) throw new Error('This browser cannot read that video. Use an MP4 (H.264).'); return { duration: await input.computeDuration(), width: v.displayWidth, height: v.displayHeight }; } finally { input.dispose?.(); }
}
export async function keepEnding(f) { const about = await readVideo(f); if (!(about.duration > .5) || about.duration > 120) throw new Error('An ending is between 1 second and 2 minutes long.'); await files.set(KEY, { blob: f.slice(0, f.size, f.type || 'video/mp4'), name: f.name.slice(0, 120), ...about }); return about; }
/** What is put after the last scene while the video is made. */
export async function tailFor(p) { if (!p.ending || !p.endOwn) return null; const e = await ownEnding(); if (!e) throw new Error('Your ending video is not in this browser any more. Choose it again under “The ending”.'); let buffer = null; try { buffer = await decode(await e.blob.arrayBuffer()); } catch { /* it has no sound */ } return { blob: e.blob, duration: e.duration, buffer }; }
/** The next new video ends the same way. */
export const endWish = () => { try { const w = JSON.parse(localStorage.getItem(WISH) || '{}'); return { ending: w.ending !== false, endOwn: !!w.endOwn, endText: String(w.endText || ''), shorts: { end: w.shortEnd !== false, endText: String(w.shortText || '') } }; } catch { return { ending: true, endOwn: false, endText: '', shorts: { end: true, endText: '' } }; } };
const learn = p => { try { localStorage.setItem(WISH, JSON.stringify({ ending: p.ending, endOwn: p.endOwn, endText: p.endText, shortEnd: p.shorts.end, shortText: p.shorts.endText })); } catch { /* private mode */ } };
/** The words of the last card of a short: the person's own, when they are in the language of this video. */
export const shortWords = p => { const bn = isBangla(p.source), own = p.shorts.endText; return own && isBangla(own) === bn ? own : moreWords(channel(), bn, !!p.film); };
const usual = p => endWords(channel(), { bn: isBangla(p.source), story: !!p.film, scary: (p.film?.shots || []).filter(s => s.mood === 'scary').length > 1 });

export function endingBox(app, { shorts = true, full = true } = {}) {
  const p = () => app.p, redo = () => { setEnding(app, p().ending); learn(p()); app.showPanel(); }, kind = !p().ending ? 'none' : p().endOwn ? 'own' : 'channel';
  const words = (value, label, put, back) => { const t = el('textarea', { rows: 3, maxLength: 600, value, 'aria-label': label, onchange: () => put(t.value.replace(/\s+/g, ' ').trim()) }); return [el('label', {}, label, t), el('button', { className: 'small', textContent: 'Use the usual words', disabled: back === value, onclick: () => put('') })]; };
  const choose = file('Choose a video file', 'video/*', async ([f]) => { try { await keepEnding(f); app.change({ ending: true, endOwn: true }); redo(); toast('Your ending is added after every video from now on.'); } catch (e) { toast(e.message); } });
  const body = el('div', { className: 'endbody' });
  if (kind === 'channel') { const now = app.scenes.find(isEnding)?.speech || p().endText || usual(p()); body.append(...words(now, 'What is said at the end', v => { app.change({ endText: v === usual(p()) ? '' : v }); redo(); }, usual(p())), el('small', { textContent: 'A light goes on when the name of each place is said: ইউটিউব, ফেসবুক, ইনস্টাগ্রাম, টিকটক.' })); }
  if (kind === 'own') { const box = el('div', { className: 'endown' }); body.append(box, choose); ownEnding().then(e => { if (!e) return box.append(el('p', { textContent: 'Choose the video that comes at the end. It is used for every video until you change it.' })); const v = el('video', { controls: true, playsInline: true, preload: 'metadata', src: URL.createObjectURL(e.blob) }); box.append(v, el('small', { textContent: `${e.name}, ${mmss(e.duration)}. It is added while the video is made, so the preview here does not show it.` })); }); }
  const ch = channel(), field = (k, label) => el('label', {}, label, el('input', { type: 'text', value: ch[k], onchange: e => { ch[k] = e.target.value; setChannel(ch); if (e.target.value && !channel()[k]) toast('A link starts with https://'); redo(); } }));
  return el('details', { className: 'group endings', open: app.endOpen !== false, ontoggle: e => { app.endOpen = e.target.open; } }, el('summary', { textContent: 'The ending' }),
    ...(full ? [drop('The full video ends with', [['channel', 'My channel: subscribe and follow'], ['own', 'My own ending video'], ['none', 'Nothing']], kind, async v => { if (v === 'own' && !await ownEnding()) { app.change({ ending: true, endOwn: true }); return redo(); } app.change({ ending: v !== 'none', endOwn: v === 'own' }); redo(); }), body] : []),
    ...(shorts ? [tick('Every short ends by saying where the full video is', p().shorts.end, v => { app.change({ shorts: { ...p().shorts, end: v } }); learn(p()); app.showPanel(); }), ...(p().shorts.end ? words(shortWords(p()), 'What is said at the end of every short', v => { app.change({ shorts: { ...p().shorts, endText: v === moreWords(channel(), isBangla(p().source), !!p().film) ? '' : v } }); learn(p()); app.showPanel(); }, moreWords(channel(), isBangla(p().source), !!p().film)) : [])] : []),
    el('details', {}, el('summary', { textContent: 'My channel name and links' }), field('name', 'Channel name'), field('youtube', 'YouTube'), field('facebook', 'Facebook'), field('instagram', 'Instagram'), field('tiktok', 'TikTok')));
}
/** The same choice on the New video form, before there is a project. */
export function endingStart() {
  const w = endWish(), save = () => learn({ ending: w.ending, endOwn: w.endOwn, endText: w.endText, shorts: w.shorts }), note = el('small'), box = el('div', { className: 'endbody' });
  const paint = async () => {
    const e = w.endOwn && await ownEnding(), pickFile = file(e ? 'Choose another video' : 'Choose your ending video', 'video/*', async ([f]) => { try { await keepEnding(f); w.ending = w.endOwn = true; save(); paint(); } catch (x) { toast(x.message); } });
    note.textContent = !w.ending ? 'The video stops after the last scene.' : w.endOwn ? e ? `${e.name}, ${mmss(e.duration)}` : 'Choose the file now, or the video cannot be made.' : 'Each place lights up as it is named, and then the name of your channel. You can change the words later.'; box.replaceChildren(...(w.ending && w.endOwn ? [pickFile] : []), note);
  };
  paint(); return [drop('The full video ends with', [['channel', 'My channel: subscribe and follow'], ['own', 'My own ending video'], ['none', 'Nothing']], !w.ending ? 'none' : w.endOwn ? 'own' : 'channel', v => { w.ending = v !== 'none'; w.endOwn = v === 'own'; save(); paint(); }), box, tick('Every short ends by saying where the full video is', w.shorts.end, v => { w.shorts.end = v; save(); })];
}
