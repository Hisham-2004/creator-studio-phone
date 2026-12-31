import { isEnding } from './script.js';
// Creator Studio. Copyright (c) 2026 Abrar Hisham. All rights reserved.
// What a video needs besides the video: a thumbnail and the words for the post. Both are made from the script itself, on this device.
import { el, toast, save, fileName } from './ui.js';
import { ai } from './ai.js';
import { videos } from './store.js';
import { postText, PLACES_TO_POST } from './social.js';
import { readStory, hooks, designFor, drawThumb, prepare, DESIGNS, mergeAI, AI_ASK } from './thumbs.js';

const nfc = s => String(s ?? '').normalize('NFC'), plain = s => nfc(s).replace(/\s+/g, ' ').trim(), cut = (s, n) => { const c = [...new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment(s)].map(x => x.segment); let r = ''; for (const x of c) { if ((r + x).length > n) break; r += x; } return r.trim(); };
// ---------- the channel, the same under every post ----------
export const CHANNEL = { name: 'নিকৃষ্টো ছায়া', line: 'হরর, মিস্ট্রি আর ভালোবাসার গল্প। একা শুনবেন না।', youtube: 'https://www.youtube.com/@kothachitrob', facebook: 'https://www.facebook.com/share/1MHVNNkbDo/', instagram: 'https://www.instagram.com/kotha_chitro098', tiktok: 'https://www.tiktok.com/@kothachitrob.bd' };
const LINKS = [['youtube', 'YouTube'], ['facebook', 'Facebook'], ['instagram', 'Instagram'], ['tiktok', 'TikTok']], KEY = 'creatorChannel';
export const cleanChannel = c => { const out = {}; for (const k of ['name', 'line']) out[k] = cut(plain(c?.[k]), k === 'name' ? 60 : 160); for (const [k] of LINKS) { const u = plain(c?.[k]).slice(0, 300); out[k] = /^https?:\/\/[^\s"<>]+$/i.test(u) ? u : ''; } return out; };
export function channel() { try { return cleanChannel({ ...CHANNEL, ...JSON.parse(localStorage.getItem(KEY) || '{}') }); } catch { return { ...CHANNEL }; } }
export function setChannel(c) { try { localStorage.setItem(KEY, JSON.stringify(cleanChannel(c))); } catch { /* kept until the page closes */ } }

// ---------- the words ----------
const SAY = {
  bn: { horror: ['গল্পটা একা শুনবেন না।', 'আপনি হলে কী করতেন? কমেন্টে লিখুন।'], love: ['ভালোবাসার মানুষটাকে গল্পটা পাঠিয়ে দিন।', 'এমন কিছু কি আপনার সাথেও হয়েছে? কমেন্টে লিখুন।'], sad: ['শেষ পর্যন্ত শুনুন।', 'গল্পটা কাকে মনে করিয়ে দিল? কমেন্টে লিখুন।'], bright: ['কাজে লাগলে বন্ধুদের সাথে শেয়ার করুন।', 'আর কী জানতে চান? কমেন্টে লিখুন।'], more: 'তারপর কী হলো? পুরোটা শুনুন।', next: 'পরের পর্ব চ্যানেলে।', last: 'গল্পের শেষ পর্ব।' },
  en: { horror: ['Do not listen to this one alone.', 'What would you have done? Tell us in the comments.'], love: ['Send this to someone you love.', 'Has this ever happened to you? Tell us in the comments.'], sad: ['Stay until the end.', 'Who did this story remind you of? Tell us in the comments.'], bright: ['Share it with a friend if it helped.', 'What should we explain next? Tell us in the comments.'], more: 'What happened next? Watch to the end.', next: 'The next part is on the channel.', last: 'The last part of the story.' },
};
const TAGS = { bn: { horror: ['ভূতেরগল্প', 'হররস্টোরি', 'বাংলাহরর', 'রহস্যগল্প', 'BanglaHorror', 'HorrorStory'], love: ['ভালোবাসারগল্প', 'প্রেমেরগল্প', 'বাংলাগল্প', 'BanglaLoveStory', 'LoveStory'], sad: ['কষ্টেরগল্প', 'আবেগেরগল্প', 'বাংলাগল্প', 'BanglaStory', 'SadStory'], bright: [] }, en: { horror: ['HorrorStory', 'ScaryStories', 'Mystery', 'Horror'], love: ['LoveStory', 'Romance', 'ShortStory'], sad: ['SadStory', 'Emotional', 'ShortStory'], bright: [] } };
const tag = s => nfc(s).replace(/[^\p{L}\p{M}\p{N}_]/gu, '');
/** The beginning of the story in whole sentences. The end is never told. */
function opening(text, max, title = '') {
  const all = nfc(text).replace(/["“”]/g, '').match(/[^।.!?\n]+[।.!?]*/g)?.map(plain).filter(s => s.length > 3 && s.replace(/[।.!?]+$/, '') !== plain(title)) || [], top = Math.max(1, Math.ceil(all.length * .3)); let out = '';
  for (const s of all.slice(0, top)) { if ((out + ' ' + s).length > max) break; out += (out ? ' ' : '') + s; } return out || cut(all[0] || '', max);
}
/** Title, description and tags for one place. `kit` is what kitFor made; `where` a key of PLACES_TO_POST. */
export function postFor(kit, where = 'youtube', ch = channel()) {
  const { story, look } = kit, part = story.parts[0], bn = /\p{Script=Bengali}/u.test(story.title + part.text), S = SAY[bn ? 'bn' : 'en'], tone = story.tone in SAY.bn ? story.tone : 'bright', name = plain(look.title ?? story.title), badge = plain(look.badge ?? part.badge), hook = plain(look.hook ?? part.hooks[0] ?? ''), place = PLACES_TO_POST[where] ? where : 'youtube', short = !/^(youtube|fbpost)$/.test(place), own = story.post || {};
  const bits = tone === 'bright' ? [own.title || (look.hook ? hook : ''), own.title ? '' : name, ch.name] : [own.title || hook, own.title && own.title.includes(name) ? '' : name + (badge ? ` ${badge}` : ''), ch.name]; let title = ''; for (const b of bits.filter(Boolean)) if ((title + ' | ' + b).length <= 100) title += (title ? ' | ' : '') + b; title ||= cut(bits.find(Boolean) || 'Video', 100);
  const tags = [...new Set([...(own.tags || []), ...TAGS[bn ? 'bn' : 'en'][tone], ...(kit.tags || []), tag(ch.name), tag(name), ...PLACES_TO_POST[place].tags].map(tag).filter(t => t.length > 2 && t.length < 40))].slice(0, short ? 8 : 12).map(t => '#' + t), links = LINKS.filter(([k]) => ch[k]).map(([k, n]) => `${n}: ${ch[k]}`), said = tone === 'bright' && !own.text ? kit.about || opening(part.text, 420) : own.text || opening(part.text, short ? 150 : 300, name), series = part.n || part.last ? part.last ? S.last : S.next : '';
  const text = short ? [[hook && !said.includes(hook.replace(/[?!]$/, '')) ? hook : '', said].filter(Boolean).join('\n'), series, S[tone][1], kit.notice].filter(Boolean).join('\n\n')
    : [said + (tone === 'bright' ? '' : '\n' + S.more), [S[tone][0], series].filter(Boolean).join(' '), S[tone][1], [[ch.name, ch.line].filter(Boolean).join(bn ? ': ' : '. '), ...links].filter(Boolean).join('\n'), kit.notice].filter(Boolean).join('\n\n');
  return { title, text, tags };
}
export const joinPost = (t, where) => /^(youtube|shorts)$/.test(where) ? `${t.title}\n\n${t.text}\n\n${t.tags.join(' ')}` : `${t.text}\n\n${t.tags.join(' ')}`;

/** Everything about one video that its thumbnail and its post are made from. Plain data, so it is kept with the video. */
export function kitFor(p, scenes, shape = p.shape, keys = []) {
  scenes = scenes.filter(s => !isEnding(s)); const words = scenes.flatMap(s => [s.heading && s.heading !== s.speech ? s.heading + '।' : '', s.speech]).filter(Boolean).join('\n\n'), named = !/^Untitled/.test(p.name || '') && plain(p.name), base = postText(p, scenes, []), all = readStory(scenes.map(s => s.speech).filter(Boolean).join('\n\n') || named || 'Video');
  const first = all.parts[0], many = all.parts.length > 1, story = { ...all, title: plain(p.title || '') || all.title || named || cut(base.title, 40), parts: [{ ...first, text: all.texts[0], ...(many ? { n: 0, last: false, badge: '' } : {}), hooks: [...new Set(all.parts.flatMap(x => x.hooks.slice(0, many ? 3 : 8)))].slice(0, 8) }] }; delete story.texts;
  // the last quarter is never quoted: the end of a story belongs to the video
  const lines = nfc(words).match(/[^।.!?\n]+[।.!?]*/g) || [], early = lines.length > 12 ? hooks(lines.slice(0, Math.ceil(lines.length * .75)).join(' '), story.title) : []; if (early.length) story.parts[0].hooks = early;
  const notice = base.text.match(/(?:ছবিগুলো AI|The pictures were made with AI)[^\n]*$/u)?.[0] || '';
  return { story, look: { design: designFor(story.parts[0], 0) }, shape, keys, notice, about: story.tone === 'bright' ? base.text.replace(notice, '').trim() : '', tags: story.tone === 'bright' ? base.tags.map(t => t.slice(1)) : [], words: words.slice(0, 60000) };
}
export async function thumbJpg(kit, tall) { await prepare(); const c = document.createElement('canvas'); drawThumb(c, kit.story, kit.story.parts[0], { ...kit.look, tall }); for (const q of [.93, .84, .7]) { const b = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); if (b && (b.size < 1.95e6 || q === .7)) return b; } throw new Error('The thumbnail could not be made.'); }

// ---------- one ZIP with everything ----------
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
async function crc(blob) { let c = -1; const r = blob.stream().getReader(); for (;;) { const { done, value } = await r.read(); if (done) return (c ^ -1) >>> 0; for (let i = 0; i < value.length; i++) c = CRC[(c ^ value[i]) & 255] ^ c >>> 8; } }
export async function zip(files) { // [[name, blob]], only packed: videos and pictures do not get smaller
  const out = [], list = []; let at = 0; const d = new Date(), time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, day = d.getFullYear() - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate();
  const head = (sig, extra, n, size, sum) => { const b = new DataView(new ArrayBuffer(sig === 0x04034b50 ? 30 : 46)); let i = 0; const u = (v, s) => { s === 4 ? b.setUint32(i, v, true) : b.setUint16(i, v, true); i += s; }; u(sig, 4); if (sig !== 0x04034b50) u(20, 2); u(20, 2); u(0x800, 2); u(0, 2); u(time, 2); u(day, 2); u(sum, 4); u(size, 4); u(size, 4); u(n, 2); u(0, 2); if (sig !== 0x04034b50) { u(0, 2); u(0, 2); u(0, 2); u(0, 4); u(extra, 4); } return b.buffer; };
  for (const [name, blob] of files) { const n = new TextEncoder().encode(name), sum = await crc(blob); if (at + blob.size > 4e9) throw new Error('This is too large for one ZIP. Save the files one by one.'); out.push(head(0x04034b50, 0, n.length, blob.size, sum), n, blob); list.push(head(0x02014b50, at, n.length, blob.size, sum), n); at += 30 + n.length + blob.size; }
  const size = list.reduce((a, b) => a + b.byteLength, 0), end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, at, true); return new Blob([...out, ...list, end.buffer], { type: 'application/zip' });
}
export const allWords = kit => ['youtube', 'shorts', 'fbpost', 'fbreel', 'igreel', 'tiktok'].map(k => `=== ${PLACES_TO_POST[k].name} ===\n\n${kit.typed?.[k] ?? joinPost(postFor(kit, k), k)}`).join('\n\n\n') + '\n';
export async function everything(kit, name, blob, ext) { const n = fileName(name); return zip([[`${n}/${n}.${ext}`, blob], [`${n}/Thumbnail - wide.jpg`, await thumbJpg(kit, false)], [`${n}/Thumbnail - tall.jpg`, await thumbJpg(kit, true)], [`${n}/Post text.txt`, new Blob(['\ufeff' + allWords(kit).replace(/\n/g, '\r\n')], { type: 'text/plain' })]]); }

/** What a finished video hands to the Publish page: typed words come first, then the made ones. */
export function postOf(kit) {
  const where = kit.keys?.[0] || (kit.shape === 'tall' ? 'shorts' : 'youtube'), made = postFor(kit, where), typed = kit.typed?.[where]; if (typed === undefined) return made;
  const rows = nfc(typed).trim().split(/\n\s*\n/), tags = /^#\S/.test(rows.at(-1) || '') ? rows.pop().split(/\s+/).filter(t => t.startsWith('#')) : []; if (/^(youtube|shorts)$/.test(where) && rows.length > 1) return { title: [...plain(rows.shift())].slice(0, 100).join(''), text: rows.join('\n\n'), tags }; return { title: made.title, text: rows.join('\n\n'), tags };
}
/** One part of a whole series, for the Thumbnails page. */
export const postForPart = (story, i, look, where) => postFor({ story: { ...story, parts: [{ ...story.parts[i], text: story.texts[i] }] }, look }, where);
/** Remembers changes together with the finished video in this browser. */
export const keepKit = r => { let t; return () => { clearTimeout(t); t = setTimeout(async () => { const id = r.kept || r.id; if (!id) return; try { const v = await videos.get(id); if (v) await videos.set(id, { ...v, kit: JSON.parse(JSON.stringify(r.kit)) }); } catch { /* the page still has it */ } }, 700); }; };

// ---------- on the screen ----------
/** The thumbnail and the words under a finished video. `file` is { name, blob, ext }; `changed` keeps what the person typed. */
export function kitCard(kit, file, changed = () => {}) {
  const part = () => kit.story.parts[0], L = kit.look; let tall = kit.shape === 'tall', where = kit.keys?.[0] || (tall ? 'shorts' : 'youtube'), timer, turn = 0;
  const c = el('canvas', { className: 'thumbview' }); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Thumbnail');
  const draw = () => { clearTimeout(timer); timer = setTimeout(async () => { const n = ++turn; await prepare(); if (n !== turn) return; try { drawThumb(c, kit.story, part(), { ...L, tall }); c.dataset.ready = '1'; c.dataset.design = L.design; } catch (e) { console.error(e); toast('The thumbnail could not be drawn.'); } }, 60); };
  const text = el('textarea', { rows: 10, oninput: () => { (kit.typed ||= {})[where] = text.value; changed(); } }); text.setAttribute('aria-label', 'Text for the post');
  const words = () => { text.value = kit.typed?.[where] ?? joinPost(postFor(kit, where), where); }, all = () => { draw(); words(); changed(); };
  const title = el('textarea', { rows: 2, maxLength: 70, value: L.title ?? kit.story.title, oninput: () => { L.title = title.value; all(); } }), hook = el('input', { maxLength: 60, value: L.hook ?? part().hooks[0] ?? '', oninput: () => { L.hook = hook.value; all(); } }), step = (list, now, d = 1) => list[(Math.max(0, list.indexOf(now)) + d) % list.length];
  const next = el('button', { textContent: 'Another design', onclick: () => { L.design = step(DESIGNS.map(d => d.id), L.design); draw(); changed(); } }), line = el('button', { textContent: 'Another line', hidden: part().hooks.length < 2, onclick: () => { L.hook = hook.value = step(part().hooks, hook.value); all(); } });
  const shape = el('button', { onclick: () => { tall = !tall; shape.textContent = tall ? 'Show wide 16:9' : 'Show tall 9:16'; draw(); }, textContent: tall ? 'Show wide 16:9' : 'Show tall 9:16' });
  const busy = f => async e => { const b = e.currentTarget, was = b.textContent; b.disabled = true; b.textContent = 'One moment…'; try { await f(); } catch (err) { toast(err.message); } b.textContent = was; b.disabled = false; };
  const place = el('select', { onchange: () => { where = place.value; words(); } }, ...Object.entries(PLACES_TO_POST).map(([k, p]) => new Option(p.name, k))); place.value = where; place.setAttribute('aria-label', 'Where you post it');
  const copy = el('button', { textContent: 'Copy the text', onclick: async () => { try { await navigator.clipboard.writeText(text.value); copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy the text'; }, 1500); } catch { text.select(); toast('This browser blocked copying. The text is selected for you.'); } } });
  const better = el('button', { textContent: 'Better words with AI', hidden: !ai.text, onclick: busy(async () => {
    if (!ai.text.local && !confirm(`Send the words of this video to ${ai.text.host}? It uses your own account there.`)) return;
    const r = await fetch('api/ai/thumbs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ parts: [kit.words.slice(0, 38000)], words: AI_ASK(), post: true }) }), d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'AI could not read this script.');
    const s = mergeAI(kit.story, d.found); kit.story = s; for (const k of ['title', 'hook']) delete L[k]; if (s.parts[0].design) L.design = s.parts[0].design; delete kit.typed; title.value = s.title; hook.value = s.parts[0].hooks[0] || ''; line.hidden = s.parts[0].hooks.length < 2; all();
  }) });
  const ch = channel(), field = (k, label) => el('label', {}, label, el('input', { value: ch[k], onchange: e => { ch[k] = e.target.value; setChannel(ch); if (e.target.value && !channel()[k]) toast('A link starts with https://'); delete kit.typed; words(); changed(); } }));
  words(); draw();
  return el('div', { className: 'kit' }, el('h3', { textContent: 'Thumbnail' }), c, el('div', { className: 'row' }, next, line, shape), el('label', {}, 'Title on the picture', title), el('label', {}, 'Yellow line', hook), el('div', { className: 'row' }, el('button', { textContent: 'Save this thumbnail', onclick: busy(async () => save(await thumbJpg(kit, tall), `${fileName(file.name)} thumbnail${tall ? ' tall' : ''}.jpg`)) })),
    el('h3', { textContent: 'Title and description for the post' }), place, text, el('div', { className: 'row' }, copy, better), el('details', {}, el('summary', { textContent: 'Your channel name and links' }), field('name', 'Channel name'), field('line', 'One line about it'), ...LINKS.map(([k, n]) => field(k, n))),
    el('button', { className: 'main', textContent: 'Save everything in one ZIP', onclick: busy(async () => save(await everything(kit, file.name, file.blob, file.ext), `${fileName(file.name)}.zip`)) }), el('small', { textContent: 'The video, both thumbnails and the text for every place.' }));
}
