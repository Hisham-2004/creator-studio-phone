// The presenter: an original character drawn from shapes, lip-synced to the voice.
// Origin is bottom-centre of the bust; the art is about 520 wide and 640 tall.
import { FPS } from './audio.js';
export const SKINS = ['#F3CDA9', '#D9A273', '#B87A4E', '#8A5633', '#5F3A23'];
export const HAIRS = { short: 'Short', side: 'Side part', curly: 'Curly', long: 'Long', bun: 'Bun', bald: 'Bald', hijab: 'Hijab', tupi: 'Tupi' };
export const FACES = { oval: 'Oval', round: 'Round', long: 'Long', square: 'Square' };
export const EYES = { round: 'Round', soft: 'Soft', lashes: 'Lashes' };
export const FACIAL = { none: 'None', stubble: 'Stubble', moustache: 'Moustache', goatee: 'Goatee', beard: 'Beard' };
export const CLOTHES = { panjabi: 'Panjabi', tshirt: 'T-shirt', shirt: 'Shirt', formal: 'Shirt and tie', suit: 'Suit', saree: 'Saree', coat: 'Lab coat' };
export const EXTRAS = { none: 'None', earrings: 'Earrings', headset: 'Headset', flower: 'Flower' };
export const PLACES = { auto: 'Automatic', left: 'Left', right: 'Right', center: 'Centre', corner: 'Round window' };
// How lively the presenter is: gestures, head movement, eyebrows, and the usual expression.
export const HOSTS = { teacher: ['Teacher', 1, 1, 1, 'neutral'], news: ['News presenter', .25, .45, .5, 'neutral'], story: ['Storyteller', 1.2, 1.5, 1.4, 'happy'], cartoon: ['Cartoon host', 1.6, 2, 2, 'happy'], pro: ['Professional', .6, .7, .7, 'neutral'] };
const MOODS = { neutral: { smile: .5 }, happy: { smile: 1.25, brow: -5, squint: .12 }, surprised: { smile: 0, brow: -17, wide: 1.16, oh: 1 }, thinking: { smile: .05, brow: -3, tilt: .06, up: 1, skew: 9 }, listening: { smile: .65, brow: -4, tilt: -.05 }, sad: { smile: -.75, brow: 2, squint: .16, tilt: .05, slant: 11 }, angry: { smile: -.45, brow: 7, squint: .2, slant: -14 }, confused: { smile: -.15, brow: -4, tilt: -.09, skew: 14 }, laughing: { smile: 1.6, brow: -9, squint: .55, laugh: 1 } };
export const MOOD_NAMES = Object.keys(MOODS);

// Mouth shapes per letter: [open, width, round]
const SHUT = [0, .9, 0], AA = [1, 1, 0], EE = [.4, 1.25, 0], OO = [.6, .55, 1], MID = [.35, .95, .1], FV = [.12, 1, 0], AW = [.6, .75, .6];
const MAP = {};
const put = (s, v) => { for (const c of s) MAP[c] = v; };
put('পফবভমmbp', SHUT); put('fv', FV); put('আঅা', AA); put('a', AA); put('ইঈিীএঐেৈয়eiy', EE); put('উঊুূওঔোৌouwq', OO); put('ো', OO);
const cache = new Map();
function shapes(word) {
  if (cache.has(word)) return cache.get(word);
  const out = [], c = [...word.normalize('NFC').toLowerCase()].filter(x => /[\p{L}\p{M}\p{N}]/u.test(x));
  c.forEach((ch, i) => {
    if (ch === '্' || ch === 'ং' || ch === '়') return;
    const cons = ch >= 'ক' && ch <= 'হ';
    if (MAP[ch]) out.push(MAP[ch]); else out.push(MID);
    if (cons && c[i + 1] && c[i + 1] >= 'ক' && c[i + 1] <= 'হ') out.push(AW); // unwritten vowel
  });
  if (!out.length) out.push(MID);
  cache.set(word, out);
  return out;
}
function mouthRaw(take, t) {
  const w = take.words.find(w => t >= w.start && t < w.end);
  let e = take.env ? take.env[Math.floor(t * FPS)] || 0 : w ? .65 + .35 * Math.sin(t * 23) : 0;
  if (e < .08) return [0, .95, 0, 0];
  if (!w) return [e * .4, .95, .1, e];
  const s = shapes(w.text), q = (t - w.start) / (w.end - w.start) * s.length, a = s[Math.min(s.length - 1, Math.floor(q))];
  const near = s[Math.min(s.length - 1, Math.floor(q) + 1)], k = Math.max(0, (q % 1) - .55) / .45 * .6, m = a.map((v, i) => v + (near[i] - v) * k); // lips start for the next sound a little early
  const z = take.hiss ? take.hiss[Math.floor(t * FPS)] || 0 : 0; return [m[0] * (.35 + .65 * Math.min(1, e * 1.2)) * (1 - z * .7), m[1] + z * .18, m[2] * (1 - z * .8), e];
}
export function mouthAt(take, t) {
  const out = [0, 0, 0, 0];
  for (const [dt, k] of [[-.05, .2], [-.015, .3], [.02, .3], [.055, .2]]) mouthRaw(take, t + dt).forEach((v, i) => out[i] += v * k);
  return out;
}
const shade = (hex, k) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');
const rand = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

