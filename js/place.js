// Placing things by hand: click something on the preview, drag it, or pull its corner to resize.
const NAMES = { drawing: ['x', 'y', 'size'], heading: ['hx', 'hy', 'hsize'], presenter: ['px', 'py', 'psize'] };
export function setupPlacing(app, view, { ops, busy, sceneAt, draw, pick }) {
  const g = view.getContext('2d'), hitOf = id => app.hits?.find(h => h.id === id), px = () => view.width / Math.max(1, view.clientWidth); let drag = null;
  const local = (h, x, y) => { const dx = x - h.x - h.w / 2, dy = y - h.y - h.h / 2, c = Math.cos(-h.turn), s = Math.sin(-h.turn); return [dx * c - dy * s, dx * s + dy * c]; };
  const spot = e => { const r = view.getBoundingClientRect(); return [(e.clientX - r.left) * view.width / r.width, (e.clientY - r.top) * view.height / r.height]; };
  view.onpointerdown = e => {
    if (busy() || !app.scenes.length) return; const [x, y] = spot(e), near = 22 * px(), now = hitOf(app.element); let grab = 'move', h = null;
    if (now) { const [a, b] = local(now, x, y); if (Math.hypot(a - now.w / 2, b - now.h / 2) < near) { grab = 'size'; h = now; } }
    h ??= [...app.hits || []].reverse().find(q => q.id !== 'caption' && (() => { const [a, b] = local(q, x, y); return Math.abs(a) <= q.w / 2 && Math.abs(b) <= q.h / 2; })());
    const i = sceneAt(); if (i !== app.selected) pick(i); app.element = h?.id || null; if (!h) return draw();
    view.setPointerCapture(e.pointerId); const s = app.video.timeline.scenes[i], kind = h.id.startsWith('add') ? 'adds' : h.id.startsWith('actor') ? 'actors' : '', add = kind ? +h.id.slice(kind === 'adds' ? 3 : 5) : -1, o = add < 0 ? s.set : s[kind][add].set, k = NAMES[h.id] || ['x', 'y', 'size'];
    drag = { x, y, i, add, kind, o, k, grab, was: [o[k[0]] || 0, o[k[1]] || 0, o[k[2]] ?? 100], reach: Math.hypot(...local(h, x, y)), h, moved: false }; draw();
  };
  view.onpointermove = e => {
    if (!drag) return; const [x, y] = spot(e), d = drag; if (!d.moved && Math.hypot(x - d.x, y - d.y) < 4 * px()) return; d.moved = true;
    const near = v => Math.abs(v) < 1 ? 0 : Math.max(-100, Math.min(100, Math.round(v * 10) / 10)); // settles at its own place when close
    if (d.grab === 'size') d.o[d.k[2]] = Math.max(d.k[2] === 'psize' || d.kind === 'actors' ? 40 : 20, Math.min(d.k[2] === 'psize' ? 180 : 300, Math.round(d.was[2] * Math.hypot(...local(d.h, x, y)) / Math.max(1, d.reach))));
    else { d.o[d.k[0]] = near(d.was[0] + (x - d.x) / view.width * 100); d.o[d.k[1]] = near(d.was[1] + (y - d.y) / view.height * 100); }
    draw();
  };
  const release = keep => {
    if (!drag) return; const d = drag; drag = null; if (!d.moved) return; app.commit(); const after = d.k.map((k, n) => keep ? d.o[k] ?? d.was[n] : d.was[n]), part = Object.fromEntries(d.k.map((k, n) => [k, after[n] === (n === 2 ? 100 : 0) ? '' : after[n]])), s = app.scenes[d.i];
    if (d.add < 0) ops.put(d.i, { set: { ...s.set, ...part } }); else ops.put(d.i, { [d.kind]: s[d.kind].map((a, n) => n === d.add ? { ...a, set: { ...a.set, ...part } } : a) }); app.commit(); app.showPanel();
  };
  view.onpointerup = () => release(true); view.onpointercancel = () => release(false);
  // the frame around the chosen thing: only on the preview, never in the video
  return () => {
    const h = hitOf(app.element); if (!h) return; const k = px(); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.translate(h.x + h.w / 2, h.y + h.h / 2); g.rotate(h.turn);
    g.strokeStyle = '#fff'; g.lineWidth = 4 * k; g.strokeRect(-h.w / 2, -h.h / 2, h.w, h.h); g.strokeStyle = '#E8286B'; g.lineWidth = 2 * k; g.setLineDash([8 * k, 6 * k]); g.strokeRect(-h.w / 2, -h.h / 2, h.w, h.h); g.setLineDash([]);
    g.fillStyle = '#E8286B'; g.strokeStyle = '#fff'; g.beginPath(); g.arc(h.w / 2, h.h / 2, 9 * k, 0, 7); g.fill(); g.stroke(); g.restore();
  };
}
