// The Shorts of a video on the screen: how many, which moments, and the finished ones.
import { el, toast, save, fileName, mmss } from './ui.js';
import { LENGTHS, MOST, another, stretch, picksOf } from './clips.js';
import { drop } from './kit.js';
import { kitCard, keepKit, zip, thumbJpg, allWords } from './post-kit.js';
import { studioButtons } from './studio.js';
export const COUNTS = [[0, 'None'], ...Array.from({ length: MOST }, (_, i) => [i + 1, i ? `${i + 1} shorts` : '1 short'])];
const seen = new Map(); // project -> starts that were already offered
const words = (t, n = 64) => { const s = t.replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s; };
/** What will be cut, before it is made. */
export function shortsBox(app) {
  const set = app.p.shorts, put = part => { app.change({ shorts: { ...app.p.shorts, ...part } }); app.showPanel(); }, T = app.video.timeline, clips = set.n ? app.clips() : [], keep = list => put({ picks: picksOf(list, T) });
  const row = (c, i) => {
    const S = T.scenes, was = seen.get(app.p.id) || seen.set(app.p.id, new Set()).get(app.p.id); was.add(c.a); const b = (text, label, on, off) => el('button', { className: 'small', textContent: text, 'aria-label': `${label}, short ${i + 1}`, title: label, disabled: off, onclick: on }), move = (side, by) => stretch(T, clips, i, side, by), go = next => keep(clips.map((x, k) => k === i ? next : x));
    return el('li', {}, el('div', { className: 'cliphead' }, el('b', { textContent: `${i + 1}` }), el('span', { textContent: `${mmss(c.from)} to ${mmss(c.to)}` }), el('small', { textContent: `${Math.round(c.to - c.from)} s` })), el('p', { textContent: words(S[c.a].speech) }), el('p', { className: 'last', textContent: words(S[c.b].speech) }),
      el('div', { className: 'row' }, b('Play', 'Play this moment', () => app.playPart(c.from, c.to)), b('Another moment', 'Find another moment', () => { const n = another(app.p, T, clips, i, was); if (!n) { was.clear(); return toast('There is no other good moment left. The list starts again from the beginning.'); } go({ ...n, own: true }); }),
        ), el('div', { className: 'trim' }, el('span', { className: 'pair' }, el('small', { textContent: 'Begins' }), b('−', 'Begin one scene earlier', () => go(move('a', -1)), !move('a', -1)), b('+', 'Begin one scene later', () => go(move('a', 1)), !move('a', 1))), el('span', { className: 'pair' }, el('small', { textContent: 'Ends' }), b('−', 'End one scene earlier', () => go(move('b', -1)), !move('b', -1)), b('+', 'End one scene later', () => go(move('b', 1)), !move('b', 1)))));
  };
  const link = el('input', { type: 'text', value: set.link, placeholder: 'https://youtu.be/…', onchange: () => { const u = link.value.trim(); app.change({ shorts: { ...app.p.shorts, link: u } }); if (u && !app.p.shorts.link) return toast('A link starts with https://'); for (const r of (app.posts || []).filter(x => x.clip && x.kit)) { r.kit.full = app.p.shorts.link; keepKit(r)(); } app.showPanel(); } });
  const made = (app.posts || []).filter(r => r.clip), many = el('div', { className: 'picks' }, drop('How many', COUNTS, set.n, v => { remember(+v, set.length); put({ n: +v }); }), set.n ? drop('How long', Object.entries(LENGTHS), set.length, v => { remember(set.n, +v); put({ length: +v, picks: [] }); }) : '');
  return el('div', { className: 'group shorts' }, el('h3', { textContent: 'Shorts and Reels from this video' }), el('small', { textContent: 'The best moments are cut out and drawn again for a phone, 9:16. Each one ends by sending people to the full video, and stays under the 3 minutes of YouTube Shorts.' }), many,
    set.n && clips.length < set.n ? el('small', { className: 'bad', textContent: clips.length ? `Only ${clips.length} good moment${clips.length > 1 ? 's fit' : ' fits'} in this video. Choose a shorter length for more.` : 'This video is too short to cut shorts from.' }) : '',
    clips.length ? el('details', { open: !made.length, className: 'chosen' }, el('summary', { textContent: 'The chosen moments' }), el('ol', { className: 'clips' }, ...clips.map(row)), set.picks.length ? el('button', { className: 'ghost', textContent: 'Choose the best ones again', onclick: () => { seen.delete(app.p.id); put({ picks: [] }); } }) : '') : '',
    app.result && clips.length ? el('button', { className: made.length ? '' : 'main', id: 'cutShorts', textContent: made.length ? 'Make these shorts again' : `Make ${clips.length > 1 ? `these ${clips.length} shorts` : 'this short'}`, disabled: !!app.job, onclick: () => app.cutShorts() }) : '',
    made.length ? el('label', {}, 'Link of the full video, after you upload it', link, el('small', { textContent: 'It is then written in the post and the first comment of every short. In YouTube Studio, also choose the full video under “Related video”: that is the link people can tap on a Short.' })) : '',
    made.length ? madeShorts(app, made) : '');
}
const part = r => `Short ${r.clip.n + 1}`;
function madeShorts(app, made) {
  const all = el('button', { className: 'main', textContent: app.result ? 'Save the video and all shorts in one ZIP' : 'Save all shorts in one ZIP', onclick: async () => { const t = all.textContent; all.disabled = true; all.textContent = 'Packing…'; try { save(await packAll(app, made), `${fileName(made[0].name)}.zip`); } catch (e) { toast(e.message); } all.disabled = false; all.textContent = t; } });
  return el('div', { className: 'madeshorts' }, all, el('ul', {}, ...made.map(r => { const file = `${fileName(r.name)} - ${part(r)}.${r.ext}`, more = el('details', {}, el('summary', { textContent: 'Thumbnail and post' })); more.ontoggle = () => { if (more.open && more.children.length < 2 && r.kit) more.append(kitCard(r.kit, { ...r, name: `${r.name} - ${part(r)}` }, keepKit(r))); };
    const f = new File([r.blob], file, { type: r.blob.type }); return el('li', {}, el('b', { textContent: `${part(r)}, ${mmss(r.timeline.duration)}` }), el('video', { controls: true, playsInline: true, preload: 'metadata', src: r.url }), el('div', { className: 'row' }, el('button', { textContent: 'Save', onclick: () => save(r.blob, file) }), navigator.canShare?.({ files: [f] }) ? el('button', { textContent: 'Share', onclick: () => navigator.share({ files: [f] }).catch(() => {}) }) : ''), studioButtons(app, r), r.kit ? more : ''); })));
}
export async function packAll(app, made = []) {
  const name = fileName((app.result || made[0]).name), files = [], add = async (folder, r, title) => { files.push([`${name}/${folder}${title}.${r.ext}`, r.blob]); if (r.kit) { const tall = r.shape === 'tall'; if (!r.clip) files.push([`${name}/${folder}${title} - thumbnail ${tall ? 'wide' : 'tall'}.jpg`, await thumbJpg(r.kit, !tall)]); files.push([`${name}/${folder}${title} - thumbnail.jpg`, await thumbJpg(r.kit, tall)], [`${name}/${folder}${title} - post text.txt`, new Blob(['\ufeff' + allWords(r.kit, r.clip ? ['shorts', 'fbreel', 'igreel', 'tiktok'] : undefined).replace(/\n/g, '\r\n')], { type: 'text/plain' })]); if (r.kit.srt) files.push([`${name}/${folder}${title} - subtitles.srt`, new Blob(['\ufeff' + r.kit.srt], { type: 'text/plain' })]); } };
  if (app.result) await add('', app.result, 'Full video'); for (const r of made) await add('Shorts/', r, part(r)); return zip(files);
}
/** The next new video begins with the same wish. */
export const wished = phone => { try { const w = JSON.parse(localStorage.kothachitroShorts || 'null'); if (w && w.n >= 0 && w.n <= MOST && w.length in LENGTHS) return w; } catch { /* the usual ones */ } return { n: phone ? 0 : 4, length: 60 }; };
export const remember = (n, length) => { try { localStorage.kothachitroShorts = JSON.stringify({ n, length }); } catch { /* private mode */ } };
