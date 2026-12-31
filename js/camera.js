// The camera: where it looks, from -1 to 1, and how close it is. Depends only on time.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), soft = x => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); };
export const CAMERAS = { none: 'Still', in: 'Move closer', out: 'Move away', left: 'Pan left', right: 'Pan right', up: 'Look up', drift: 'Gentle drift', focus: 'Look at each thing', follow: 'Follow the character' };
export function cameraAt(kind, t, s, { W, H, spot, people, moves, place }) {
  const D = Math.max(1, s.duration), p = soft(t / D), Z = place ? .11 : .09;
  switch (kind) {
    case 'in': return { x: 0, y: 0, zoom: 1 + Z * p };
    case 'out': return { x: 0, y: 0, zoom: 1 + Z * (1 - p) };
    case 'left': return { x: .8 - 1.6 * p, y: 0, zoom: 1.03 };
    case 'right': return { x: -.8 + 1.6 * p, y: 0, zoom: 1.03 };
    case 'up': return { x: 0, y: .9 - 1.8 * p, zoom: 1.04 };
    case 'drift': return { x: Math.sin(t * .35) * .4, y: Math.sin(t * .23 + 1) * .3, zoom: 1.03 + Math.sin(t * .27) * .015 };
    case 'follow': { const x = people.length ? people.reduce((a, b) => a + b, 0) / people.length : 0; return { x: clamp(x / (W * .15), -1, 1), y: 0, zoom: 1.05 }; }
    case 'focus': { // leans in a little each time something new is shown, then settles
      let z = 0; for (const m of moves) z = Math.max(z, soft((t - m + .15) / .55) * (1 - soft((t - m - 1.1) / .9))); const at = spot ? [(spot.x / W - .5) * .9, (spot.y / H - .5) * .5] : [0, 0]; return { x: at[0] * z, y: at[1] * z, zoom: 1 + Z * .9 * z }; }
  }
  return { x: 0, y: 0, zoom: 1 };
}
// About where item i of a drawing is, so the camera can look at it.
export function itemSpot(v, i, B) {
  const n = v.items.length, across = q => ({ x: B.x + B.w * q, y: B.y + B.h * .45 }), down = q => ({ x: B.x + B.w * .4, y: B.y + B.h * q });
  if (['flow', 'show', 'compare'].includes(v.type)) return B.w > B.h * 1.1 ? across((i + .5) / n) : down((i + .5) / n);
  if (['list', 'bar'].includes(v.type)) return down((i + .5) / n);
  if (v.type === 'cycle') { const a = -Math.PI / 2 + i / n * Math.PI * 2; return { x: B.x + B.w * (.5 + Math.cos(a) * .33), y: B.y + B.h * (.45 + Math.sin(a) * .32) }; }
  return { x: B.x + B.w / 2, y: B.y + B.h / 2 };
}
