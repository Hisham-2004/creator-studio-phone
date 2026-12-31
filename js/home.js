import { $, el, icon, mmss, save, fileName, ask, toast, phone } from './ui.js';
import { projects, videos, templates, assets, removeProject, copyAssets, eraseAll } from './store.js';
import { setupMaker } from './maker.js';
import { ai, aiSettings } from './ai.js';
import { cleanProject, newId, packProject, unpackProject } from './project.js';
import { parseScript } from './script.js';
import { silentTake, audioContext } from './audio.js';
import { buildTimeline, renderFrame, ratio } from './render.js';
import { TEMPLATES } from './text.js';
import { cutOff, forgetCutOff, dropJob, stopAll, isLocked } from './jobs.js';
import { inside, toExports, visit } from './studio.js';
import { kitCard, keepKit } from './post-kit.js';
import { server, speak, prepareOffline, offlineSize } from './voices.js';

const silent = p => { const { scenes } = parseScript(p.source); return { timeline: buildTimeline(scenes, scenes.map(s => silentTake(s.speech)), p.shape, p.look), look: p.look, shape: p.shape, media: new Map(), cast: p.cast }; };
function thumb(p) {
  const [a, b] = ratio(p.shape), c = el('canvas', { width: Math.round(360 * a / Math.min(a, b)), height: Math.round(360 * b / Math.min(a, b)) });
  const v = silent(p); renderFrame(c.getContext('2d', { alpha: false }), v, (v.timeline.scenes[0]?.reveals[0] ?? 0) + .8); return c;
}
const when = t => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export function setupHome(open) {
  const create = async fields => { const p = cleanProject(fields); await projects.set(p.id, p); open(p.id); };
  const maker = setupMaker(open); $('newVideo').onclick = () => maker(true); $('pasteScript').onclick = () => create({ name: 'Untitled video', source: '' }).catch(e => toast(e.message));
  if (phone) $('aiBox').hidden = true;
  $('aiSet').onclick = () => aiSettings(() => showHome());
  $('erase').onclick = async () => { if (!await ask({ title: 'Delete all your data?', text: 'Every project, picture, recording, finished video and saved template in this browser will be deleted, and on this computer the saved voices, your voice sample and AI keys. This cannot be undone.', ok: 'Delete everything', danger: true })) return; try { stopAll(); await eraseAll(); if (server.up && !server.phone) await fetch('api/data', { method: 'DELETE' }); ai.text = ai.image = null; toast('Everything was deleted.'); } catch (e) { toast(e.message); } showHome(); };
  $('importFile').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      if (f.size > 300e6) throw new Error('That project file is too large to open here.');
      const { project, files } = unpackProject(await f.text());
      for (const [k, b] of files) await assets(project.id).set(k, b);
      await projects.set(project.id, project); open(project.id);
    } catch (err) { toast(err.message); }
  };
  $('templates').append(...TEMPLATES.map(t => { const p = cleanProject({ name: t.name, source: t.source, shape: t.shape, voice: t.voice, tune: t.tune, cast: t.cast, look: { ...t.look, theme: t.theme } }); return el('div', { className: 'card' }, el('button', { className: 'open', 'aria-label': `Use template: ${t.name}`, onclick: () => create({ ...p, id: undefined, created: undefined, updated: undefined }).catch(e => toast(e.message)) }, thumb(p)), el('b', { textContent: t.name }), el('small', { textContent: t.about })); }));

  const card = p => {
    const menu = el('select', { disabled: isLocked(p.id), 'aria-label': `More for ${p.name}`, onchange: async () => {
      const act = menu.value; menu.value = '';
      try {
        if (act === 'rename') { const n = await ask({ title: 'Rename video', value: p.name, ok: 'Rename' }); if (n) await projects.set(p.id, { ...p, name: n }); }
        if (act === 'copy') { const c = { ...p, id: newId(), name: `${p.name} (copy)`, created: Date.now(), updated: Date.now() }; await copyAssets(p.id, c.id); await projects.set(c.id, c); }
        if (act === 'template') { const n = await ask({ title: 'Save as a template', value: p.name, ok: 'Save' }); if (n) { const t = { ...p, id: newId(), name: n, updated: Date.now() }; await copyAssets(p.id, t.id); await templates.set(t.id, t); toast('Saved under “Your templates”.'); } }
        if (act === 'file') save(await packProject(p, await assets(p.id).list()), fileName(p.name) + '.kothachitro');
        if (act === 'delete' && await ask({ title: `Delete “${p.name}”?`, text: 'Its script, pictures and recordings will be removed from this browser. This cannot be undone. Finished videos stay.', ok: 'Delete', danger: true })) { dropJob(p.id); await removeProject(p.id); }
        showHome();
      } catch (e) { toast(e.message); }
    } }, ...[['', 'More'], ['rename', 'Rename'], ['copy', 'Duplicate'], ['template', 'Save as a template'], ['file', 'Save project file'], ['delete', 'Delete']].map(([v, t]) => new Option(t, v)));
    return el('div', { className: 'card' }, el('button', { className: 'open', 'aria-label': `Open ${p.name}`, onclick: () => open(p.id) }, thumb(p)), el('b', { textContent: p.name }), el('small', { textContent: `Edited ${when(p.updated)}` }), menu);
  };
  async function showHome() {
    let list = []; try { list = (await projects.all()).sort((a, b) => b.updated - a.updated); } catch (e) { toast(`Saving is not available in this browser window. ${e.message}`); }
    $('recentBox').hidden = !list.length; $('recent').replaceChildren(...list.map(p => card(cleanProject(p))));
    const cut = []; for (const c of cutOff()) if (await projects.get(c.id).catch(() => null)) cut.push(c); const still = cut.length, done_ = () => { forgetCutOff(); $('broken').hidden = true; };
    $('broken').hidden = !still; if (still) $('broken').replaceChildren(el('span', { textContent: `${cut.map(c => `“${c.name}”`).join(', ')} ${still > 1 ? 'were' : 'was'} still being made when the page closed. The project${still > 1 ? 's are' : ' is'} safe.` }), el('button', { className: 'main', textContent: 'Go on making', onclick: () => { done_(); for (const c of cut) open(c.id, { mode: c.mode === 'plan' ? 'assisted' : c.mode, ai: c.ai, shapes: c.shapes, settings: c.settings }); } }), el('button', { textContent: 'Dismiss', onclick: done_ }));
    const own = (await templates.all().catch(() => [])).sort((a, b) => b.updated - a.updated); $('ownBox').hidden = !own.length; $('own').replaceChildren(...own.map(raw => { const t = cleanProject(raw); return el('div', { className: 'card' }, el('button', { className: 'open', 'aria-label': `Use your template: ${t.name}`, onclick: async () => { try { const n = { ...t, id: newId(), created: Date.now(), updated: Date.now() }; await copyAssets(t.id, n.id); await projects.set(n.id, n); open(n.id); } catch (e) { toast(e.message); } } }, thumb(t)), el('b', { textContent: t.name }), el('button', { textContent: 'Delete', onclick: async () => { if (await ask({ title: `Delete the template “${t.name}”?`, text: 'Videos you made from it stay.', ok: 'Delete', danger: true })) { for (const [k] of await assets(t.id).list()) await assets(t.id).del(k); await templates.del(t.id); showHome(); } } })); }));
    $('aiState').textContent = !ai.up ? 'Only in the computer version. Everything else works without it.' : ai.text || ai.image ? [ai.text && `Storyboards: ${ai.text.model}`, ai.image && `Pictures: ${ai.image.model || ai.image.provider}`].filter(Boolean).join('. ') + '.' : 'Not set up. Everything works without it.';
    const done = (await videos.all().catch(() => [])).sort((a, b) => b.at - a.at); $('exportsBox').hidden = !done.length;
    const all = inside && done.length ? [el('li', {}, el('span', { textContent: 'Choose any of these and save them as one folder or one ZIP, on the Exports page.' }), el('button', { className: 'main', textContent: 'Put all in Exports', onclick: async e => {
      const b = e.currentTarget, was = b.textContent; b.disabled = true; try { for (const [i, v] of [...done].reverse().entries()) { b.textContent = `Copying ${i + 1} of ${done.length}…`; await toExports(v); } visit('/exports/'); } catch (err) { toast(err.message); } b.textContent = was; b.disabled = false; } }))] : [];
    $('exports').replaceChildren(...all, ...done.map(v => el('li', {}, el('span', {}, v.name, ' ', el('small', { textContent: `${mmss(v.duration)}, ${(v.blob.size / 1e6).toFixed(1)} MB, ${when(v.at)}` })), el('button', { textContent: 'Save', onclick: () => save(v.blob, fileName(v.name) + '.' + v.ext) }), ...(v.kit ? [el('button', { textContent: 'Thumbnail and post', onclick: e => { const li = e.currentTarget.closest('li'), open = li.querySelector('.kit'); open ? open.remove() : li.append(kitCard(v.kit, v, keepKit(v))); } })] : []), el('button', { textContent: 'Remove', onclick: async () => { if (await ask({ title: 'Remove this finished video?', text: 'It is removed from this browser. Copies you saved stay.', ok: 'Remove', danger: true })) { await videos.del(v.id); showHome(); } } }))));
    $('voiceNote').textContent = server.phone && server.up ? 'These voices are free and run on this device. Each downloads once, then works without internet. Making speech on a phone takes longer than the speech itself.' : server.up ? 'All are free. Offline voices download once, then work without internet. The others need internet.' : server.problem || 'The voice server is not running, so only your own recordings work right now.';
    $('voiceList').replaceChildren(...Object.entries(server.voices).map(([k, name]) => el('li', {}, el('span', { textContent: name }), el('button', { onclick: async e => {
      const b = e.currentTarget; b.disabled = true; const ctx = audioContext(); ctx.resume();
      try { if (server.offline?.[k]) { const no = await prepareOffline(k, q => toast(`Getting this voice ready: ${Math.round(q * 100)}% of ${offlineSize(k)} MB`)); if (no) throw new Error(no); toast(''); } const t = await speak(!/(^|-)en/.test(k) ? 'হ্যালো, আমি কথাচিত্রে আপনার গল্প বলব।' : 'Hello, I can tell your story in Kothachitro.', k), n = ctx.createBufferSource(); n.buffer = t.buffer; n.connect(ctx.destination); n.start(); } catch (err) { toast(err.message); } b.disabled = false;
    } }, icon('play'), 'Listen'))));
    const est = await navigator.storage?.estimate?.().catch(() => null); if (est?.quota) $('space').textContent = `Using ${(est.usage / 1e6).toFixed(0)} MB of about ${(est.quota / 1e9).toFixed(0)} GB this browser allows.`;
  }
  // the sample video on the home screen: the real engine, playing live
  const show = TEMPLATES.find(t => t.id === 'cast'), demo = silent(cleanProject({ source: show.source, look: { ...show.look, theme: show.theme } })), g = $('demo').getContext('2d', { alpha: false }), still = matchMedia('(prefers-reduced-motion: reduce)');
  let t0 = null, last = 0;
  const loop1 = now => { t0 ??= now; if (now - last > 32) { last = now; renderFrame(g, demo, still.matches ? 9 : (now - t0) / 1000 % demo.timeline.duration); } };
  let turning = false; const turn = now => { if ($('home').hidden) { turning = false; return; } loop1(now); if (!still.matches) requestAnimationFrame(turn); else turning = false; };
  return start => { maker(start === true); showHome(); if (!turning) { t0 = null; turning = true; requestAnimationFrame(turn); } };
}