// The expression at a moment: what the scene asks for, or what the sentence calls for.
export function moodAt(take, t, chosen, usual = 'neutral') {
  if (chosen && MOODS[chosen]) return chosen;
  const w = take.words; if (!w.length || t < w[0].start - .3) return 'listening'; if (t > w.at(-1).end + .25) return 'happy';
  let i = w.findIndex(x => t < x.end); if (i < 0) i = w.length - 1; while (i < w.length - 1 && !/[।.!?]["”']?$/.test(w[i].text)) i++;
  return /\?["”']?$/.test(w[i].text) ? 'thinking' : /!["”']?$/.test(w[i].text) ? 'surprised' : usual;
}
export function drawAvatar(g, look, take, t, { point = 0, side = -1, mood, host, part = 'all', turn = 0 } = {}) {
  // part: 'back' and 'head' let a full-body character wear the same head; turn (-1 to 1) looks to the side
  const [open, wide, round, energy] = mouthAt(take, t), [, gest, sway, brows, usual] = HOSTS[host] || HOSTS.teacher;
  // blend expressions over a fifth of a second, so a face never jumps
  const now = moodAt(take, t, mood, usual), M = MOODS[now], M0 = MOODS[moodAt(take, t - .22, mood, usual)], f = {}; let mix = 1;
  if (M !== M0) for (let k = 1; k <= 10; k++) if (moodAt(take, t - k * .022, mood, usual) !== now) { mix = k / 10; break; }
  for (const k of ['smile', 'brow', 'squint', 'wide', 'oh', 'tilt', 'up', 'skew', 'slant', 'laugh']) { const d = k === 'wide' ? 1 : 0; f[k] = (M0[k] ?? d) + ((M[k] ?? d) - (M0[k] ?? d)) * mix; }
  const skin = look.skin, dark = shade(skin, .82), hair = look.hairColor, ink = '#1B1412', shirt = look.shirt; let main;
  const breathe = Math.sin(t * 1.7) * 3, nod = (Math.sin(t * 2.1) * 2.5 - energy * 5) * sway, tilt = (Math.sin(t * .9) * .018 + energy * .012 * Math.sin(t * 3.1)) * sway + f.tilt;
  const E = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); }, P = (c, d) => { g.fillStyle = c; g.beginPath(); d(); g.fill(); }, S = (c, w, d) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); d(); g.stroke(); };
  const [fx, fy] = { round: [1.07, .95], long: [.93, 1.06] }[look.face] || [1, 1], up = look.hair;
  g.save(); g.lineJoin = g.lineCap = 'round'; const alone = part !== 'all', headAt = () => { g.translate(0, (alone ? 0 : -345 + breathe) + nod + f.laugh * Math.sin(t * 22) * 3); g.rotate(tilt); g.scale(fx, fy); };

  // behind the head
  if (part !== 'head') {
  g.save(); headAt();
  if (up === 'long') P(shade(hair, .85), () => { g.moveTo(-118, -40); g.bezierCurveTo(-150, 80, -150, 170, -120, 215); g.lineTo(120, 215); g.bezierCurveTo(150, 170, 150, 80, 118, -40); });
  if (up === 'bun') E(0, -178, 52, 46, shade(hair, .9));
  if (up === 'hijab') P(shade(hair, .8), () => { g.moveTo(-125, -10); g.bezierCurveTo(-165, 110, -165, 190, -120, 230); g.lineTo(120, 230); g.bezierCurveTo(165, 190, 165, 110, 125, -10); });
  g.restore();

  if (part === 'back') { g.restore(); return; }
  // body and clothes
  g.save(); g.translate(0, breathe * .6); const C = look.clothes || 'panjabi', body = c => P(c, () => { g.moveTo(-235, 20); g.bezierCurveTo(-235, -110, -200, -150, -85, -175); g.lineTo(85, -175); g.bezierCurveTo(200, -150, 235, -110, 235, 20); }), fold = shade(shirt, .72);
  main = C === 'coat' ? '#F6F9FA' : shirt; body(main); S(shade(main, .8), 5, () => { g.moveTo(-235, 20); g.bezierCurveTo(-235, -110, -200, -150, -85, -175); g.moveTo(85, -175); g.bezierCurveTo(200, -150, 235, -110, 235, 20); });
  if (C === 'suit' || C === 'coat') P(C === 'suit' ? '#FFFFFF' : shirt, () => { g.moveTo(-70, -178); g.lineTo(70, -178); g.lineTo(0, 10); });
  P(dark, () => { g.moveTo(-46, -260); g.lineTo(46, -260); g.lineTo(52, -170); g.quadraticCurveTo(0, C === 'tshirt' ? -132 : -118, -52, -170); });
  const tie = c => P(c, () => { g.moveTo(-15, -136); g.lineTo(15, -136); g.lineTo(9, -112); g.lineTo(21, -20); g.lineTo(0, 6); g.lineTo(-21, -20); g.lineTo(-9, -112); }), collar = c => { for (const q of [-1, 1]) P(c, () => { g.moveTo(q * 56, -186); g.lineTo(q * 2, -136); g.lineTo(q * 42, -108); g.lineTo(q * 80, -168); }); };
  if (C === 'panjabi') { S(fold, 9, () => { g.moveTo(-62, -178); g.quadraticCurveTo(0, -100, 62, -178); g.moveTo(0, -132); g.lineTo(0, -20); }); for (const y of [-105, -65, -25]) E(12, y, 5, 5, '#fff'); }
  if (C === 'tshirt') S(fold, 12, () => { g.moveTo(-62, -176); g.quadraticCurveTo(0, -112, 62, -176); });
  if (C === 'shirt') { collar(shade(shirt, .86)); S(fold, 5, () => { g.moveTo(0, -130); g.lineTo(0, 20); }); for (const y of [-90, -45, 0]) E(0, y, 5, 5, '#fff'); }
  if (C === 'formal') { tie('#8E2338'); collar('#FFFFFF'); }
  if (C === 'suit') { tie('#8E2338'); collar('#F2F5F7'); for (const q of [-1, 1]) P(shade(shirt, .8), () => { g.moveTo(q * 84, -176); g.lineTo(q * 116, -92); g.lineTo(q * 84, -80); g.lineTo(q * 4, 20); g.lineTo(q * 22, 20); g.lineTo(q * 128, -84); g.lineTo(q * 104, -172); }); }
  if (C === 'coat') { for (const q of [-1, 1]) P('#DCE5E9', () => { g.moveTo(q * 74, -178); g.lineTo(q * 112, -96); g.lineTo(q * 80, -84); g.lineTo(q * 2, 20); g.lineTo(q * 100, -168); }); S('#C3D0D6', 4, () => g.roundRect(78, -62, 66, 56, 5)); S('#2F6FB5', 7, () => { g.moveTo(96, -74); g.lineTo(96, -48); }); }
  if (C === 'saree') { P(shade(shirt, 1.18), () => { g.moveTo(-222, 20); g.lineTo(-120, 20); g.bezierCurveTo(-20, -40, 90, -120, 118, -168); g.lineTo(62, -178); g.bezierCurveTo(10, -120, -130, -70, -222, -30); }); S('#FFC629', 11, () => { g.moveTo(-116, 20); g.bezierCurveTo(-16, -40, 94, -120, 120, -166); }); }
  g.restore();
  if (up === 'hijab') P(hair, () => { g.moveTo(-105, -215); g.bezierCurveTo(-150, -110, -70, -85, 0, -70); g.bezierCurveTo(80, -85, 150, -110, 105, -215); });

  }
  // head
  g.save(); headAt();
  if (up !== 'hijab') { E(-112, 12, 20, 30, dark); E(112, 12, 20, 30, dark); }
  P(skin, () => { g.moveTo(-110, -40); g.bezierCurveTo(-112, -150, 112, -150, 110, -40); if (look.face === 'square') { g.bezierCurveTo(114, 60, 104, 112, 58, 126); g.lineTo(-58, 126); g.bezierCurveTo(-104, 112, -114, 60, -110, -40); } else { g.bezierCurveTo(112, 60, 78, 128, 0, 132); g.bezierCurveTo(-78, 128, -112, 60, -110, -40); } });
  const F = look.facial || 'none';
  if (F === 'beard' || F === 'stubble') { g.save(); if (F === 'stubble') g.globalAlpha *= .28; P(hair, () => { g.moveTo(-109, 5); g.bezierCurveTo(-106, 80, -80, F === 'beard' ? 148 : 132, 0, F === 'beard' ? 152 : 134); g.bezierCurveTo(80, F === 'beard' ? 148 : 132, 106, 80, 109, 5); g.bezierCurveTo(92, 45, 62, 42, 0, 40); g.bezierCurveTo(-62, 42, -92, 45, -109, 5); }); g.restore(); }
  if (F === 'goatee') P(hair, () => { g.moveTo(-34, 98); g.quadraticCurveTo(0, 112, 34, 98); g.quadraticCurveTo(30, 156, 0, 160); g.quadraticCurveTo(-30, 156, -34, 98); });

  // eyes and brows
  g.save(); g.translate(turn * 20, 0);
  const slot = Math.floor(t / 3.1), bt = t - (slot * 3.1 + .6 + rand(slot) * 1.8), shut = Math.max(0, 1 - Math.abs(bt) / .09), lid = Math.max(.06, (1 - shut) * (f.wide - f.squint) * (look.eyes === 'soft' ? .74 : 1));
  const gx = point * 9 * side + Math.sin(t * .6) * 2 + f.up * 7, gy = -7 - f.up * 8, by = (-energy * 6) * brows - point * 5 + f.brow;
  for (const q of [-1, 1]) {
    E(q * 45, -8, 23, 20 * lid, '#fff');
    if (lid > .3) { g.save(); g.beginPath(); g.ellipse(q * 45, -8, 23, 20 * lid, 0, 0, 7); g.clip(); E(q * 45 + gx, gy, 12, 13, '#2B1A12'); E(q * 45 + gx + 4, gy - 5, 4, 4, '#fff'); g.restore(); }
    S(ink, look.eyes === 'lashes' ? 7 : 5, () => g.ellipse(q * 45, -8, 24, 21 * lid, 0, Math.PI * 1.05, Math.PI * 1.95));
    if (look.eyes === 'lashes') S(ink, 4.5, () => { for (const [a, b] of [[20, 9], [25, 2]]) { g.moveTo(q * (45 + a), -8 - 21 * lid * (b / 13)); g.lineTo(q * (45 + a + 9), -8 - 21 * lid * (b / 13) - 9); } });
    const y = by - (q > 0 ? f.skew : 0); g.save(); g.translate(q * 47, 0); g.rotate(q * f.slant * .03); g.translate(-q * 47, 0); S(up === 'hijab' || up === 'bald' ? '#2A1B14' : shade(hair, .8), 9, () => { g.moveTo(q * 24, -46 + y); g.quadraticCurveTo(q * 48, -58 + y, q * 70, -44 + y); }); g.restore();
  }
  S(dark, 7, () => { g.moveTo(-4, 8); g.quadraticCurveTo(-16, 38, 6, 38); });
  if (look.glasses) { for (const q of [-1, 1]) S('#20242B', 7, () => g.roundRect(q * 45 - 34, -38, 68, 60, 22)); S('#20242B', 7, () => { g.moveTo(-11, -12); g.quadraticCurveTo(0, -20, 11, -12); }); }
  if (F === 'moustache' || F === 'goatee') P(hair, () => { g.moveTo(0, 50); g.bezierCurveTo(-20, 40, -46, 50, -54, 66); g.bezierCurveTo(-34, 68, -14, 68, 0, 60); g.bezierCurveTo(14, 68, 34, 68, 54, 66); g.bezierCurveTo(46, 50, 20, 40, 0, 50); });

  // mouth
  const w = 40 * wide * (1 - round * .2) * (1 + (f.smile - .5) * .1), my = 78, quiet = open * 34 < 3.5, h = quiet && f.oh > .5 ? 13 : quiet && f.laugh > .5 ? 17 + Math.sin(t * 22) * 5 : open * 34, lift = (f.smile - .5) * 7;
  if (h < 3.5) S('#7C2F2B', 7, () => { g.moveTo(-w, my - 4 - lift); g.quadraticCurveTo(0, my + 24 * f.smile, w, my - 4 - lift); });
  else {
    const W = quiet && f.laugh < .5 ? 15 : w, m = () => { g.beginPath(); g.moveTo(-W, my - lift); g.bezierCurveTo(-W * .7, my - h * (.45 + round * .5), W * .7, my - h * (.45 + round * .5), W, my - lift); g.bezierCurveTo(W * .8, my + h * 1.15, -W * .8, my + h * 1.15, -W, my - lift); g.closePath(); };
    m(); g.fillStyle = '#5A1717'; g.fill(); g.save(); m(); g.clip(); E(0, my + h * .95, W * .62, h * .5, '#D9605C'); if (round < .6 && !quiet) { g.fillStyle = '#fff'; g.fillRect(-W * .72, my - h, W * 1.44, h * .72 + 4); } g.restore(); m(); g.strokeStyle = '#A8483F'; g.lineWidth = 6; g.stroke();
  }

  g.restore();
  // hair in front, covers and extras
  if (['short', 'long', 'bun', 'side'].includes(up)) P(hair, () => {
    g.moveTo(-118, 2); g.bezierCurveTo(-140, -175, 140, -190, 118, 2); g.bezierCurveTo(108, -40, 98, -62, 70, -80);
    if (up === 'short') { g.bezierCurveTo(30, -60, -30, -62, -62, -88); g.bezierCurveTo(-92, -70, -106, -40, -118, 2); }
    else if (up === 'side') { g.bezierCurveTo(20, -52, -40, -66, -58, -112); g.bezierCurveTo(-74, -78, -104, -50, -118, 2); }
    else { g.bezierCurveTo(20, -92, -10, -104, -22, -112); g.bezierCurveTo(-62, -76, -104, -58, -118, 2); }
  });
  if (up === 'curly') { for (let i = 0; i < 11; i++) { const a = Math.PI * (1.02 + i * .096); E(Math.cos(a) * 104, -42 + Math.sin(a) * 88, 34, 33, hair); } P(hair, () => g.ellipse(0, -100, 88, 34, 0, 0, 7)); }
  if (up === 'hijab') { g.fillStyle = hair; g.beginPath(); g.ellipse(0, -10, 140, 168, 0, 0, 7); g.ellipse(0, 6, 98, 122, 0, 0, 7); g.fill('evenodd'); S(shade(hair, .82), 6, () => { g.moveTo(-122, 40); g.quadraticCurveTo(-60, 150, 60, 158); }); }
  if (up === 'tupi') { P(shade(hair, .9), () => { g.moveTo(-114, 4); g.quadraticCurveTo(-120, -60, -104, -84); g.lineTo(104, -84); g.quadraticCurveTo(120, -60, 114, 4); g.quadraticCurveTo(100, -40, 92, -66); g.lineTo(-92, -66); g.quadraticCurveTo(-100, -40, -114, 4); }); P('#FAFAF5', () => { g.moveTo(-112, -72); g.bezierCurveTo(-112, -172, 112, -172, 112, -72); g.quadraticCurveTo(0, -92, -112, -72); }); S('#D9D9CD', 5, () => { g.moveTo(-108, -86); g.quadraticCurveTo(0, -106, 108, -86); }); }
  if (look.extra === 'earrings' && up !== 'hijab') for (const q of [-1, 1]) { E(q * 116, 44, 7, 7, '#FFC629'); E(q * 116, 58, 9, 11, '#FFC629'); }
  if (look.extra === 'flower') { for (let i = 0; i < 5; i++) E(96 + Math.cos(i * 1.257) * 16, -76 + Math.sin(i * 1.257) * 16, 13, 13, '#F0508A'); E(96, -76, 10, 10, '#FFD23F'); }
  if (look.extra === 'headset') { S('#2A333B', 13, () => g.arc(0, -34, 128, Math.PI * 1.02, Math.PI * 1.98)); for (const q of [-1, 1]) { g.fillStyle = '#2A333B'; g.beginPath(); g.roundRect(q * 122 - 17, -26, 34, 66, 14); g.fill(); } S('#2A333B', 7, () => { g.moveTo(-122, 34); g.quadraticCurveTo(-116, 104, -58, 98); }); E(-54, 97, 11, 9, '#2A333B'); }
  g.restore();

  if (alone) { g.restore(); return; }
  // hands: one points at new drawings, the other moves with the talk
  const sleeve = shade(main, .88), arm = (q, k, hold) => {
    const ex = q * (232 + 26 * k), ey = 40 - 70 * k, hx = q * (215 + (hold ? 30 : 50) * k), hy = 60 - (hold ? 210 : 330) * k, mx = (ex * 2 + hx) / 3, myy = (ey * 2 + hy) / 3;
    S(sleeve, 78, () => { g.moveTo(q * 188, -70); g.quadraticCurveTo(ex - q * 10, ey + 40, mx, myy); }); S(skin, 46, () => { g.moveTo(mx, myy); g.lineTo(hx, hy); }); E(hx, hy, 34, 36, skin);
    if (hold) { S(skin, 17, () => { for (const a of [-2.3, -1.85, -1.4, -.95]) { g.moveTo(hx, hy); g.lineTo(hx + Math.cos(a) * 56, hy + Math.sin(a) * 56); } g.moveTo(hx, hy + 6); g.lineTo(hx - q * 46, hy - 14); }); }
    else { S(skin, 19, () => { g.moveTo(hx, hy - 8); g.lineTo(hx + q * 34, hy - 58); }); S(dark, 5, () => { g.moveTo(hx - q * 14, hy + 12); g.lineTo(hx + q * 16, hy + 4); }); }
  };
  const beatNo = Math.floor(t / 3.4), bt2 = t - beatNo * 3.4 - .5 - rand(beatNo + 9), talks = take.words.some(x => t > x.start - .2 && t < x.end + .3), beat = talks && rand(beatNo + 3) < .62 * gest ? ease01(bt2 / .35) * (1 - ease01((bt2 - 1.1) / .45)) * Math.min(1, .55 + gest * .35) : 0;
  if (point > .01) arm(side, point, false);
  if (beat > .01 && point < .01) arm(-side, beat * (1 + Math.sin(t * 7) * .04 * gest), true);
  g.restore();
}
const ease01 = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
