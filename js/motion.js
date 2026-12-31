// Ways to arrive, leave and keep moving. Everything depends only on time, so preview and MP4 agree.
const clamp = x => Math.max(0, Math.min(1, x));
export const ease = x => 1 - (1 - clamp(x)) ** 3;
export const pop = x => { x = clamp(x); return x === 0 ? 0 : 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2; };
const bounce = x => { x = clamp(x); const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + .75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + .9375; return n * (x -= 2.625 / d) * x + .984375; };
const about = (g, x, y, f) => { g.translate(x, y); f(); g.translate(-x, -y); };
export const LENGTH = { bounce: .8, draw: .8, wipe: .6, reveal: .6, rotate: .6, slide: .45 };

// t: seconds since the thing should appear. b: its box. u: one design unit in pixels.
export function enter(g, kind, t, b, u, draw) {
  if (t < 0) return;
  const q = clamp(t / (LENGTH[kind] || .45)), e = ease(q), cx = b.x + b.w / 2, cy = b.y + b.h / 2, pad = 60 * u;
  if (q >= 1 || kind === 'none') return draw();
  if (q <= 0) return;
  g.save();
  switch (kind) {
    case 'fade': g.globalAlpha *= e; break;
    case 'slide': g.globalAlpha *= e; g.translate((1 - e) * -90 * u, 0); break;
    case 'zoom': g.globalAlpha *= e; about(g, cx, cy, () => g.scale(1.6 - .6 * e, 1.6 - .6 * e)); break;
    case 'bounce': g.globalAlpha *= Math.min(1, q * 5); g.translate(0, (bounce(q) - 1) * Math.min(b.h + 200 * u, 420 * u)); break;
    case 'rotate': g.globalAlpha *= e; about(g, cx, cy, () => { g.rotate((1 - e) * -2.4); g.scale(e, e); }); break;
    case 'wipe': g.beginPath(); g.rect(b.x - pad, b.y - pad, (b.w + pad * 2) * e, b.h + pad * 2); g.clip(); break;
    case 'reveal': g.beginPath(); g.arc(cx, cy, Math.hypot(b.w / 2 + pad, b.h / 2 + pad) * e, 0, 7); g.clip(); break;
    case 'draw': { const r = Math.hypot(b.w, b.h) + pad; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * e); g.closePath(); g.clip(); break; }
    default: { const k = pop(q); if (k <= .001) { g.restore(); return; } about(g, cx, cy, () => g.scale(k, k)); }
  }
  draw(); g.restore();
}
// q: 0 while the scene is on, up to 1 when it has left.
export function leave(g, kind, q, W, H, u, draw) {
  if (q <= 0 || kind === 'none') return draw();
  if (q >= 1) return;
  g.save();
  if (kind === 'fade') g.globalAlpha *= 1 - q;
  else if (kind === 'shrink') { g.globalAlpha *= 1 - q * q; about(g, W / 2, H / 2, () => g.scale(1 - ease(q) * .9, 1 - ease(q) * .9)); }
  else if (kind === 'wipe') { g.beginPath(); g.rect(W * q, 0, W * (1 - q), H); g.clip(); }
  else if (kind === 'dissolve') { const n = 32, m = 18; g.beginPath(); for (let i = 0; i < n * m; i++) { const r = Math.sin(i * 127.1 + 11.7) * 43758.5453; if (r - Math.floor(r) > q) g.rect((i % n) * W / n, Math.floor(i / n) * H / m, W / n + 1, H / m + 1); } g.clip(); }
  else { g.globalAlpha *= 1 - q; g.translate(-120 * u * q * q, 0); }
  draw(); g.restore();
}
export function keepMoving(g, kind, t, b, u, draw) {
  if (!kind || kind === 'none') return draw();
  g.save(); const x = b.x + b.w / 2, y = b.y + b.h / 2;
  if (kind === 'float') g.translate(0, Math.sin(t * 1.8) * 12 * u);
  if (kind === 'pulse') about(g, x, y, () => { const k = 1 + Math.sin(t * 3) * .03; g.scale(k, k); });
  if (kind === 'sway') about(g, x, y, () => g.rotate(Math.sin(t * 1.6) * .035));
  if (kind === 'spin') about(g, x, y, () => g.rotate(t * .8));
  draw(); g.restore();
}

// How the new scene (a finished picture) takes over from the old one already on the canvas. q runs from 0 to 1.
export function blend(g, kind, q, next, W, H, u) {
  const e = q < .5 ? 4 * q ** 3 : 1 - (2 - 2 * q) ** 3 / 2; g.save();
  if (kind === 'push') { g.drawImage(g.canvas, -W * e, 0); g.drawImage(next, W * (1 - e), 0); }
  else if (kind === 'slide') { g.drawImage(next, 0, H * (1 - e)); }
  else if (kind === 'wipe') { const x = (W + 160 * u) * e; g.beginPath(); g.moveTo(0, 0); g.lineTo(x, 0); g.lineTo(x - 160 * u, H); g.lineTo(0, H); g.clip(); g.drawImage(next, 0, 0); }
  else if (kind === 'circle') { g.beginPath(); g.arc(W / 2, H / 2, Math.hypot(W, H) / 2 * e + .01, 0, 7); g.clip(); g.drawImage(next, 0, 0); }
  else if (kind === 'zoom') { g.globalAlpha = clamp(q * 1.6); const z = 1.25 - .25 * e; g.translate(W / 2, H / 2); g.scale(z, z); g.drawImage(next, -W / 2, -H / 2); }
  else if (kind === 'page') { const x = W * (1 - e); g.save(); g.shadowColor = '#00000070'; g.shadowBlur = 60 * u; g.shadowOffsetX = -18 * u; g.fillStyle = '#000'; g.fillRect(x, 0, W, H); g.restore(); g.drawImage(next, x, 0); const s = g.createLinearGradient(x, 0, x + 120 * u, 0); s.addColorStop(0, `rgba(0,0,0,${.28 * (1 - e)})`); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(x, 0, 120 * u, H); }
  else { g.globalAlpha = clamp(e); g.drawImage(next, 0, 0); }
  g.restore();
}
// An extra thing can travel: from x, y to tx, ty along a line, an arc or hops.
export function travel(o, now) {
  if (o.tx === undefined && o.ty === undefined) return o;
  const x = o.x || 0, y = o.y || 0, X = o.tx ?? x, Y = o.ty ?? y, q = clamp((now - (o.at ?? .3) - .4) / (o.dur || 2)), e = q * q * (3 - 2 * q);
  return { ...o, x: x + (X - x) * e, y: y + (Y - y) * e - (o.path === 'arc' ? Math.sin(Math.PI * e) * 18 : o.path === 'hop' ? Math.abs(Math.sin(Math.PI * 3 * e)) * 10 : 0) };
}
