// Draws any moment of the video. The preview and the MP4 both call renderFrame, so they always match.
import { drawShots } from './shots.js';
import { drawEnding } from './ending.js';
import { saying, toonAt, titleParts, openingTitle, drawTitle } from './toon.js';
import { mouthAt } from './avatar.js';
import { drawAvatar } from './avatar.js';
import { revealTimes, captionLines, spreadWords, formatLike, isEnding } from './script.js';
import { THEMES } from './themes.js';
import { ART, drawArt } from './art.js';
import { enter, leave, keepMoving, ease, pop, blend, travel } from './motion.js';
import { drawPlace, groundY, PLACES } from './places.js';
import { actorAt, drawActor, castMember } from './actor.js';
import { cameraAt, itemSpot } from './camera.js';
export { THEMES };

export const SIZES = { wide: [16, 9], tall: [9, 16], square: [1, 1], classic: [4, 3], feed: [4, 5] };
Object.setPrototypeOf(SIZES, null);
export const SHAPE_NAMES = { wide: 'Wide 16:9', tall: 'Tall 9:16', square: 'Square 1:1', classic: 'Classic 4:3', feed: 'Feed 4:5' };
// A shape is one of the names above, or a custom “21:9”.
export const validShape = s => { if (SIZES[s]) return true; const m = typeof s === 'string' && s.match(/^(\d{1,4}):(\d{1,4})$/); return !!m && m[1] / m[2] >= .45 && m[1] / m[2] <= 2.4; };
export const ratio = s => SIZES[s] || s.split(':').map(Number);
export const kindOf = s => { const [a, b] = ratio(s), r = a / b; return r > 1.2 ? 'wide' : r < .85 ? 'tall' : 'square'; };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const onColor = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); return r * .3 + g * .59 + b * .11 > 150 ? '#12222A' : '#FFFFFF'; };
const EMOJI = '"Noto Color Emoji","Segoe UI Emoji","Apple Color Emoji"';
const family = f => `"${f}","Hind Siliguri",${EMOJI},sans-serif`;
export const CAPTION_STYLES = { word: 'Follow each word', karaoke: 'Karaoke fill', sentence: 'Plain sentence', keyword: 'Big words', minimal: 'Minimal', animated: 'Animated', lesson: 'Lesson bar' };

export function buildTimeline(scenes, takes, shape, look = {}) {
  let t = 0; const kind = kindOf(shape), sounds = [];
  const most = look.cap?.style === 'keyword' ? 16 : kind === 'wide' ? 46 : 30;
  const out = scenes.map((s, i) => {
    const take = takes[i], set = s.set || {}, chat = set.take && s.say, film = s.visual?.type === 'shots', own = film && take.heard, lead = !i ? film ? .25 : .6 : own ? .06 : chat ? .2 : film ? .3 : .45, start = t, said = take.words;
    const duration = Math.max(lead + Math.max(take.duration, said.length ? said.at(-1).end : 0) + (own && i < scenes.length - 1 ? .06 : chat && i < scenes.length - 1 ? .15 : film && i < scenes.length - 1 ? .3 : .55) + (set.hold || 0), set.time || 0);
    t += duration;
    // corrected caption text keeps the time span of the speech; its words are placed by estimate
    const shown = s.caption && said.length ? spreadWords(s.caption, [[said[0].start, said.at(-1).end]]) : said;
    const reveals = revealTimes(s.visual, said, take.duration).map((r, k) => film && !k ? 0 : r + lead);
    const T = THEMES[set.theme] || THEMES[look.theme] || THEMES.rickshaw, go = i ? set.go || T.go : 'none';
    if (set.sound && set.sound !== 'none') for (const r of reveals.length ? reveals : [.1]) sounds.push({ t: start + r, name: set.sound });
    else if (look.fx) { // sound chosen for the scene, sparingly: a big moment, or a change of scene with some seconds since the last
      const big = s.visual && (['number', 'trend'].includes(s.visual.type) || s.visual.style === 'highlight'), quiet = start - (sounds.at(-1)?.t ?? -99) > 5;
      if (go !== 'none' && go !== 'fade' && quiet) sounds.push({ t: Math.max(0, start - .05), name: 'swish', level: .5 }); if (big && start + reveals[0] - (sounds.at(-1)?.t ?? -99) > .8) sounds.push({ t: start + reveals[0], name: s.visual.type === 'highlight' ? 'ding' : 'rise', level: .5 });
    }
    return { ...s, set, go, adds: s.adds || [], actors: s.actors || [], take, lead, start, duration, end: t, reveals, lines: captionLines(shown, most) };
  });
  return { scenes: out, duration: t, sounds };
}

function wrap(g, text, max) {
  const rows = []; let row = '';
  for (const w of text.split(/\s+/)) { const next = row ? row + ' ' + w : w; if (row && g.measureText(next).width > max) { rows.push(row); row = w; } else row = next; }
  rows.push(row); return rows;
}
function fit(g, text, w, h, size, face, weight, lh = 1.28) { // the largest text that fits the box
  for (let s = size; ; s *= .93) {
    g.font = `${weight} ${s}px ${face}`; const rows = wrap(g, text, w);
    if (s < 12 || (rows.length * s * lh <= h && rows.every(r => g.measureText(r).width <= w))) return { rows, size: s, step: s * lh, height: rows.length * s * lh, width: Math.max(...rows.map(r => g.measureText(r).width)) };
  }
}
const box = (g, x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
function arrow(g, x1, y1, x2, y2, p, c, lw) {
  if (p <= 0) return; const x = x1 + (x2 - x1) * p, y = y1 + (y2 - y1) * p, a = Math.atan2(y2 - y1, x2 - x1), k = lw * 2.6;
  g.strokeStyle = c; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x, y);
  g.moveTo(x - k * Math.cos(a - .6), y - k * Math.sin(a - .6)); g.lineTo(x, y); g.lineTo(x - k * Math.cos(a + .6), y - k * Math.sin(a + .6)); g.stroke();
}
const backs = new Map();
function background(g, name, W, H, u) {
  const key = name + W + 'x' + H;
  if (!backs.has(key)) { if (backs.size > 12) backs.clear(); const c = new OffscreenCanvas(W, H), b = c.getContext('2d'), T = THEMES[name]; b.fillStyle = T.bg; b.fillRect(0, 0, W, H); T.paint(b, W, H, u, T); backs.set(key, c); }
  g.drawImage(backs.get(key), 0, 0);
}

