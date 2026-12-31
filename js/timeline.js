// The timeline: scenes, voice, drawings, captions and music on one ruler.
import { FPS } from './audio.js';
import { mmss } from './ui.js';
const ROWS = [['Scenes', 34], ['Voice', 34], ['Drawings', 22], ['Captions', 26], ['Music', 18]], TOP = 20, LABEL = 76;
export const HEIGHT = TOP + ROWS.reduce((a, [, h]) => a + h + 4, 0);
export function makeTimeline(canvas, { seek, select }) {
  const g = canvas.getContext('2d'); let data = null, zoom = 1, back = null;
  const scale = () => Math.max(.01, (canvas.clientWidth - LABEL - 14) / Math.max(1, data?.timeline.duration || 1));
  const short = (s, w) => { if (g.measureText(s).width <= w) return s; const c = [...new Intl.Segmenter('bn').segment(s)].map(x => x.segment); while (c.length && g.measureText(c.join('') + '…').width > w) c.pop(); return c.length ? c.join('') + '…' : ''; };
  function paint() {
    const dpr = devicePixelRatio || 1, w = canvas.clientWidth; if (!w || !data) return;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(HEIGHT * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = getComputedStyle(document.documentElement), c = n => css.getPropertyValue(n).trim(), k = scale(), X = t => LABEL + t * k;
    g.clearRect(0, 0, w, HEIGHT); g.font = '13px "Hind Siliguri",sans-serif'; g.textBaseline = 'middle';
    const step = [1, 2, 5, 10, 15, 30, 60, 120, 300].find(s => s * k > 52) || 600;
    g.fillStyle = c('--soft'); for (let t = 0; t <= data.timeline.duration; t += step) { g.fillText(mmss(t), X(t) + 3, 10); g.fillRect(X(t), 4, 1, HEIGHT); }
    let y = TOP; const box = (a, b, h, col) => { g.fillStyle = col; g.beginPath(); g.roundRect(X(a) + 1, y, Math.max(2, (b - a) * k - 2), h, 4); g.fill(); };
    ROWS.forEach(([name, h], r) => {
      g.fillStyle = c('--panel'); g.fillRect(0, y - 1, LABEL - 4, h + 2); g.fillStyle = c('--ink'); g.fillText(name, 8, y + h / 2);
      data.timeline.scenes.forEach((s, i) => {
        const a = s.start + s.lead;
        if (r === 0) { box(s.start, s.end, h, i === data.selected ? c('--pink') : c('--teal')); g.fillStyle = '#fff'; g.fillText(short(`${i + 1}. ${s.heading || s.speech || 'Scene'}`, (s.end - s.start) * k - 14), X(s.start) + 8, y + h / 2 + 1); }
        else if (r === 1 && s.speech) {
          box(a, a + s.take.duration, h, c('--wash')); const n = Math.floor(s.take.duration * k / 3);
          g.fillStyle = s.take.env ? c('--wave') : c('--line');
          for (let q = 0; q < n; q++) { const e = s.take.env ? s.take.env[Math.floor(q * 3 / k * FPS)] || 0 : .15; g.fillRect(X(a) + q * 3, y + h / 2 - e * h * .44 - .5, 2, e * h * .88 + 1); }
        } else if (r === 2) s.reveals.forEach(t => { g.fillStyle = c('--gold'); g.beginPath(); g.arc(X(s.start + t) + 5, y + h / 2, 5, 0, 7); g.fill(); });
        else if (r === 3) s.lines.forEach(l => { box(a + l.start, a + l.end, h, c('--wash')); g.fillStyle = c('--ink'); g.fillText(short(l.words.map(w => w.text).join(' '), (l.end - l.start) * k - 10), X(a + l.start) + 6, y + h / 2 + 1); });
      });
      if (r === 4 && data.music) { box(0, data.timeline.duration, h, c('--wash')); g.fillStyle = c('--ink'); g.fillText(short(data.music, w - LABEL - 30), X(0) + 8, y + h / 2 + 1); }
      y += h + 4;
    });
    back = document.createElement('canvas'); back.width = canvas.width; back.height = canvas.height; back.getContext('2d').drawImage(canvas, 0, 0);
  }
  function head(t) {
    if (!back || !data) return;
    const dpr = devicePixelRatio || 1; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); g.drawImage(back, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const x = LABEL + t * scale(); g.fillStyle = '#E8286B'; g.fillRect(x - 1, 0, 2, HEIGHT); g.beginPath(); g.moveTo(x - 7, 0); g.lineTo(x + 7, 0); g.lineTo(x, 10); g.fill();
    const box = canvas.parentElement; if (box.scrollWidth > box.clientWidth && data.follow?.()) { const px = x - box.scrollLeft; if (px > box.clientWidth - 40 || px < LABEL) box.scrollLeft = x - LABEL - 20; }
  }
  const time = e => Math.max(0, Math.min(data.timeline.duration, (e.offsetX - LABEL) / scale()));
  canvas.onpointerdown = e => { if (!data) return; canvas.setPointerCapture(e.pointerId); const t = time(e), y = e.offsetY; if (y > TOP && y < TOP + 34) { const i = data.timeline.scenes.findIndex(s => t < s.end); if (i >= 0) select(i); } seek(t); };
  canvas.onpointermove = e => { if (data && canvas.hasPointerCapture(e.pointerId)) seek(time(e)); };
  const resize = () => { canvas.style.height = HEIGHT + 'px'; canvas.style.width = `${zoom * 100}%`; paint(); };
  new ResizeObserver(() => { paint(); if (data) head(data.time()); }).observe(canvas);
  return { set(d) { data = d; resize(); }, head, zoom(z) { zoom = z; resize(); if (data) head(data.time()); } };
}
