// Creator Studio. Copyright (c) 2026 Abrar Hisham. All rights reserved.
// What helps people find a video, besides its title and description: chapters, search tags, other titles, the first comment and the upload settings.
const nfc = s => String(s ?? '').normalize('NFC'), plain = s => nfc(s).replace(/\s+/g, ' ').trim(), size = s => [...new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment(s)].length;
export const TAG_ROOM = 498; // letters for all tags of one YouTube video
export const clock = t => { t = Math.max(0, Math.floor(t)); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = String(t % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`; };

/** Chapters as YouTube wants them: the first at 0:00, three or more, none shorter than ten seconds. The last part of a story never tells what happens. */
export function chapters(scenes, duration, story = true) {
  if (!(duration >= 150) || !scenes?.length || !(scenes.at(-1).start > 0)) return [];
  const bn = scenes.some(s => /\p{Script=Bengali}/u.test(s.speech || '')), own = scenes.filter(s => s.heading && plain(s.heading) && size(plain(s.heading)) <= 60), out = [];
  const add = (t, name) => { if (!out.length || t - out.at(-1)[0] >= 15) out.push([Math.floor(t), name]); };
  if (own.length >= 3 && own.at(-1).start - own[0].start > duration * .4) { if (own[0].start >= 15) add(0, bn ? 'শুরু' : 'The beginning'); for (const s of own) add(out.length ? s.start : 0, plain(s.heading).replace(/[।.:]+$/, '')); }
  else {
    const n = Math.max(3, Math.min(10, Math.round(duration / 75))), step = duration / n, safe = duration * (story ? .78 : 1); add(0, bn ? 'শুরু' : 'The beginning');
    const name = s => { const said = nfc(s.speech).match(/["“]([^"”]{6,})["”]/)?.[1], x = plain((said || nfc(s.speech)).replace(/["“”‘’]/g, '').match(/[^।.!?\n]+[!?]?/)?.[0]); const l = size(x); return l >= 7 && l <= 42 && !/(^|\s)(বলল|বললাম|বললেন|said)(?=[\s,]|$)/iu.test(x) ? x : ''; };
    const worth = (s, at) => { const x = name(s); return x ? 3 - Math.abs(s.start - at) / step * 4 + (/[?!]$/.test(x) ? 1.2 : 0) + (size(x) < 30 ? .6 : 0) : -9; };
    for (let i = 1; i < n; i++) { const at = i * step; if (at >= safe) break; const near = scenes.filter(s => Math.abs(s.start - at) < step * .45 && s.start < safe && s.start - out.at(-1)[0] >= 15).sort((a, b) => worth(b, at) - worth(a, at))[0]; if (near && name(near) && !out.some(o => o[1] === name(near))) add(near.start, name(near)); }
    if (story && out.length > 1) { const last = scenes.find(s => s.start >= safe); if (last && duration - last.start >= 15) add(last.start, bn ? 'শেষ অংশ' : 'The last part'); }
  }
  if (out.length > 1 && duration - out.at(-1)[0] < 12) out.pop(); return out.length >= 3 ? out.slice(0, 30) : [];
}
export const chapterText = (list, bn) => list?.length >= 3 ? `${bn ? 'চ্যাপ্টার' : 'Chapters'}\n${list.map(([t, n]) => `${clock(t)} ${n}`).join('\n')}` : '';

// What people really type in the search box: in Bangla letters, in English, and Bangla in English letters.
const SEARCH = {
  bn: { horror: ['ভূতের গল্প', 'bhuter golpo', 'bangla horror story', 'হরর গল্প', 'ভয়ের গল্প', 'bangla bhuter golpo', 'রহস্য গল্প', 'horror story bangla', 'বাংলা হরর স্টোরি', 'bhoyer golpo', 'bangla mystery story', 'bangla audio story', 'বাংলা গল্প', 'rohosso golpo', 'bangla animated story', 'bangla cartoon horror'], love: ['ভালোবাসার গল্প', 'bangla love story', 'valobashar golpo', 'প্রেমের গল্প', 'premer golpo', 'romantic story bangla', 'বাংলা গল্প', 'bangla golpo', 'bangla audio story', 'bangla animated story', 'sad love story bangla'], sad: ['কষ্টের গল্প', 'koster golpo', 'bangla sad story', 'আবেগের গল্প', 'emotional story bangla', 'বাংলা গল্প', 'bangla golpo', 'bangla audio story', 'bangla animated story', 'হৃদয়ছোঁয়া গল্প'], bright: ['বাংলা ভিডিও', 'bangla explained', 'বাংলায় জানুন', 'bangla tutorial', 'bangla animation'] },
  en: { horror: ['horror story', 'scary story', 'animated horror story', 'mystery story', 'creepy story', 'horror stories animated', 'ghost story', 'scary stories to listen to', 'true scary feeling'], love: ['love story', 'romantic story', 'animated love story', 'short love story', 'emotional story'], sad: ['sad story', 'emotional story', 'animated story', 'short story', 'heart touching story'], bright: ['explained', 'animation', 'learn', 'how it works', 'explainer video'] },
};
/** The Tags box of YouTube: whole phrases with commas, never more than it takes. A phrase with a space is counted with its two quotes. */
export function searchTags(given, tone, bn, room = TAG_ROOM) {
  const seen = new Set(), out = []; let used = 0; for (const raw of [...given, ...SEARCH[bn ? 'bn' : 'en'][tone in SEARCH.bn ? tone : 'bright']]) { const t = plain(raw).replace(/[#,<>"]/g, '').trim(), k = t.toLowerCase(), n = t.length + (/\s/.test(t) ? 2 : 0) + (out.length ? 1 : 0); if (t.length < 2 || t.length > 60 || seen.has(k) || used + n > room) continue; seen.add(k); out.push(t); used += n; } return out;
}
/** What to choose on the upload page, one line for each. `kit` is what kitFor made. */
export function settingsFor(kit, where, bn) {
  const story = kit.story.tone !== 'bright', yt = where === 'youtube' || where === 'shorts', real = kit.pictures === 'real', out = [];
  if (yt) out.push(['Category', story ? 'Entertainment' : 'Education'], ['Made for kids', kit.story.tone === 'horror' ? 'No' : 'No, unless it is made only for children'], ['Video language', bn ? 'Bangla' : 'English'], ['Altered content', real ? 'Yes: the pictures look real and were made with AI' : 'No: it is clearly a drawing'], ['Visibility', 'Public, or Schedule']);
  if (where === 'youtube') out.push(['Thumbnail', 'The wide one'], ['Subtitles', 'Upload the .srt file: YouTube can search it and translate it'], ['Playlist', 'Put every story of this kind in one playlist'], ['End screen', 'On the last 20 seconds: Subscribe, and the next video']);
  if (where === 'shorts') out.push(['Related video', 'Choose the full video, so one tap opens it']);
  if (where === 'fbreel' || where === 'fbpost') out.push(['Cover', where === 'fbpost' ? 'The wide thumbnail' : 'The tall thumbnail'], ['Audience', 'Public']); if (where === 'igreel' || where === 'igpost') out.push(['Cover', 'The tall thumbnail'], ['Also share to feed', 'On']); if (where === 'tiktok') out.push(['Who can watch', 'Everyone'], ['Cover', 'A frame with the title'], ['Comments, Duet and Stitch', 'On']);
  if (!yt && real) out.push(['AI label', 'On: the pictures look real and were made with AI']); return out;
}
