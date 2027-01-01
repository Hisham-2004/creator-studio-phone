// The way from the script studio to the rest of Creator Studio: the video, its subtitles, a cover and the words for the post.
import { el, toast, fileName } from './ui.js';
import { cues } from './export.js';
import { postText, cover } from './social.js';
import { postOf, thumbJpg, reachFor } from './post-kit.js';
export const inside = globalThis.document?.documentElement.dataset.home === 'creator';
const sent = new WeakMap(); // a finished video -> where it is in Creator Studio
async function call(method, path, body, headers = {}) {
  let r; try { r = await fetch('/api' + path, { method, body, headers }); } catch { throw new Error('Creator Studio was closed. Start it again.'); }
  const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'That did not work.'); return d;
}
// The page around this one changes, and this one stays alive behind it.
export function visit(url) { if (parent !== window) parent.dispatchEvent(new parent.CustomEvent('creator-go', { detail: url })); else location.href = url; }
export const tellHome = what => { if (inside && parent !== window) parent.dispatchEvent(new parent.CustomEvent('script-jobs', { detail: what })); };
// What the editor needs to know about a finished video.
export function handoff(app, r) {
  const t = r.kit ? postOf(r.kit) : postText(app.p, app.scenes, r.keys || []);
  return { name: (fileName(r.name) + (r.clip ? ` - Short ${r.clip.n + 1}` : r.keys ? { wide: ' (wide)', tall: ' (reels)', feed: ' (post)' }[r.shape] || '' : '')).slice(0, 200), title: t.title, text: t.text, tags: t.tags, search: r.kit ? reachFor(r.kit, r.kit.keys?.[0] || (r.kit.shape === 'tall' ? 'shorts' : 'youtube')).search : '', category: r.kit?.story.tone === 'bright' ? '27' : '24', synthetic: r.kit?.pictures === 'real', burned: !!r.video.look.captions, cues: cues(r.timeline).map(([start, end, text]) => ({ start: Math.max(0, start), end: Math.max(0, end), text })) };
}
const stamp = kit => kit ? JSON.stringify([kit.look, kit.typed, kit.search, kit.story.title, kit.story.post, kit.shape]) : '', picture = r => r.kit ? thumbJpg(r.kit, r.kit.shape === 'tall') : cover(r.video, r.at);
async function send(app, r, step) {
  const old = sent.get(r.blob), now = stamp(r.kit); if (old?.now === now) return old.to; const about = handoff(app, r); let id = old?.id;
  if (!id) { step('Copying the video…'); id = (await call('PUT', '/media/upload', r.blob, { 'X-File-Name': encodeURIComponent(`${about.name}.${r.ext}`) })).asset.id; } step(old ? 'Bringing the changes…' : 'Making the project…');
  const to = await call('POST', '/handoff', JSON.stringify({ assetId: id, ...about }), { 'Content-Type': 'application/json' });
  if (!to.again || old) await picture(r).then(c => call('PUT', `/projects/${to.projectId}/thumbnail?format=jpg`, c)).catch(() => toast('The video is there, but without its thumbnail.'));
  sent.set(r.blob, { to, id, now }); return to;
}
export function studioButtons(app, r) {
  if (!inside) return ''; const box = el('div', { className: 'row studio' });
  const b = (text, main, where) => el('button', { className: main, textContent: text, onclick: async e => {
    const all = [...box.children]; all.forEach(x => { x.disabled = true; }); try { visit(where(await send(app, r, s => { e.target.textContent = s; }))); } catch (err) { toast(err.message); } e.target.textContent = text; all.forEach(x => { x.disabled = false; });
  } });
  box.append(b('Edit this video', 'main', s => `/editor/?id=${s.projectId}`), b('Thumbnail', '', s => `/thumbnail/?id=${s.projectId}`), b('Publish', '', s => `/publish/?export=${s.exportId}`)); return box;
}
// Finished videos kept in this browser go to Exports, where several can be put in one folder or ZIP.
export async function toExports(v) {
  const name = fileName(v.name).slice(0, 200), { asset } = await call('PUT', '/media/upload', v.blob, { 'X-File-Name': encodeURIComponent(`${name}.${v.ext}`) });
  return call('POST', '/handoff', JSON.stringify({ assetId: asset.id, name, title: v.name.slice(0, 300), ...(v.kit ? postOf(v.kit) : {}) }), { 'Content-Type': 'application/json' }).then(async to => { if (v.kit && !to.again) await thumbJpg(v.kit, v.kit.shape === 'tall').then(c => call('PUT', `/projects/${to.projectId}/thumbnail?format=jpg`, c)).catch(() => {}); return to; });
}