// Where things go. Worked out in design units (the short side is 1080), then scaled to pixels.
// `safe` keeps words and faces clear of the buttons that Reels, Shorts and TikTok draw over a tall video.
export const SAFE = { top: .14, bottom: .35 };
export const isSafe = (shape, look) => !!look.safe && ratio(shape)[1] / ratio(shape)[0] > 1.6;
export function layout(shape, W, H, who, captions, capPos, safe) {
  const u = Math.min(W, H) / 1080, w = W / u, h = H / u, kind = kindOf(shape), R = (x, y, a, b) => ({ x: x * u, y: y * u, w: a * u, h: b * u });
  if (safe && who === 'corner') who = 'center'; const up = safe ? h * SAFE.top + 14 : 0;
  if (who === 'auto') who = kind === 'tall' ? 'center' : 'right';
  let head, body, cap, av;
  if (kind === 'wide') {
    const k = Math.min(1, w / 1920), col = 740 * k, side = who === 'left' || who === 'right', bw = side ? w - col : w - 220, x = who === 'left' ? col - 110 : 110;
    head = R(x, 62, bw, 130); cap = R(x, h - 208, who === 'corner' ? w - 560 : bw, 140); body = R(x, 205, bw, h - (captions ? 440 : 320));
    av = who === 'left' ? [320 * k, h, 1.12 * k, 1] : who === 'right' ? [w - 320 * k, h, 1.12 * k, -1] : null;
    if (who === 'center') { av = [w / 2, h, .8, -1]; body.h = (h - 640) * u; cap = R(110, h - 130, w - 220, 110); }
  } else {
    const a = kind === 'tall' ? clamp((h - 900) / 1020 * 1.12, .55, 1.12) : .55, tall = 640 * a;
    head = R(100, safe ? up : kind === 'tall' ? 90 : 62, w - 200, safe ? 140 : kind === 'tall' ? 170 : 110); const top = safe ? up + 155 : kind === 'tall' ? 280 : 182;
    if (kind === 'square' && (who === 'left' || who === 'right')) { const r = who === 'right'; body = R(90, top, w - 180, 490); cap = R(r ? 80 : w - 690, 730, 610, 270); av = [r ? w - 215 : 215, h, .62, r ? -1 : 1]; }
    else if (who === 'off' || who === 'corner') { cap = R(80, h - (kind === 'tall' ? (who === 'corner' ? 620 : 440) : 230), who === 'corner' && kind === 'square' ? w - 480 : w - 160, kind === 'tall' ? 190 : 160); body = R(90, top, w - 180, h - top - (captions ? (kind === 'tall' ? (who === 'corner' ? 660 : 480) : 260) : who === 'corner' ? 420 : 120)); }
    else { cap = R(80, h - tall - 174, w - 160, 160); body = R(90, top, w - 180, h - tall - 204 - top + (captions ? 0 : 160)); av = [who === 'left' ? 300 * a : who === 'right' ? w - 300 * a : w / 2, h, a, who === 'left' ? 1 : -1]; }
  }
  if (safe) { const end = h * (1 - SAFE.bottom), top = up + 155; cap.x = 130 * u; cap.w = (w - 260) * u; if (who === 'off') { cap.y = (end - 205) * u; cap.h = 190 * u; body.h = ((captions ? end - 235 : end - 15) - top) * u; } }
  if (capPos === 'top') { const d = cap.h + 10 * u; cap = { ...cap, x: head.x, y: (safe ? up : 34) * u, w: head.w }; head.y += d * .9; body.y += d * .9; body.h -= d * .55; }
  if (capPos === 'middle') cap = { ...cap, y: (H - cap.h) / 2 };
  return { u, kind, who, head, body, cap, av: av && { x: av[0] * u, y: av[1] * u, k: av[2] * u, side: av[3] }, pip: who === 'corner' ? { x: (w - 215) * u, y: (h - (kind === 'tall' ? 250 : 215)) * u, r: 155 * u } : null };
}

