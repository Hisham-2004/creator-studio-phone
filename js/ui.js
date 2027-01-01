// Small helpers for building the interface.
import { native, hand } from './native.js';
export const $ = id => document.getElementById(id);
// On a phone the studio starts from a script only, and is set up to be quick. Tablets and computers get everything.
export const phone = typeof navigator !== 'undefined' && !!(globalThis.AndroidApp || navigator.userAgentData?.mobile || (globalThis.matchMedia?.('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 600));
export function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (v === undefined || v === null) continue; if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); }
  e.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false)); return e;
}
const PATHS = {
  back: 'M15 5l-7 7 7 7', undo: 'M9 7L4 12l5 5M4 12h10a6 6 0 0 1 0 12h-1', redo: 'M15 7l5 5-5 5M20 12H10a6 6 0 0 0 0 12h1',
  script: 'M5 4h14M5 9h14M5 14h9M5 19h6', scene: 'M3 6h18v12H3zM8 6v12M16 6v12', person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6', style: 'M12 3a9 9 0 1 0 0 18c2 0 2-2 1-3s0-3 2-3h3a3 3 0 0 0 3-3c0-5-4-9-9-9zM8 10h.01M12 7h.01M16 9h.01',
  voice: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3', music: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  play: 'M7 4v16l13-8z', pause: 'M7 4v16M17 4v16', prev: 'M18 5l-9 7 9 7zM6 5v14', next: 'M6 5l9 7-9 7zM18 5v14', moon: 'M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z', shapes: 'M4 4h7v7H4zM17.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM7.5 13.5L12 21H3zM14 14h7v7h-7z', caption: 'M3 5h18v14H3zM7 11h4M13 11h4M7 15h7', plus: 'M12 5v14M5 12h14', lines: 'M4 7h9M4 12h14M4 17h6M16 5v4M10 15v4',
};
export function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path');
  for (const [k, v] of Object.entries({ viewBox: name === 'undo' || name === 'redo' ? '0 2 24 24' : '0 0 24 24', width: 22, height: 22, 'aria-hidden': 'true', fill: name === 'play' ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) s.setAttribute(k, v);
  p.setAttribute('d', PATHS[name]); s.append(p); return s;
}
export const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
export function save(blob, name) { if (native) { hand(blob, name).catch(e => toast(e.message)); return; } const a = el('a', { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
export const fileName = s => s.replace(/[\\/:*?"<>|#]/g, '').trim().slice(0, 80) || 'video';
// In a hidden copy of the studio (see jobs.js), messages and questions go to the studio the person sees.
export const hooks = { toast: null, ask: null };
let gone; export function toast(m) { if (hooks.toast) return hooks.toast(m); const t = $('toast'); t.textContent = m; clearTimeout(gone); if (m) gone = setTimeout(() => { t.textContent = ''; }, 7000); }
// A question in the page's own style. Resolves to the text, true, or null when cancelled.
export function ask({ title, text = '', value, ok = 'OK', danger }) {
  if (hooks.ask) return hooks.ask({ title, text, value, ok, danger });
  return new Promise(done => {
    const input = value !== undefined ? el('input', { type: 'text', value, maxLength: 120, 'aria-label': title }) : null;
    const d = el('dialog', {}, el('form', { method: 'dialog' }, el('h2', { textContent: title }), text && el('p', { textContent: text }), input, el('div', { className: 'row end' }, el('button', { value: '', textContent: 'Cancel', type: 'button', onclick: () => d.close('') }), el('button', { value: 'ok', textContent: ok, className: danger ? 'main danger' : 'main' }))));
    d.onclose = () => { d.remove(); done(d.returnValue === 'ok' ? (input ? input.value.trim() || null : true) : null); };
    document.body.append(d); d.showModal(); input?.select();
  });
}
