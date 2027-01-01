// What each place needs. Limits checked in December 2026; they change, so the studio says so.
import { el, toast, save, fileName, mmss } from './ui.js';
import { renderFrame, kindOf } from './render.js';
import { frameSize, srt } from './export.js';
import { tokens, isEnding } from './script.js';
import { studioButtons } from './studio.js';
import { kitCard, keepKit, joinPost, postFor } from './post-kit.js';
export const PLACES_TO_POST = {
  youtube: { name: 'YouTube video', shape: 'wide', title: 100, tags: [], note: 'Upload the SRT file too: YouTube can then translate your subtitles.' },
  shorts: { name: 'YouTube Shorts', shape: 'tall', max: 180, over: 'YouTube counts it as a normal video, not a Short, when it is longer than 3 minutes', title: 100, tags: ['Shorts'] },
  fbreel: { name: 'Facebook Reels', shape: 'tall', soft: 90, over: 'Some accounts still have a limit of 90 seconds', tags: ['Reels'] },
  fbpost: { name: 'Facebook post', shape: 'feed', tags: [] },
  igreel: { name: 'Instagram Reels', shape: 'tall', max: 180, over: 'Instagram does not show Reels longer than 3 minutes to new people', tags: ['Reels'] },
  igpost: { name: 'Instagram feed', shape: 'feed', max: 180, over: 'Instagram does not show videos longer than 3 minutes to new people', tags: [] },
  tiktok: { name: 'TikTok', shape: 'tall', tags: [] },
};
export const tooLong = (k, seconds) => { const p = PLACES_TO_POST[k], top = p.max || p.soft; return top && seconds > top ? `${p.name}: ${p.over}. This one is ${mmss(seconds)}.` : ''; };
export const shapesFor = keys => { const m = new Map(); for (const k of keys) { const s = PLACES_TO_POST[k]?.shape; if (s) m.set(s, [...(m.get(s) || []), k]); } return m; };
// A title, description and tags, only from the person's own words.
export function postText(p, scenes, keys = []) {
  scenes = scenes.filter(s => !isEnding(s));
  const plain = s => s.replace(/\s+/g, ' ').trim(), named = !/^Untitled/.test(p.name) && p.name, title = [...plain(named || scenes.find(s => s.heading)?.heading || scenes[0]?.speech || 'Video')].slice(0, 100).join('').trim();
  const sentences = scenes.flatMap(s => s.speech.match(/[^।.!?]+[।.!?]*/g) || []).map(plain).filter(Boolean); let text = [...plain(p.about || '')].slice(0, 280).join(''); if (!text) for (const s of sentences) { if ((text + s).length > 280) break; text += (text ? ' ' : '') + s; } if (!text) text = [...(sentences[0] || '')].slice(0, 280).join('');
  if (p.film?.look !== 'toon' && scenes.some(s => s.visual?.type === 'shots')) text += /\p{Script=Bengali}/u.test(title + text) ? `\n\nছবিগুলো AI দিয়ে তৈরি${p.film?.credit ? ` (${p.film.credit})` : ''}।` : `\n\nThe pictures were made with AI${p.film?.credit ? ` (${p.film.credit})` : ''}.`; // YouTube, Facebook and TikTok ask for this
  const count = new Map(), add = (t, n) => { const k = tokens(t).map(w => w.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]/gu, '')).filter(Boolean); if (k.length && k.length <= 3 && k.join('').length > 2 && !/^[\d০-৯]+$/.test(k.join(''))) { const w = k.join('_'); count.set(w, (count.get(w) || 0) + n); } };
  for (const s of scenes) { add(s.heading, 3); if (s.visual && !['image', 'text', 'number', 'shots'].includes(s.visual.type)) for (const it of s.visual.items) add(it.text, 1); }
  const tags = [...new Set([...count].sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x[0]).concat(keys.flatMap(k => PLACES_TO_POST[k].tags)))]; return { title, text, tags: tags.map(t => '#' + t) };
}
export const joined = t => [t.title, t.text, t.tags.join(' ')].filter(Boolean).join('\n\n');
// A cover picture: a real moment of the video, without subtitles.
export async function cover(video, seconds) { const [w, h] = frameSize(video.shape, kindOf(video.shape) === 'wide' ? 720 : 1080), c = el('canvas', { width: w, height: h }); renderFrame(c.getContext('2d', { alpha: false }), { ...video, look: { ...video.look, captions: false } }, seconds); return new Promise(r => c.toBlob(r, 'image/jpeg', .92)); }

