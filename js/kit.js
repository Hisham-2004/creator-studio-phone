// The small controls every panel is made of.
import { el } from './ui.js';
export const label = (t, ...k) => el('label', {}, t, ...k);
export const tick = (t, on, f) => el('label', { className: 'tick' }, el('input', { type: 'checkbox', checked: on, onchange: e => f(e.target.checked) }), t);
export const pick = (list, now, f, paint) => { const box = el('div', { className: 'choices' }); const mark = v => [...box.children].forEach(b => b.setAttribute('aria-pressed', b.value === v)); box.append(...list.map(([v, t], i) => el('button', { value: v, className: paint ? 'dot' : '', textContent: paint ? '' : t, 'aria-label': paint ? `Skin tone ${i + 1}` : t, style: paint ? `background:${v}` : '', onclick: () => { mark(v); f(v); } }))); mark(now); return box; };
export const group = (t, ...k) => el('fieldset', {}, el('legend', { textContent: t }), ...k);
export const file = (t, accept, f, multiple) => el('label', { className: 'file' }, t, el('input', { type: 'file', accept, multiple: !!multiple, onchange: async e => { const x = [...e.target.files]; e.target.value = ''; if (x.length) await f(x); } }));
export const drop = (t, list, now, f) => { const s = el('select', { onchange: e => f(e.target.value) }, ...list.map(([v, n]) => new Option(n, v))); s.value = now; return label(t, s); };
export const slide = (t, now, [min, max, step], show, f, live = true) => { const out = el('output', { textContent: show(now) }), go = e => { out.textContent = show(+e.target.value); if (live || e.type === 'change') f(+e.target.value); }; return el('label', {}, el('span', {}, t, ': ', out), el('input', { type: 'range', min, max, step, value: now, oninput: go, onchange: live ? null : go })); };
const open = new Map();
export const fold = (t, ...k) => { const d = el('details', { open: !!open.get(t) }, el('summary', { textContent: t }), el('div', { className: 'fold' }, ...k)); d.ontoggle = () => open.set(t, d.open); return d; };
export const cap = s => s[0].toUpperCase() + s.slice(1);
export const pairs = o => Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]);

