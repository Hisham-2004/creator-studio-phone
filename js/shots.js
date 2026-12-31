// Full pictures that follow the words: each fills the frame, drifts slowly, and melts into the next. Only time decides what is seen.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), soft = x => { x = clamp(x); return x * x * (3 - 2 * x); }, rnd = n => { const x = Math.sin(n * 91.7 + 4.1) * 43758.5453; return x - Math.floor(x); };
const MELT = .45, WAY = { in: [0, 0, 1], out: [0, 0, -1], left: [-1, 0, .25], right: [1, 0, .25], up: [0, -1, .25], down: [0, 1, .25] };
export function frameShots(g, im, W, H, p = .5, move = 'in') {
  const [dx, dy, dz] = WAY[move] || WAY.in, z = 1.07 + .09 * (dz < 0 ? 1 - p : p * dz), k = Math.max(W / im.width, H / im.height) * z, w = im.width * k, h = im.height * k, q = (p - .5) * 2;
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(im, (W - w) / 2 - dx * q * (w - W) / 2 * .9, (H - h) / 2 - dy * q * (h - H) / 2 * .9, w, h);
}
let puff = null; const cloud = () => { if (puff) return puff; puff = new OffscreenCanvas(256, 256); const g = puff.getContext('2d'), q = g.createRadialGradient(128, 128, 0, 128, 128, 128); q.addColorStop(0, 'rgba(236,240,243,.55)'); q.addColorStop(.5, 'rgba(236,240,243,.2)'); q.addColorStop(1, 'rgba(236,240,243,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); return puff; };
// Real movement in the air in front of the picture.
function air(g, kind, t, W, H, u) {
  if (kind === 'fog') { const c = cloud(); g.save(); g.globalAlpha *= .5; for (let i = 0; i < 9; i++) { const s = (700 + rnd(i) * 700) * u, span = W + s, x = ((rnd(i + 20) * span + t * (26 + rnd(i + 5) * 34) * u) % span) - s; g.drawImage(c, x, H * (.25 + rnd(i + 40) * .6) - s * .3, s, s * .6); } g.restore(); }
  if (kind === 'rain') { g.save(); g.strokeStyle = 'rgba(222,232,240,.42)'; g.lineWidth = 2.2 * u; g.beginPath(); for (let i = 0; i < 110; i++) { const y = (rnd(i + 7) * H * 1.2 + t * H * (1.5 + rnd(i) * .6)) % (H * 1.2) - H * .1, x = rnd(i) * W * 1.15 - y * .1, l = (34 + rnd(i + 3) * 40) * u; g.moveTo(x, y); g.lineTo(x - l * .1, y + l); } g.stroke(); g.restore(); }
  if (kind === 'snow' || kind === 'dust') { const snow = kind === 'snow'; g.save(); g.fillStyle = snow ? 'rgba(255,255,255,.8)' : 'rgba(255,240,205,.42)'; for (let i = 0; i < (snow ? 90 : 46); i++) { const v = snow ? .06 + rnd(i) * .07 : -.012 - rnd(i) * .015, y = (((rnd(i + 9) + t * v) % 1) + 1) % 1 * H, x = (rnd(i + 2) * W + Math.sin(t * (.4 + rnd(i)) + i) * 34 * u + W) % W; g.beginPath(); g.arc(x, y, (snow ? 2.5 + rnd(i + 4) * 4.5 : 1.4 + rnd(i + 4) * 2.4) * u, 0, 7); g.fill(); } g.restore(); }
}
export function drawShots(g, s, now, media, W, H, u, back, credit) {
  const items = s.visual.items, at = s.reveals; let i = 0; while (i + 1 < items.length && now >= at[i + 1]) i++;
  const one = k => { const it = items[k], im = media.get(it.text), a = k ? at[k] : 0, b = k + 1 < items.length ? at[k + 1] + MELT : s.duration; if (!im) { if (back) back(); else { g.fillStyle = '#18242B'; g.fillRect(0, 0, W, H); } return; } frameShots(g, im, W, H, clamp((now - a) / Math.max(.5, b - a)), it.move); };
  const fresh = i ? soft((now - at[i]) / MELT) : 1; if (fresh < 1) one(i - 1); g.save(); g.globalAlpha *= fresh; one(i); g.restore();
  const w = (items[i].air && items[i].air !== 'none' ? fresh : 0), before = i && fresh < 1 ? items[i - 1].air : ''; if (before && before === items[i].air) air(g, before, s.start + now, W, H, u); else { if (before) { g.save(); g.globalAlpha *= 1 - fresh; air(g, before, s.start + now, W, H, u); g.restore(); } if (w) { g.save(); g.globalAlpha *= w; air(g, items[i].air, s.start + now, W, H, u); g.restore(); } }
  // darker edges, and calm ground under the subtitles
  const v = g.createLinearGradient(0, H * .55, 0, H); v.addColorStop(0, 'rgba(6,12,16,0)'); v.addColorStop(1, 'rgba(6,12,16,.5)'); g.fillStyle = v; g.fillRect(0, H * .55, W, H * .45 + 1);
  if (credit) { g.save(); g.globalAlpha *= .8; g.fillStyle = '#fff'; g.font = `600 ${24 * u}px "Hind Siliguri",sans-serif`; g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.fillText(credit, W - 28 * u, H - 28 * u); g.restore(); } // who drew the free pictures
}
