// The storyboard: every scene as a picture, with what will happen in it.
import { el, icon, toast, mmss } from './ui.js';
import { renderFrame, ratio } from './render.js';
import { planScript, writePlan, cut, isPlain } from './plan.js';
import { ai, planWithAI, aiSettings } from './ai.js';
import { PLACES } from './places.js';
import { shotBox } from './story.js';
import { CAMERAS } from './camera.js';
const GO = { none: 'cut', fade: 'fade', push: 'push', wipe: 'wipe', circle: 'circle', zoom: 'zoom', page: 'page turn', slide: 'slide up' };

export async function planAll(app, useAI, fresh) {
  const before = app.p.source, src = cut(before), base = planScript(src, { cast: app.p.cast, theme: app.p.look.theme, look: app.p.look, about: app.p.about }); let r = base;
  if (useAI) { const { parseScript } = await import('./script.js'); r = await planWithAI(parseScript(src).scenes, base, app.p.cast, fresh, app.p.about); if (!r) return null; if (app.p.source !== before) throw new Error('The script changed while the AI was working, so its plan was not used.'); }
  const have = new Set(app.p.cast.map(c => c.name.toLowerCase())), cast = [...app.p.cast, ...r.cast.filter(c => !have.has(c.name.toLowerCase()))], briefs = r.plan.filter(p => p.picture).map(p => [p.narration, p.picture]);
  app.commit(); app.change({ source: writePlan(src, r.plan), cast, briefs: briefs.length ? briefs : app.p.briefs }, { select: 0 }); app.commit(); app.lastPlan = r; return r;
}
export function storyboard(app, ops, editor) {
  let from = null; const run = (useAI, fresh) => async e => { const b = e.currentTarget, was = b.textContent; b.disabled = true; b.textContent = useAI ? 'The AI is planning' : 'Planning'; try { const r = await planAll(app, useAI, fresh); if (r) toast(r.by === 'ai' ? `The AI planned ${r.plan.length} scenes. ${r.notes.length ? `${r.notes.length} choice${r.notes.length > 1 ? 's were' : ' was'} corrected. ` : ''}${r.spent}` : `Planned ${r.plan.length} scenes. Undo brings the old version back.`); } catch (x) { toast(x.message); } b.disabled = false; b.textContent = was; app.showPanel(); };
  const plain = isPlain(app.p.source), T = app.video.timeline, [a, b] = ratio(app.p.shape), w = 224, h = Math.round(w * Math.min(1.25, b / a));
  const cards = T.scenes.map((s, i) => { const c = el('canvas', { width: w, height: h }), chips = [s.set.place && PLACES[s.set.place]?.name, ...s.actors.map(x => `${x.name}: ${x.set.do || 'stand'}`), s.visual && s.visualText.match(/\[\s*(\w+)/)?.[1] || (/^[-•*]/.test(s.visualText) && 'list'), s.set.cam && CAMERAS[s.set.cam], i && s.go !== 'none' && `in: ${GO[s.go]}`, s.set.sound && `sound: ${s.set.sound}`].filter(Boolean);
    const li = el('li', { draggable: true, className: i === app.selected ? 'on' : '', ondragstart: () => { from = i; }, ondragover: e => e.preventDefault(), ondrop: e => { e.preventDefault(); if (from !== null && from !== i) ops.move(from, i - from); } }, el('button', { className: 'shot', 'aria-label': `Open scene ${i + 1}`, onclick: () => { app.selectScene(i, true); } }, c), el('div', {}, el('b', { textContent: `${i + 1}. ${s.heading || s.speech || 'Scene'}` }), el('small', { textContent: `${mmss(s.duration)}  ${chips.join(', ')}` })));
    li.shot = () => { const m = Math.min(s.end - .5, s.start + Math.max(s.reveals.at(-1) ?? 1, s.actors.length ? 1.6 : 0) + .9), k = c.height / b * a >= c.width ? c.width / a : c.height / b, big = shotCanvas(Math.round(a * k) * 2, Math.round(b * k) * 2); renderFrame(big.getContext('2d', { alpha: false }), app.video, m); const g = c.getContext('2d'); g.fillStyle = '#07161A'; g.fillRect(0, 0, w, h); g.drawImage(big, (w - big.width / 2) / 2, (h - big.height / 2) / 2, big.width / 2, big.height / 2); }; return li; });
  // draw the pictures one by one after the list is on screen, so opening it is instant
  let n = 0; const next = () => { const li = cards[n++]; if (!li) return; if (li.isConnected) { li.shot(); setTimeout(next); } }; setTimeout(next);
  const told = app.p.film?.look === 'toon'; // a story cartoon has its own planning button
  return [told ? '' : el('div', { className: 'row' }, el('button', { id: 'planAll', className: 'main', textContent: plain ? 'Cut into scenes and plan' : 'Plan the video', disabled: !app.scenes.length, onclick: run(false) }), ai.text ? el('button', { id: 'planAI', textContent: 'Plan with AI', disabled: !app.scenes.length, onclick: run(true) }) : ai.up ? el('button', { textContent: 'Set up AI (optional)', onclick: () => aiSettings(() => app.showPanel()) }) : ''),
    el('small', { textContent: 'Chooses drawings, people, places, camera and sound. Your words, and everything you already chose, stay as they are.' }),
    app.lastPlan?.notes?.length ? el('details', {}, el('summary', { textContent: `Corrected in the AI plan: ${app.lastPlan.notes.length}` }), el('ul', { className: 'plain' }, ...app.lastPlan.notes.map(t => el('li', { textContent: t })))) : '',
    el('div', { className: 'row' }, el('button', { onclick: () => ops.add(app.selected) }, icon('plus'), 'Add scene')), ...shotBox(app), el('ul', { className: 'board' }, ...cards), ...editor];
}
const pool = new Map(); const shotCanvas = (w, h) => { const k = w + 'x' + h; if (!pool.has(k)) pool.set(k, el('canvas', { width: w, height: h })); return pool.get(k); };