function painter(g, T, u, t) {
  const face = family(T.display), text = (str, x, y, w, h, o = {}) => {
    if (!str) return null; const f = fit(g, str, w, h, o.size || 60, o.face || face, o.weight || T.weight, o.lh); g.fillStyle = o.color; g.textAlign = o.align || 'center'; g.textBaseline = 'middle';
    const cx = g.textAlign === 'center' ? x + w / 2 : x, top = o.top ? y : y + (h - f.height) / 2; f.rows.forEach((r, i) => g.fillText(r, cx, top + f.step * (i + .54))); return { ...f, top, left: g.textAlign === 'center' ? cx - f.width / 2 : x };
  };
  const emoji = (e, x, y, s) => { g.font = `${s}px ${EMOJI},sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(e, x, y + s * .06); };
  // an item's picture: a library drawing or an emoji
  const has = it => !!(it.emoji || ART[it.art]), sign = (it, x, y, s) => ART[it.art] ? drawArt(g, it.art, x, y, s * 1.12, t, T.hand) : it.emoji && emoji(it.emoji, x, y, s);
  return { text, sign, has };
}

function drawVisual(g, s, now, B, T, u, media, kind) {
  const v = s.visual, n = v.items.length, { text, sign, has } = painter(g, T, u, now), into = s.set.in || T.motion, col = i => T.colors[i % T.colors.length];
  const active = s.reveals.reduce((a, r, i) => now >= r ? i : a, -1), since = i => now - s.reveals[i];
  const show = (i, x, y, w, h, fn, how = into) => enter(g, how, since(i), { x, y, w, h }, u, () => { const pen = T.hand === 'line' && how === 'draw' && since(i) < .8; if (pen) marker(g, x + w / 2 + Math.cos(-Math.PI / 2 + ease(since(i) / .8) * Math.PI * 2) * Math.min(w, 500 * u) * .42, y + h / 2 + Math.sin(-Math.PI / 2 + ease(since(i) / .8) * Math.PI * 2) * Math.min(h, 500 * u) * .42, u, true); if (i !== active || n < 2) return fn(); g.save(); const k = 1 + .02 * Math.sin(since(i) * 4); g.translate(x + w / 2, y + h / 2); g.scale(k, k); g.translate(-x - w / 2, -y - h / 2); fn(); g.restore(); });
  const link = i => ease((since(i) + .25) / .4), plate = (cx, cy, r, i) => { g.beginPath(); if (T.node === 'square') g.roundRect(cx - r * .94, cy - r * .94, r * 1.88, r * 1.88, r * .28); else g.arc(cx, cy, r, 0, 7); g.fillStyle = T.soft; g.fill(); g.strokeStyle = col(i); g.lineWidth = 9 * u; g.stroke(); };
  const node = (it, i, cx, cy, r, lw, lh) => show(i, cx - lw / 2, cy - r, lw, r * 2 + (has(it) ? lh : 0), () => {
    if (has(it)) { plate(cx, cy, r, i); sign(it, cx, cy, r * 1.05); text(it.text, cx - lw / 2, cy + r + 12 * u, lw, lh, { size: 50 * u, color: T.ink, top: 1, lh: 1.15 }); }
    else { const w = Math.min(lw * .89, r * 2.6), h = r * 1.5; box(g, cx - w / 2, cy - h / 2, w, h, 26 * u, col(i)); text(it.text, cx - w / 2 + 14 * u, cy - h / 2, w - 28 * u, h, { size: 54 * u, color: onColor(col(i)) }); }
  });
  const titled = (it, x, y, w, h, o) => { const k = has(it) ? Math.min(h * .72, 70 * u) : 0; if (k) { sign(it, x + k * .62, y + h / 2, k); text(it.text, x + k * 1.35, y, w - k * 1.35, h, { ...o, align: 'left' }); } else text(it.text, x, y, w, h, o); };

  if (v.type === 'flow') {
    if (B.w > B.h * 1.25 || n < 3) {
      const cw = B.w / n, r = Math.min(cw * .32, B.h * .27, 135 * u), cy = B.y + B.h * (v.items.some(has) ? .4 : .5), half = q => has(q) ? r : Math.min(cw * .84, r * 2.6) / 2;
      v.items.forEach((it, i) => { const cx = B.x + cw * (i + .5); if (i) arrow(g, cx - cw + half(v.items[i - 1]) + 12 * u, cy, cx - half(it) - 16 * u, cy, link(i), T.line, 9 * u); });
      v.items.forEach((it, i) => node(it, i, B.x + cw * (i + .5), cy, r, cw * .94, B.y + B.h - cy - r - 12 * u));
    } else {
      const ch = B.h / n, r = Math.min(ch * .36, 90 * u), cx = B.x + r + 30 * u;
      v.items.forEach((it, i) => { const cy = B.y + ch * (i + .5); if (i) arrow(g, cx, cy - ch + r + 8 * u, cx, cy - r - 14 * u, link(i), T.line, 8 * u); });
      v.items.forEach((it, i) => { const cy = B.y + ch * (i + .5); show(i, B.x, cy - r, B.w, r * 2, () => { if (has(it)) { plate(cx, cy, r, i); sign(it, cx, cy, r * 1.05); } else { g.fillStyle = col(i); g.beginPath(); g.arc(cx, cy, r * .8, 0, 7); g.fill(); text(String(i + 1), cx - r, cy - r, r * 2, r * 2, { size: 60 * u, color: onColor(col(i)) }); } text(it.text, cx + r + 34 * u, cy - ch / 2, B.x + B.w - cx - r - 34 * u, ch, { size: 58 * u, color: T.ink, align: 'left' }); }); });
    }
  } else if (v.type === 'cycle') {
    const r = Math.min(B.h * .15, B.w * .11, 100 * u), lh = 78 * u, cx = B.x + B.w / 2, cy = B.y + (B.h - lh) / 2, rx = Math.min(B.w / 2 - r * 1.7, B.h * .95), ry = (B.h - lh) / 2 - r - 6 * u;
    const at = i => { const a = -Math.PI / 2 + i / n * Math.PI * 2; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, a]; };
    v.items.forEach((_, i) => {
      const j = (i + 1) % n, p = ease((now - (j ? s.reveals[j] : s.reveals[n - 1] + .5) + .3) / .5); if (p <= 0) return;
      const a = at(i)[2], step = Math.PI * 2 / n, pt = q => [cx + Math.cos(a + step * q) * rx, cy + Math.sin(a + step * q) * ry], [x0, y0] = at(i), [x1, y1] = at(j); let q0 = 0, q1 = 1;
      while (q0 < .45 && Math.hypot(pt(q0)[0] - x0, (pt(q0)[1] - y0) * (pt(q0)[1] > y0 ? .62 : 1)) < r + 18 * u) q0 += .01;
      while (q1 > .55 && Math.hypot(pt(q1)[0] - x1, (pt(q1)[1] - y1) * (pt(q1)[1] > y1 ? .62 : 1)) < r + 24 * u) q1 -= .01;
      const e = q0 + (q1 - q0) * p; g.strokeStyle = T.line; g.lineWidth = 8 * u; g.lineCap = 'round'; g.beginPath(); for (let q = q0; q <= e; q += .02) g.lineTo(...pt(q)); g.stroke();
      const [ax, ay] = pt(e - .03), [bx, by] = pt(e); arrow(g, ax, ay, bx, by, 1, T.line, 8 * u);
    });
    v.items.forEach((it, i) => { const [x, y] = at(i); node(it, i, x, y, r, Math.min(B.w * .32, 360 * u), lh); });
  } else if (v.type === 'orbit') {
    const [mover, still] = v.items, R = Math.min(B.h * .185, B.w * .15), rx = B.w * .4, ry = B.h * .34, cx = B.x + B.w / 2, cy = B.y + B.h * .46, a = now * .75 - 1.2, x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry, p = ease((since(0) + .1) / .9);
    const thing = (it, x, y, r, i) => show(i, x - r, y - r, r * 2, r * 2.6, () => { if (has(it)) sign(it, x, y, r * 1.7); else { g.fillStyle = col(i); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } });
    g.strokeStyle = T.line; g.lineWidth = 5 * u; g.setLineDash([16 * u, 14 * u]); g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, -1.2, -1.2 + Math.PI * 2 * p); g.stroke(); g.setLineDash([]);
    const far = Math.sin(a) < 0; if (far) thing(mover, x, y, R * .55, 0); if (still) thing(still, cx, cy, R, 1); if (!far) thing(mover, x, y, R * .55, 0);
    if (since(0) > .8) { const q = a + .55; arrow(g, cx + Math.cos(q - .05) * rx, cy + Math.sin(q - .05) * ry, cx + Math.cos(q) * rx, cy + Math.sin(q) * ry, 1, T.line, 7 * u); }
    if (still) show(1, cx - 200 * u, cy + R, 400 * u, 70 * u, () => text(still.text, cx - 200 * u, cy + R * .94, 400 * u, 62 * u, { size: 46 * u, color: T.ink }), 'fade');
    show(0, x - 180 * u, y, 360 * u, 60 * u, () => text(mover.text, x - 180 * u, y + R * .5, 360 * u, 62 * u, { size: 44 * u, color: T.ink }), 'fade');
  } else if (v.type === 'morph') { // one thing turns into the next as each is named
    const at = Math.max(0, active), it = v.items[at], old = v.items[at - 1], q = Math.min(1, Math.max(0, since(at)) / .7), size = Math.min(B.w * .6, B.h * .72), cx = B.x + B.w / 2, cy = B.y + B.h * .42; if (since(0) < 0) return;
    const one = (z, sx, sy, a, spin) => { g.save(); g.globalAlpha *= a; g.translate(cx, cy); g.rotate(spin); g.scale(sx, sy); if (has(z)) sign(z, 0, 0, size * .9); else { box(g, -size / 2, -size * .28, size, size * .56, 30 * u, col(at)); text(z.text, -size * .45, -size * .26, size * .9, size * .52, { size: 90 * u, color: onColor(col(at)) }); } g.restore(); };
    if (q < .5 && old) one(old, 1 - q * 1.1, 1 + q * .5, 1 - q * 1.4, q * .5); else { const e = old ? pop((q - .5) * 2) : pop(q); one(it, e || .01, (2 - e) * e || .01, 1, (1 - e) * -.4); }
    text((q < .5 && old ? old : it).text, B.x, B.y + B.h * .84, B.w, B.h * .16, { size: 72 * u, color: T.ink });
    if (n > 1) for (let i = 0; i < n; i++) { g.fillStyle = i <= at ? col(at) : T.soft; g.beginPath(); g.arc(cx + (i - (n - 1) / 2) * 34 * u, B.y + B.h * .815, 8 * u, 0, 7); g.fill(); }
  } else if (v.type === 'show') {
    const cols = Math.min(n, B.w > B.h * 1.1 ? (n > 4 ? 3 : n) : n > 2 ? 2 : n === 2 && B.h > B.w ? 1 : n), rows = Math.ceil(n / cols), cw = B.w / cols, ch = B.h / rows;
    v.items.forEach((it, i) => { const inRow = Math.min(cols, n - Math.floor(i / cols) * cols), x = B.x + (B.w - inRow * cw) / 2 + (i % cols) * cw, y = B.y + Math.floor(i / cols) * ch, lh = it.text ? Math.min(ch * .24, 100 * u) : 0, size = Math.min(cw * .8, (ch - lh) * .88, 480 * u), gap = (ch - lh - size) / 2;
      show(i, x + (cw - size) / 2, y + gap, size, size + lh, () => { if (has(it)) sign(it, x + cw / 2, y + gap + size / 2, size * .88); else { box(g, x + cw * .08, y + ch * .2, cw * .84, ch * .5, 26 * u, col(i)); return text(it.text, x + cw * .12, y + ch * .2, cw * .76, ch * .5, { size: 60 * u, color: onColor(col(i)) }); } text(it.text, x + 8 * u, y + gap + size + 6 * u, cw - 16 * u, lh, { size: 62 * u, color: T.ink }); }); });
  } else if (v.type === 'trend') {
    const it = v.items[0], p = ease(since(0) / 1.6), left = has(it) ? B.w * .34 : 0, X = B.x + left + 30 * u, w = B.w - left - 60 * u, lh = B.h * .2, h = B.h - lh - 20 * u, y0 = B.y + h, m = 5;
    if (has(it)) show(0, B.x, B.y, left, h, () => sign(it, B.x + left / 2, B.y + h / 2, Math.min(left, h) * .82)); if (since(0) < 0) return;
    for (let i = 0; i < m; i++) { const q = ease((since(0) - i * .22) / .6), f = .25 + .6 * (v.down ? m - 1 - i : i) / (m - 1), bw = w / m * .62; box(g, X + w / m * (i + .19), y0 - h * .82 * f * q, bw, Math.max(1, h * .82 * f * q), 10 * u, col(v.down ? 0 : 2)); }
    const a = [X + w * .06, y0 - h * (v.down ? .93 : .36)], b = [X + w * .94, y0 - h * (v.down ? .36 : .97)]; arrow(g, ...a, ...b, ease((since(0) - .6) / .9), T.line, 11 * u);
    show(0, B.x, B.y + B.h - lh, B.w, lh, () => text(it.text, B.x, B.y + B.h - lh, B.w, lh, { size: 66 * u, color: T.ink }), 'fade');
  } else if (v.type === 'list') {
    const rh = Math.min(B.h / n, 150 * u), top = B.y + (B.h - rh * n) / 2, r = rh * .33;
    v.items.forEach((it, i) => { const y = top + rh * (i + .5), x = B.x; show(i, x, y - rh / 2, B.w, rh, () => {
      if (has(it)) { g.fillStyle = T.soft; g.beginPath(); g.arc(x + r, y, r, 0, 7); g.fill(); sign(it, x + r, y, r * 1.25); }
      else { g.fillStyle = col(i); g.beginPath(); g.arc(x + r, y, r, 0, 7); g.fill(); g.strokeStyle = onColor(col(i)); g.lineWidth = r * .22; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x + r * .6, y + r * .05); g.lineTo(x + r * .9, y + r * .35); g.lineTo(x + r * 1.45, y - r * .35); g.stroke(); }
      text(it.text, x + r * 2 + 30 * u, y - rh / 2, B.w - r * 2 - 30 * u, rh, { size: 62 * u, color: T.ink, align: 'left' }); }, s.set.in ? into : ['pop', 'draw'].includes(into) ? 'slide' : into); });
  } else if (v.type === 'bar') {
    const max = Math.max(...v.items.map(i => Math.abs(i.value)), 1e-9), rh = Math.min(B.h / n, 170 * u), top = B.y + (B.h - rh * n) / 2, lw = B.w * .27, vw = B.w * .19;
    v.items.forEach((it, i) => { const p = ease(since(i) / .9); if (p <= 0) return; const y = top + rh * i, x = B.x + lw + 24 * u, full = B.w - lw - vw - 48 * u;
      titled(it, B.x, y, lw, rh, { size: 50 * u, color: T.ink, align: 'left' }); box(g, x, y + rh * .2, full, rh * .6, 12 * u, T.soft); box(g, x, y + rh * .2, Math.max(12 * u, full * Math.abs(it.value) / max * p), rh * .6, 12 * u, col(i));
      text(formatLike(it.raw, it.value * p) + (it.unit ? (it.unit === '%' ? '' : ' ') + it.unit : ''), x + full + 20 * u, y, vw, rh, { size: 54 * u, color: T.ink, align: 'left' }); });
  } else if (v.type === 'number') {
    const it = v.items[0], p = ease(since(0) / 1.1); show(0, B.x, B.y, B.w, B.h, () => { text(it.value === null ? it.raw : it.before + formatLike(it.raw, it.value * p) + it.after, B.x, B.y, B.w, B.h * (it.text ? .7 : 1), { size: 340 * u, color: T.big }); text(it.text, B.x, B.y + B.h * .7, B.w, B.h * .28, { size: 66 * u, color: T.ink }); });
  } else if (v.type === 'compare') {
    const gap = 36 * u, stack = B.h > B.w * 1.1, w = stack ? B.w : (B.w - gap) / 2, rows = Math.max(1, ...v.items.map(i => i.points.length)), pic = v.items.some(i => has(i) && !i.points.length), h = Math.min(stack ? (B.h - gap) / 2 : B.h, pic ? 1e9 : (160 + rows * 120) * u), y0 = B.y + (B.h - (stack ? h * 2 + gap : h)) / 2;
    v.items.forEach((it, i) => { const x = B.x + (stack ? 0 : i * (w + gap)), y = y0 + (stack ? i * (h + gap) : 0); show(i, x, y, w, h, () => {
      if (!it.points.length && has(it)) { const lh = Math.min(120 * u, h * .25); box(g, x, y, w, h, 28 * u, T.soft); sign(it, x + w / 2, y + (h - lh) / 2, Math.min(w, h - lh) * .74); g.fillStyle = col(i); g.beginPath(); g.roundRect(x, y + h - lh, w, lh, [0, 0, 28 * u, 28 * u]); g.fill(); return text(it.text, x + 20 * u, y + h - lh, w - 40 * u, lh, { size: 62 * u, color: onColor(col(i)) }); }
      const hh = it.points.length ? Math.min(120 * u, h * .28) : h; box(g, x, y, w, h, 28 * u, T.soft); g.fillStyle = col(i); g.beginPath(); g.roundRect(x, y, w, hh, it.points.length ? [28 * u, 28 * u, 0, 0] : 28 * u); g.fill(); titled(it, x + 20 * u, y, w - 40 * u, hh, { size: 62 * u, color: onColor(col(i)) });
      const rh = Math.min((h - hh - 24 * u) / Math.max(1, it.points.length), 120 * u);
      it.points.forEach((q, j) => { g.save(); g.globalAlpha *= ease((since(i) - .4 - j * .35) / .4); const yy = y + hh + 14 * u + rh * j; g.fillStyle = col(i); g.beginPath(); g.arc(x + 42 * u, yy + rh / 2, 11 * u, 0, 7); g.fill(); text(q, x + 72 * u, yy, w - 96 * u, rh, { size: 50 * u, color: T.ink, align: 'left', weight: 600, face: family(T.body) }); g.restore(); });
    }); });
  } else if (v.type === 'text') {
    const it = { ...v.items[0] }; if (v.style === 'question' && !has(it)) it.emoji = '❓'; if (v.style === 'quote') it.text = `“${it.text}”`;
    if (v.style === 'highlight') { const h = Math.min(B.h, 300 * u), y = B.y + (B.h - h) / 2; return show(0, B.x, y, B.w, h, () => { box(g, B.x, y, B.w, h, 24 * u, T.colors[1]); titled(it, B.x + 30 * u, y, B.w - 60 * u, h, { size: 120 * u, color: onColor(T.colors[1]) }); }, s.set.in || 'wipe'); }
    show(0, B.x, B.y, B.w, B.h, () => { if (has(it)) sign(it, B.x + B.w / 2, B.y + B.h * (it.text ? .3 : .5), B.h * (it.text ? .42 : .8)); text(it.text, B.x, B.y + (has(it) ? B.h * .56 : 0), B.w, B.h * (has(it) ? .44 : 1), { size: 150 * u, color: T.head }); });
  } else if (v.type === 'image') {
    const im = media.get(v.items[0].text); show(0, B.x, B.y, B.w, B.h, () => { g.save();
      if (im) { const k = Math.min(B.w / im.width, B.h / im.height), w = im.width * k, h = im.height * k, z = 1 + .06 * clamp(now / s.duration), x = B.x + (B.w - w) / 2, y = B.y + (B.h - h) / 2; g.beginPath(); g.roundRect(x, y, w, h, 22 * u); g.clip(); g.drawImage(im, x - w * (z - 1) / 2, y - h * (z - 1) / 2, w * z, h * z); }
      else { box(g, B.x, B.y, B.w, B.h, 22 * u, T.soft); text(`Add a picture named “${v.items[0].text}”`, B.x + 40 * u, B.y, B.w - 80 * u, B.h, { size: 50 * u, color: T.ink }); } g.restore(); }, s.set.in || 'fade');
  }
}

function drawCaption(g, s, t, C, T, u, cap) {
  const now = t - s.start - s.lead, line = s.lines.find((l, i) => now >= l.start - .15 && now < (s.lines[i + 1]?.start - .15 || l.end + .5)); if (!line) return null;
  const st = cap.style || 'word', big = st === 'keyword', light = st === 'minimal' || big, face = family(cap.font && cap.font !== 'auto' ? cap.font : T.body), k = cap.size || 1, lh = 1.12 + .24 * (cap.space || 1);
  const ink = cap.color && cap.color !== 'auto' ? cap.color : light ? T.ink : T.capInk, hot = cap.hot && cap.hot !== 'auto' ? cap.hot : light ? T.big : T.hot, bg = cap.box === false || light ? null : cap.bg && cap.bg !== 'auto' ? cap.bg : T.cap;
  const f = fit(g, line.words.map(w => w.text).join(' '), C.w - 56 * u, C.h - 20 * u, Math.min((big ? 104 : st === 'minimal' ? 50 : 58) * k, 150) * u, face, big ? 800 : 600, lh), space = g.measureText(' ').width, h = f.height + 24 * u, y0 = C.y + (C.h - h) / 2, w = f.width + 56 * u, left = st === 'lesson';
  if (bg) { if (left) { box(g, C.x, y0, C.w, h, 8 * u, bg); g.fillStyle = hot; g.fillRect(C.x, y0, 12 * u, h); } else box(g, C.x + (C.w - w) / 2, y0, w, h, 20 * u, bg); }
  g.save(); g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round'; let i = 0; const edge = onColor(ink.length === 7 ? ink : '#ffffff') === '#FFFFFF' ? '#FFFFFF' : '#10222A';
  const put = (str, x, y, c) => { if (cap.shadow) { g.shadowColor = '#000000aa'; g.shadowBlur = 8 * u; g.shadowOffsetY = 4 * u; } if (cap.outline) { g.strokeStyle = edge; g.lineWidth = f.size * .16; g.strokeText(str, x, y); } g.fillStyle = c; g.fillText(str, x, y); g.shadowColor = 'transparent'; };
  f.rows.forEach((r, row) => { let x = left ? C.x + 40 * u : C.x + (C.w - g.measureText(r).width) / 2; const y = y0 + 12 * u + f.step * (row + .54);
    for (const wd of r.split(' ')) { const word = line.words[i++], len = g.measureText(wd).width, next = line.words[i]?.start ?? (word?.end ?? 0) + .1, on = word && now >= word.start - .02 && now < next;
      if (st === 'animated' && word) { const p = clamp((now - word.start + .08) / .18); if (p > 0) { g.save(); g.globalAlpha = p; g.translate(x + len / 2, y); const z = pop(p) || .01; g.scale(z, z); put(wd, -len / 2, 0, on ? hot : ink); g.restore(); } }
      else if (st === 'karaoke' && word) { put(wd, x, y, ink); const p = clamp((now - word.start) / Math.max(.05, word.end - word.start)); if (p > 0) { g.save(); g.beginPath(); g.rect(x, y - f.step, len * p, f.step * 2); g.clip(); g.fillStyle = hot; g.fillText(wd, x, y); g.restore(); } }
      else put(wd, x, y, on && !['sentence', 'minimal', 'lesson'].includes(st) ? hot : ink);
      x += len + space; } });
  g.restore(); return { x: C.x + (C.w - w) / 2, y: y0, w, h };
}
// Who is speaking, in the colour of their clothes, on the edge of the subtitle.
function nameTag(g, name, b, area, u, T, color = T.cap) { g.save(); const f = fit(g, name, 420 * u, 44 * u, 34 * u, T.body, 700), w = f.width + 34 * u, h = 46 * u, x = b.x + (b.w - w) / 2, y = b.y - h + 8 * u; box(g, x, y, w, h, 12 * u, color); g.fillStyle = onColor(color); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(f.rows[0], x + w / 2, y + h * .54); g.restore(); }
// Moves, resizes and turns whatever is drawn inside, and reports its box to the editor.
function placed(g, id, b, o, W, H, hits, draw) {
  const dx = (o.x || 0) / 100 * W, dy = (o.y || 0) / 100 * H, k = (o.size ?? 100) / 100, a = (o.turn || 0) * Math.PI / 180, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  hits?.push({ id, x: cx + dx - b.w * k / 2, y: cy + dy - b.h * k / 2, w: b.w * k, h: b.h * k, turn: a });
  if (!dx && !dy && k === 1 && !a) return draw(); g.save(); g.translate(cx + dx, cy + dy); g.rotate(a); g.scale(k, k); g.translate(-cx, -cy); draw(); g.restore();
}

function marker(g, x, y, u) { // the marker pen of the whiteboard style
  g.save(); g.translate(x, y); g.rotate(.6); g.fillStyle = '#1D2B33'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-7 * u, -20 * u); g.lineTo(7 * u, -20 * u); g.fill(); g.fillStyle = '#E8EDF0'; g.strokeStyle = '#1D2B33'; g.lineWidth = 3 * u; g.beginPath(); g.roundRect(-11 * u, -128 * u, 22 * u, 108 * u, 6 * u); g.fill(); g.stroke(); g.fillStyle = '#1D5FA8'; g.fillRect(-11 * u, -128 * u, 22 * u, 30 * u); g.restore();
}
// Someone who was already here when the scene changed without a cut does not appear again.
const stayed = (video, s, a) => { const b = s.go === 'none' && video.timeline.scenes[video.timeline.scenes.indexOf(s) - 1]; return !!b && b.set.place === s.set.place && b.actors.some(x => x.name.toLowerCase() === a.name.toLowerCase() && Math.abs((x.set.x || 0) - (a.set.x || 0)) < 1); };
const quietTake = { words: [], env: null, duration: 0, buffer: null };
export const isSpeaking = (s, a) => s.say ? s.say.toLowerCase() === a.name.toLowerCase() : a.set.do === 'talk' && s.actors.filter(x => x.set.do === 'talk').length === 1;

// Everything about where things sit in one scene, worked out in one place so the drawing, the editor and the checker agree.
export function stage(video, s, W, H) {
  const { look, shape } = video, set = s.set, name = THEMES[set.theme] ? set.theme : look.theme, T = THEMES[name], place = PLACES[set.place] ? set.place : '', acting = s.actors.length > 0, caps = look.captions && set.captions !== 'off', cap = look.cap || {}, safe = isSafe(shape, look);
  const film = s.visual?.type === 'shots', who = (acting || film) && !set.presenter ? 'off' : look.avatar ? set.presenter || look.place || 'auto' : 'off', L = layout(shape, W, H, who, caps, cap.pos, safe), u = L.u, w = W / u, h = H / u, R = (x, y, a, b) => ({ x: x * u, y: y * u, w: a * u, h: b * u }), wide = L.kind === 'wide';
  if (film && caps && cap.pos !== 'top' && cap.pos !== 'middle' && !wide) L.cap = R(80, h * (L.kind === 'tall' ? .635 : .74), w - 160 - (L.kind === 'tall' && safe ? 60 : 0), 190);
  let arrange = null, ground = H * (wide ? .865 : .85), scale = u * (wide ? 1 : L.kind === 'tall' ? 1.22 : .86);
  if (acting) {
    const people = s.actors.map(a => a.set.x ?? 0), mean = people.reduce((a, b) => a + b, 0) / people.length;
    if (safe && caps && cap.pos !== 'top') L.cap = R(130, s.heading ? L.head.y / u + L.head.h / u + 14 : L.head.y / u, w - 260, 150); // under the heading, because buttons cover the feet and faces must stay free
    else if (caps && cap.pos !== 'top' && cap.pos !== 'middle') L.cap = wide ? R(140, h - 138, w - 280, 112) : R(70, h - (L.kind === 'tall' ? 240 : 146), w - 140, L.kind === 'tall' ? 170 : 122);
    if (s.visual) { // the drawing takes the side the people are not on; in tall videos it goes above them
      if (wide) { const bw = w * .53, left = mean >= 0, near = (90 + bw + 60) / w * 100 - 50, far = 35, xs = s.actors.map(a => a.set.x ?? 0), lo = Math.min(...xs), hi = Math.max(...xs), in_ = left ? lo < near + 5 : hi > -near - 5;
        // people who would stand behind the board move beside it, in the same order
        if (in_ || hi - lo < 8 && xs.length > 1) { const a = left ? near + 7 : -far, b = left ? far : -near - 7; arrange = s.actors.map(q => { const order = [...s.actors].sort((m, n) => (m.set.x ?? 0) - (n.set.x ?? 0)).indexOf(q); return xs.length === 1 ? (a + b) / 2 : a + (b - a) * order / (xs.length - 1); }); } L.body = R(left ? 90 : w - bw - 90, 190, bw, h - 380); L.head = R(90, 56, w - 180, 118); }
      else { const top = (safe && caps && cap.pos !== 'top' ? L.cap.y / u + L.cap.h / u : L.head.y / u + L.head.h / u) + 20, room = ground / u - top, biggest = Math.max(...s.actors.map(a => 600 * (a.set.size ?? 100) / 100)); scale = Math.min(scale, room * .56 / biggest * u); const tall = biggest * scale / u; L.body = R(80, top, w - 160, Math.max(200, ground / u - tall - top - 10)); if (safe && !s.heading) L.head = { ...L.head, y: L.body.y }; }
    }
  }
  if (T.bars && wide) { const d = 34 * u; L.head.y += d; L.body.y += d; L.body.h -= d; }
  return { L, T, name, place, acting, caps, cap, ground: place ? Math.min(ground, groundY(place, H)) : ground, scale, u, set: (a, i) => arrange ? { ...a.set, x: arrange[i], ...(a.set.from === undefined ? {} : { from: Math.sign(arrange[i]) * 66 }) } : a.set };
}

function drawScene(g, video, s, now, hits, frozen) {
  const { timeline, look, media } = video, W = g.canvas.width, H = g.canvas.height, set = s.set, P = stage(video, s, W, H), { L, T, name, place, acting, u } = P;
  const at = timeline.scenes.indexOf(s), first = at === 0, next = timeline.scenes[at + 1], gone = frozen || !next || next.go !== 'none' || next.actors.some(a => stayed(video, next, a)) ? 0 : clamp((now - s.duration + .28) / .28), wide = L.kind === 'wide';
  const drawn = s.visual ? (s.heading ? L.body : { ...L.body, y: L.head.y, h: L.body.h + L.body.y - L.head.y }) : L.body, who = s.actors.map((a, i) => actorAt(P.set(a, i), now, W / P.scale));
  const film = s.visual?.type === 'shots', spot = s.visual && !film ? itemSpot(s.visual, s.reveals.reduce((a, r, i) => now >= r - .1 ? i : a, 0), drawn) : null;
  const cam = cameraAt(set.cam || T.cam, now, s, { W, H, spot, people: who.map(a => a.x * P.scale), moves: s.reveals, place: !!place });
  if (film && video.end && isEnding(s)) drawEnding(g, now, W, H, { ...video.end, ...saying(s) }); else if (film && video.toon) toonAt(g, s, now, video.toon, W, H, mouthAt(s.take, now - s.lead)[0]); else if (film) drawShots(g, s, now, media, W, H, u, () => background(g, name, W, H, u), video.credit); else if (place) drawPlace(g, place, set.when || 'day', W, H, u, cam, now); else background(g, name, W, H, u);
  const world = fn => { g.save(); g.translate(W / 2 - cam.x * W * .138 * (place ? 1 : .22), H * .836 - cam.y * H * .054); g.scale(cam.zoom, cam.zoom); g.translate(-W / 2, -H * .836); fn(); g.restore(); };
  const solo = !s.visual && !place && !acting, plate = !!place || film;

  leave(g, set.out || 'slide', gone, W, H, u, () => {
    if (acting) world(() => s.actors.map((a, i) => [a, who[i], i]).sort((p, q) => p[1].y - q[1].y || p[1].k - q[1].k).forEach(([a, st, i]) => {
      const c = castMember(video.cast, a.name), k = st.k * P.scale, hgt = 560 * k * (BUILD_H[c.build] || 1), x = W / 2 + st.x * P.scale, y = P.ground + st.y / 100 * H, w = 200 * k;
      hits?.push({ id: 'actor' + i, x: x - w / 2, y: y - hgt, w, h: hgt, turn: 0 }); if (!st.shown) return;
      const speaks = isSpeaking(s, a), mood = a.set.face || (speaks ? undefined : { sad: 'sad', cheer: 'happy', react: 'surprised', think: 'thinking', dance: 'happy', clap: 'happy', wave: 'happy' }[st.doing] || 'neutral');
      g.save(); g.globalAlpha *= a.set.from === undefined && !stayed(video, s, a) ? st.shown : 1; g.translate(x, y); g.scale(k, k); drawActor(g, c, st, speaks ? s.take : quietTake, now - s.lead, mood); g.restore();
    }));
    if (s.heading) {
      const B = solo ? { x: L.head.x, y: L.head.y, w: L.head.w, h: L.body.y + L.body.h - L.head.y } : L.head, e = first ? 1 : ease(now / .4);
      placed(g, 'heading', B, { x: set.hx, y: set.hy, size: set.hsize }, W, H, hits, () => {
        g.save(); g.globalAlpha *= e; g.translate(0, (1 - e) * 30 * u);
        const { text } = painter(g, T, u, now), o = { size: (solo ? 170 : 84) * u, color: plate ? T.capInk : solo ? T.ink : T.head, align: wide && !acting ? 'left' : 'center', lh: 1.18 }; let f;
        if (plate) { f = fit(g, s.heading, B.w - 60 * u, B.h - 16 * u, 74 * u, family(T.display), T.weight, 1.18); const pw = f.width + 64 * u, ph = f.height + 20 * u, px = o.align === 'left' ? B.x : B.x + (B.w - pw) / 2; g.globalAlpha *= .92; box(g, px, B.y + (B.h - ph) / 2, pw, ph, 18 * u, T.cap); g.globalAlpha /= .92; f = text(s.heading, px + 32 * u, B.y, f.width + 2, B.h, { ...o, size: f.size, align: 'left' }); }
        else f = text(s.heading, B.x, B.y, B.w, B.h, o);
        const p = ease((now - .5) / .7);
        if (set.mark && set.mark !== 'none' && p > 0) { g.strokeStyle = T.colors[0]; g.lineCap = 'round'; g.lineWidth = 9 * u; g.beginPath(); // sketched by hand
          if (set.mark === 'underline') { const y = f.top + f.height; for (let q = 0; q <= p; q += .02) g.lineTo(f.left + f.width * q, y + Math.sin(q * 9) * 5 * u); }
          else for (let q = 0; q <= p; q += .01) { const a = -2 + q * 6.9; g.lineTo(f.left + f.width / 2 + Math.cos(a) * (f.width / 2 + (34 + q * 10) * u), f.top + f.height / 2 + Math.sin(a) * (f.height / 2 + (10 + q * 12) * u)); } g.stroke(); }
        g.restore();
      });
    }
    if (s.visual && !film) placed(g, 'drawing', drawn, set, W, H, hits, () => {
      const pad = plate && set.board !== 'off' && s.visual.type !== 'image' && s.visual.style !== 'highlight' ? 26 * u : 0, B = pad ? { x: drawn.x + pad, y: drawn.y + pad, w: drawn.w - pad * 2, h: drawn.h - pad * 2 } : drawn; g.save();
      if (!place && cam.zoom !== 1) { const z = 1 + (cam.zoom - 1) * .5, fx = spot ? spot.x : drawn.x + drawn.w / 2, fy = spot ? spot.y : drawn.y + drawn.h / 2; g.translate(fx, fy); g.scale(z, z); g.translate(-fx, -fy); }
      if (pad) { const e = ease((now - (set.take ? Math.max(0, Math.min(...s.reveals, 99) - .4) : 0)) / .35); g.save(); /* in a conversation the board waits for its drawing */ g.globalAlpha *= e * .93; g.shadowColor = '#00000040'; g.shadowBlur = 24 * u; g.shadowOffsetY = 8 * u; box(g, drawn.x, drawn.y, drawn.w, drawn.h, 26 * u, T.bg); g.restore(); }
      keepMoving(g, set.loop, now, B, u, () => drawVisual(g, s, now, B, T, u, media, L.kind)); g.restore();
    });
  });
  const presenter = () => {
    if (!L.av && !L.pip) return;
    const seen = Math.max(-9, ...s.reveals.filter(r => now >= r)), d = now - seen, a = L.av, point = a && s.visual && L.who !== 'center' ? ease(d / .3) * (1 - ease((d - 1) / .4)) : 0, o = { x: set.px, y: set.py, size: set.psize };
    const go = () => drawAvatar(g, { ...look, face: look.faceShape }, s.take, now - s.lead, { point, side: a?.side ?? -1, mood: set.face, host: look.host });
    if (a) { const w = 480 * a.k, h = 545 * a.k; placed(g, 'presenter', { x: a.x - w / 2, y: a.y - h, w, h }, o, W, H, hits, () => { g.save(); g.translate(a.x, a.y); g.scale(a.k, a.k); go(); g.restore(); }); }
    else { const { x, y, r } = L.pip; placed(g, 'presenter', { x: x - r, y: y - r, w: r * 2, h: r * 2 }, o, W, H, hits, () => { g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = T.soft; g.fill(); g.save(); g.clip(); g.translate(x, y + r * 1.42); g.scale(r / 215, r / 215); go(); g.restore(); g.beginPath(); g.arc(x, y, r, 0, 7); g.strokeStyle = T.line; g.lineWidth = 9 * u; g.stroke(); g.restore(); }); }
  };
  presenter();
  // extra elements, in order: later ones lie on top
  leave(g, set.out || 'slide', gone, W, H, u, () => s.adds.forEach((it, i) => {
    const o = travel(it.set, now), z = Math.min(W, H * 1.8) * .16, { text, sign, has } = painter(g, T, u, now), im = it.raw.startsWith('image ') ? media.get(it.raw.slice(6).trim()) : null, only = !has(it) && !im; let w = z, h = z * (it.text && has(it) ? 1.28 : 1);
    if (im) { w = z * 1.6; h = w * im.height / im.width; if (h > z * 2) { w *= z * 2 / h; h = z * 2; } }
    if (only) { g.font = `${T.weight} ${72 * u}px ${family(T.display)}`; w = Math.min(W * .8, g.measureText(it.text).width + 20 * u); h = 100 * u; }
    const B = { x: W * .5 - w / 2, y: H * .4 - h / 2, w, h };
    placed(g, 'add' + i, B, o, W, H, hits, () => enter(g, o.in || T.motion, now - (o.at ?? .3), B, u, () => keepMoving(g, o.loop, now, B, u, () => {
      if (im) return g.drawImage(im, B.x, B.y, w, h); if (only) { if (plate) box(g, B.x - 14 * u, B.y, w + 28 * u, h, 18 * u, T.cap); return text(it.text, B.x, B.y, w, h, { size: 72 * u, color: plate ? T.capInk : T.ink }); }
      sign(it, W * .5, B.y + z / 2, z * .86); if (it.text) { if (plate) box(g, B.x - z * .2, B.y + z, z * 1.4, z * .28, 10 * u, T.cap); text(it.text, B.x - z * .3, B.y + z, z * 1.6, z * .28, { size: 46 * u, color: plate ? T.capInk : T.ink }); }
    })));
  }));
  if (T.bars && wide) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H * T.bars); g.fillRect(0, H * (1 - T.bars), W, H * T.bars); }
  const title = film && video.toon && timeline.scenes.length > 2 && titleParts(s, first, !next || isEnding(next)); if (title) drawTitle(g, s, title, now, W, H, family('Hind Siliguri')); const own = film && video.toon && !title && openingTitle(timeline.scenes, at, video.title); if (own && now < own.s.duration) { if (!own.alone) { g.save(); g.globalAlpha = (video.strap ? .72 : .42) * clamp((own.s.duration - now) / .5); g.fillStyle = '#03040C'; g.fillRect(0, 0, W, H); g.restore(); } drawTitle(g, own.s, own.parts, now, W, H, family('Hind Siliguri')); }
  if (P.caps && !title && !own?.alone && !(isEnding(s) && H > W)) { const c = P.cap, by = look.names && s.say ? s.say : '', light = ['minimal', 'keyword'].includes(c.style || 'word'), box = drawCaption(g, s, now + s.start, L.cap, plate && light ? { ...T, ink: '#FFFFFF', big: '#FFE066' } : T, u, plate && light ? { ...c, outline: true } : c); if (box && by) nameTag(g, by, box, P.L.cap, u, T, video.cast?.find(q => q.name.toLowerCase() === by.toLowerCase())?.look.shirt); if (box) hits?.push({ id: 'caption', ...box, turn: 0 }); }
}
const BUILD_H = { tall: 1.07, short: .9, teen: .88, child: .72 }, spare = new Map(); // one spare canvas per size, for the two scenes of a transition
export const CHANGE = .6;
/** On a short: whose story this is, small at the top, where no app puts its buttons. */
function strap(g, text, W, H, u) {
  const size = 34 * u; g.save(); g.globalAlpha = 1; g.font = `800 ${size}px ${family('Anek Bangla')}`; const w = Math.min(W * .72, g.measureText(text).width), y = H * .085; g.textAlign = 'center'; g.fillStyle = 'rgba(8,5,12,.62)'; box(g, W / 2 - w / 2 - 26 * u, y - 30 * u, w + 52 * u, 60 * u, 30 * u, 'rgba(8,5,12,.62)'); g.fillStyle = '#FFD84A'; g.fillText(text, W / 2, y + size * .34, W * .72); g.restore();
}
export function renderFrame(g, video, t, hits) {
  const { timeline, look } = video, W = g.canvas.width, H = g.canvas.height, u = Math.min(W, H) / 1080;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  if (!timeline.scenes.length) return background(g, look.theme, W, H, u);
  t = clamp(t, 0, timeline.duration - 1e-4);
  const i = timeline.scenes.findIndex(s => t < s.end), s = timeline.scenes[i], now = t - s.start, before = timeline.scenes[i - 1], top = () => { if (video.strap && !isEnding(s)) strap(g, video.strap, W, H, u); };
  if (!before || s.go === 'none' || now >= CHANGE) { drawScene(g, video, s, now, hits); return top(); }
  // both scenes are really drawn, and the new one arrives over the old one
  const key = W + 'x' + H; let c = spare.get(key); if (!c) { if (spare.size > 3) spare.clear(); c = new OffscreenCanvas(W, H).getContext('2d', { alpha: false }); spare.set(key, c); }
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; drawScene(c, video, s, now, hits); drawScene(g, video, before, before.duration - .001, null, true);
  blend(g, s.go, now / CHANGE, c.canvas, W, H, u); top();
}