/** The other sizes of a finished video, made when they are asked for. */
export const FRAMES = { tall: 'Reels, Shorts and TikTok (9:16)', wide: 'YouTube (16:9)', feed: 'Feed post (4:5)' };
export function sizeBox(app) {
  const r = app.result, posts = (app.posts || []).filter(p => !p.clip), long = tooLong('shorts', app.video.timeline.duration);
  return el('div', { className: 'group sizes' }, el('h3', { textContent: 'The whole video in another size' }), el('small', { textContent: 'It is drawn again for the new frame, with the same voice and pictures, so no words or faces are cut off.' }),
    el('div', { className: 'row' }, ...Object.entries(FRAMES).filter(([s]) => s !== (r?.shape || app.p.shape)).map(([s, t]) => { const b = el('button', { textContent: posts.some(p => p.shape === s) ? `Make again: ${t}` : t, disabled: !!app.job || !app.scenes.length, onclick: () => app.resize(s) }); b.dataset.shape = s; return b; })),
    (r?.shape || app.p.shape) !== 'tall' && long ? el('small', { className: 'bad', textContent: long }) : '', ...posts.map(p => postCard(app, p)));
}
function postCard(app, r) {
  const n = `${fileName(r.name)}-${{ wide: 'wide', tall: 'reels', feed: 'post' }[r.shape] || r.shape}`, f = new File([r.blob], `${n}.${r.ext}`, { type: r.blob.type }), t = postText(app.p, app.scenes, r.keys), text = el('textarea', { rows: 7, value: joined(t), 'aria-label': 'Text for the post' }), words = () => r.kit ? r.kit.typed?.[r.keys[0]] ?? joinPost(postFor(r.kit, r.keys[0]), r.keys[0]) : text.value;
  return el('div', { className: 'post' }, el('b', { textContent: r.keys.map(k => PLACES_TO_POST[k].name).join(', ') }), el('small', { textContent: r.note }), el('video', { controls: true, playsInline: true, preload: 'metadata', src: r.url }),
    el('div', { className: 'row' }, navigator.canShare?.({ files: [f] }) ? el('button', { className: 'main', textContent: 'Share to an app', onclick: async () => { try { await navigator.clipboard?.writeText(words()); toast('The text is copied, so you can paste it in the app.'); } catch { /* sharing still works */ } navigator.share({ files: [f] }).catch(e => { if (e.name !== 'AbortError') toast('This browser could not share it. Save the video, then upload it.'); }); } }) : '', el('button', { textContent: 'Save video', onclick: () => save(r.blob, f.name) }), el('button', { textContent: 'Save cover', onclick: async () => save(await cover(r.video, r.at), `${n}-cover.jpg`) }), el('button', { textContent: 'Save subtitles (SRT)', onclick: () => save(new Blob([srt(r.video.timeline)], { type: 'text/plain' }), `${n}.srt`) }), studioButtons(app, r)),
    ...(r.kit ? [kitCard(r.kit, { ...r, name: n }, keepKit(r))] : [text, el('div', { className: 'row' }, el('button', { textContent: 'Copy the text', onclick: async e => { const b = e.target; try { await navigator.clipboard.writeText(text.value); b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy the text'; }, 1500); } catch { text.select(); toast('This browser blocked copying. The text is selected for you.'); } } }))]), el('small', { textContent: [!r.kit && t.title.length >= 100 ? 'The title was cut to 100 letters.' : '', ...r.keys.map(k => PLACES_TO_POST[k].note)].filter(Boolean).join(' ') }));
}
