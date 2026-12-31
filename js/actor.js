// Full-body characters. The same head, hair, clothes and colours are used in every scene, so a character stays recognisable.
// Origin is on the ground between the feet; an adult is about 540 tall.
import { drawAvatar, SKINS, HAIRS, FACES, EYES, FACIAL, CLOTHES, EXTRAS, MOOD_NAMES, mouthAt } from './avatar.js';
export const ACTIONS = { stand: 'Stand', walk: 'Walk', run: 'Run', jump: 'Jump', wave: 'Wave', point: 'Point', talk: 'Talk', think: 'Think', cheer: 'Cheer', sit: 'Sit', turn: 'Turn round', react: 'Jump back', clap: 'Clap', carry: 'Carry', sad: 'Slump', dance: 'Dance' };
export const BUILDS = { adult: ['Adult', 1, 1], tall: ['Tall', 1.07, 1.1], short: ['Short', .9, .95], teen: ['Teenager', .88, .92], child: ['Child', .68, .72], broad: ['Broad', 1, .98] };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); }, { sin, cos, PI, abs } = Math;
const shade = (hex, k) => '#' + [1, 3, 5].map(i => clamp(Math.round(parseInt(hex.slice(i, i + 2), 16) * k), 0, 255).toString(16).padStart(2, '0')).join('');

// Angles are in radians from straight down; + swings forward (the way the character faces). [upper, lower]
const REST = { lift: 0, lean: 0, hip: 0, legF: [.04, 0], legB: [-.05, 0], armF: [.12, .14], armB: [-.14, .1], head: 0, side: 0, palm: 0 };
const POSES = {
  stand: t => ({ ...REST, lift: sin(t * 1.8) * 1.5, armF: [.12 + sin(t * 1.8) * .02, .16], armB: [-.14 - sin(t * 1.8) * .02, .1] }),
  walk: t => { const p = t * 6.4, s = sin(p), c = cos(p); return { ...REST, lift: abs(c) * 7 - 3, lean: .05, legF: [s * .5, -Math.max(0, c) * .75 - .06], legB: [-s * .5, -Math.max(0, -c) * .75 - .06], armF: [-s * .46, .32], armB: [s * .46, .32], side: 1 }; },
  run: t => { const p = t * 10.5, s = sin(p), c = cos(p); return { ...REST, lift: abs(c) * 22 - 5, lean: .2, legF: [s * .95 + .1, -Math.max(0, c) * 1.5 - .2], legB: [-s * .95 + .1, -Math.max(0, -c) * 1.5 - .2], armF: [-s * .95, 1.35], armB: [s * .95, 1.35], side: 1 }; },
  jump: t => { const q = (t % 1.25) / 1.25, crouch = q < .2 ? sin(q / .2 * PI / 2) : q < .32 ? 1 - (q - .2) / .12 : q > .8 ? sin((q - .8) / .2 * PI) * .7 : 0, air = clamp((q - .28) / .52), up = air > 0 && air < 1 ? 4 * air * (1 - air) : 0; return { ...REST, lift: up * 150, hip: crouch * 48, legF: [.55 * crouch + up * .35, -1.1 * crouch - up * .7], legB: [.5 * crouch - up * .2, -1.05 * crouch - up * .8], armF: [-.5 * crouch + up * 2.5, .3], armB: [-.6 * crouch + up * 2.3, .3] }; },
  wave: t => ({ ...POSES.stand(t), armF: [2.02, .62 + sin(t * 9) * .4], palm: 1, head: .04 }),
  point: t => ({ ...POSES.stand(t), armF: [1.42 + sin(t * 2) * .03, .02], palm: 2, side: .45 }),
  talk: t => ({ ...POSES.stand(t), armF: [.5 + sin(t * 2.3) * .22, 1.15 + sin(t * 3.1) * .3], armB: [.18 + sin(t * 1.9 + 2) * .2, .95 + sin(t * 2.7 + 1) * .3], palm: 1, head: sin(t * 2.2) * .03 }),
  think: t => ({ ...POSES.stand(t), armF: [.62, 2.3 + sin(t * 1.4) * .03], armB: [.35, 1.45], head: -.07 }),
  cheer: t => ({ ...REST, lift: abs(sin(t * 7)) * 26, armF: [2.12 + sin(t * 7) * .16, .5], armB: [-2.12 - sin(t * 7) * .16, -.5], legF: [.16, -.1], legB: [-.16, -.05], palm: 1 }),
  sit: t => ({ ...REST, hip: 101, legF: [1.42, -1.42], legB: [1.3, -1.36], armF: [.55, .75], armB: [.4, .7], lift: sin(t * 1.8) * 1.2, side: .5, chair: 1 }),
  turn: t => ({ ...POSES.stand(t), spin: 1 }),
  react: t => { const k = Math.exp(-t * 1.5); return { ...REST, lean: -.22 * k, lift: abs(sin(Math.min(t * 7, PI))) * 34 * k, armF: [1.25 * k + .15, .9 * k + .1], armB: [-1.15 * k - .12, -.7 * k + .1], legF: [.24 * k, -.1], legB: [-.24 * k, -.1], palm: 1 }; },
  clap: t => { const c = abs(sin(t * 8)); return { ...POSES.stand(t), armF: [.85 + c * .2, 1.25 - c * .35], armB: [.8 - c * .1, 1.3 - c * .1], palm: 1 }; },
  carry: t => ({ ...POSES.walk(t), armF: [.85, .75], armB: [.8, .8], box: 1 }),
  sad: t => ({ ...POSES.stand(t), lean: .1, head: .1, armF: [.03, .04], armB: [-.02, .03], lift: sin(t * 1.1) * 1.5 }),
  dance: t => { const p = t * 6; return { ...REST, lift: abs(sin(p)) * 14, lean: sin(p / 2) * .12, armF: [1.7 + sin(p) * .7, .8], armB: [-1.7 + sin(p) * .7, -.8], legF: [.2 + sin(p) * .22, -.35 * Math.max(0, sin(p))], legB: [-.2 + sin(p) * .2, -.35 * Math.max(0, -sin(p))], palm: 1 }; },
};
const mix = (a, b, k) => { const o = {}; for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = a[n] ?? 0, y = b[n] ?? 0; o[n] = Array.isArray(x) || Array.isArray(y) ? [0, 1].map(i => (x[i] ?? 0) + ((y[i] ?? 0) - (x[i] ?? 0)) * k) : n === 'palm' || n === 'chair' || n === 'box' || n === 'spin' ? (k > .5 ? y : x) : x + (y - x) * k; } return o; };
const pose = (name, t) => (POSES[name] || POSES.stand)(Math.max(0, t));

// Where a character is and what it is doing at a moment. `a` holds the settings from the script.
// from/x/to are percent of the width from the centre. Walking uses a natural pace, so feet do not slide much.
export function actorAt(a, t, unitsWide) {
  const start = a.at ?? 0, now = t - start, pct = unitsWide / 100, x1 = a.x ?? 0, moving = a.from !== undefined && a.from !== x1, k = (a.size ?? 100) / 100, run = a.do === 'run', speed = (run ? 560 : 250) * k;
  const trip = moving ? Math.max(.5, Math.abs(x1 - a.from) * pct / speed) : 0, travel = Math.min(trip, 6), rush = trip / Math.max(.01, travel || 1);
  const later = a.then || (['walk', 'run'].includes(a.do) && moving ? 'stand' : a.do || 'stand'), going = run ? 'run' : a.do === 'carry' ? 'carry' : 'walk', left = moving && now < travel;
  const x = moving ? a.from + (x1 - a.from) * clamp(now / travel) : x1, dir = a.look === 'left' ? -1 : a.look === 'right' ? 1 : moving && (left || !a.then) ? Math.sign(x1 - a.from) : a.face_to || 1;
  let p = left ? pose(going, now * Math.min(1.6, rush)) : pose(later, now - travel);
  if (!left && moving && now - travel < .35) p = mix(pose(going, travel * Math.min(1.6, rush)), p, smooth((now - travel) / .35));
  return { x: x * pct, y: (a.y ?? 0), k, dir, pose: p, doing: left ? going : later, shown: now >= 0 ? clamp(now / .25) : 0, since: left ? now : now - travel };
}

export function drawActor(g, who, state, take, t, mood) {
  const look = who.look, [, tallness, headK] = BUILDS[who.build] || BUILDS.adult, wide = who.build === 'broad' ? 1.2 : who.build === 'child' ? .92 : 1, p = state.pose, C = look.clothes, skin = look.skin, S = tallness, K = 78 / 132 * headK / tallness; const stride = a => skirt ? [a[0] * .42, a[1] * .4] : a;
  let dir = state.dir, turn = p.side || 0; if (p.spin) { const c = cos(Math.min(state.since, 1.2) / 1.2 * PI * 2); dir *= c < 0 ? -1 : 1; g.save(); g.scale(.25 + .75 * abs(c), 1); } else g.save();
  // shadow on the ground shrinks as the character leaves it
  g.fillStyle = '#00000030'; g.beginPath(); g.ellipse(0, 4, Math.max(20, 78 - p.lift * .22) * S * wide, 11 * S, 0, 0, 7); g.fill();
  g.scale(dir * S, S); g.lineCap = g.lineJoin = 'round';
  const top = C === 'coat' ? '#F4F7F9' : look.shirt, skirt = C === 'saree', long = C === 'panjabi' || C === 'coat', pants = who.pants || (C === 'suit' ? shade(look.shirt, .82) : C === 'panjabi' ? '#F1EFE6' : '#33475B'), hipY = -232 + p.hip - p.lift, L = 112;
  const limb = (x, y, [a, b], l1, l2, w1, w2, c1, c2) => { const kx = x + sin(a) * l1, ky = y + cos(a) * l1, ex = kx + sin(a + b) * l2, ey = ky + cos(a + b) * l2; g.strokeStyle = c1; g.lineWidth = w1; g.beginPath(); g.moveTo(x, y); g.lineTo(kx, ky); g.stroke(); g.strokeStyle = c2; g.lineWidth = w2; g.beginPath(); g.moveTo(kx, ky); g.lineTo(ex, ey); g.stroke(); return [ex, ey, a + b]; };
  const foot = ([x, y, a], c) => { g.save(); g.translate(x, y); g.rotate(-a * .55); g.fillStyle = c; g.beginPath(); g.ellipse(11, 3, 25, 11, 0, 0, 7); g.fill(); g.restore(); };
  const hand = ([x, y, a], c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill(); if (p.palm === 1) { g.strokeStyle = c; g.lineWidth = 7.5; g.beginPath(); for (const q of [-.55, -.18, .18, .55]) { g.moveTo(x, y); g.lineTo(x + sin(a + q) * 27, y + cos(a + q) * 27); } g.stroke(); } if (p.palm === 2) { g.strokeStyle = c; g.lineWidth = 8.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + sin(a) * 34, y + cos(a) * 34); g.stroke(); } };
  if (p.chair) { g.fillStyle = '#8A5A34'; g.fillRect(-58, hipY + 26, 116, 14); g.fillRect(-58, hipY - 120, 13, 150); g.fillRect(-52, hipY + 38, 11, -hipY - 40); g.fillRect(43, hipY + 38, 11, -hipY - 40); }
  const lean = Math.tan(p.lean) * 170, sx = lean, sy = hipY - 168, sleeve = shade(top, .84), short = C === 'tshirt', shoe = '#2B2420';
  // far side first
  const backHand = limb(sx - 30 * wide, sy + 20, p.armB, 78, 76, 36, 27, sleeve, short ? shade(skin, .86) : sleeve);
  hand(backHand, shade(skin, .86));
  foot(limb(-15 * wide, hipY, stride(p.legB), L, L, 45 * wide, 37, shade(pants, .82), shade(pants, .82)), shade(shoe, .8));
  g.save(); g.translate(sx, sy - 86); g.rotate(p.head + p.lean * .5); g.scale(K, K); drawAvatar(g, { ...look, face: look.faceShape }, take, t, { part: 'back', mood }); g.restore();
  foot(limb(15 * wide, hipY, stride(p.legF), L, L, 46 * wide, 38, pants, pants), shoe);
  // body
  const w = 62 * wide, hem = skirt ? hipY + 214 - p.hip * .9 : long ? hipY + (C === 'coat' ? 104 : 118) - p.hip * .5 : hipY + 26, flare = skirt ? 76 * wide : long ? 66 * wide : 52 * wide, sway = long || skirt ? (p.legF[0] - p.legB[0]) * 7 : 0;
  g.fillStyle = shade(skin, .82); g.fillRect(sx - 19, sy - 34, 38, 50);
  const body = () => { g.beginPath(); g.moveTo(sx - w, sy + 22); g.quadraticCurveTo(sx - w, sy - 8, sx - 24, sy - 10); g.lineTo(sx + 24, sy - 10); g.quadraticCurveTo(sx + w, sy - 8, sx + w, sy + 22); g.quadraticCurveTo(50 * wide, hipY - 50, flare + sway, hem); g.lineTo(-flare + sway * .4, hem); g.quadraticCurveTo(-50 * wide, hipY - 50, sx - w, sy + 22); g.closePath(); };
  body(); g.fillStyle = top; g.fill(); g.strokeStyle = shade(top, .8); g.lineWidth = 3; g.stroke(); g.save(); body(); g.clip();
  if (C === 'panjabi') { g.strokeStyle = shade(top, .7); g.lineWidth = 5; g.beginPath(); g.moveTo(sx, sy - 10); g.lineTo(sx * .6, sy + 74); g.stroke(); g.fillStyle = '#fff'; for (const q of [10, 32, 54]) { g.beginPath(); g.arc(sx * .8 + 6, sy + q, 3, 0, 7); g.fill(); } }
  if (['suit', 'formal', 'coat'].includes(C)) { g.fillStyle = C === 'suit' ? '#fff' : C === 'coat' ? look.shirt : '#fff'; g.beginPath(); g.moveTo(sx - 26, sy - 12); g.lineTo(sx + 26, sy - 12); g.lineTo(sx * .4, C === 'formal' ? sy + 22 : hipY - 40); g.fill(); if (C !== 'coat') { g.fillStyle = '#8E2338'; g.beginPath(); g.moveTo(sx - 7, sy + 2); g.lineTo(sx + 7, sy + 2); g.lineTo(sx * .5 + 10, sy + 84); g.lineTo(sx * .5, sy + 98); g.lineTo(sx * .5 - 10, sy + 84); g.fill(); } }
  if (C === 'shirt') { g.strokeStyle = shade(top, .72); g.lineWidth = 3; g.beginPath(); g.moveTo(sx, sy); g.lineTo(0, hem); g.stroke(); }
  if (skirt) { g.strokeStyle = '#FFC629'; g.lineWidth = 11; g.beginPath(); g.moveTo(-flare, hem - 5); g.lineTo(flare + 12, hem - 5); g.moveTo(sx + 44, sy - 8); g.quadraticCurveTo(0, hipY - 60, -74, hipY + 22); g.stroke(); g.fillStyle = shade(top, 1.18); g.beginPath(); g.moveTo(sx + 38, sy - 10); g.quadraticCurveTo(-8, hipY - 66, -80, hipY + 14); g.lineTo(-80, sy + 40); g.quadraticCurveTo(-30, sy + 10, sx - 6, sy - 12); g.fill(); }
  g.restore();
  // head, then the near arm
  g.save(); g.translate(sx, sy - 86); g.rotate(p.head + p.lean * .5); g.scale(K, K); drawAvatar(g, { ...look, face: look.faceShape }, take, t, { part: 'head', mood, turn }); g.restore();
  if (p.box) { g.fillStyle = '#C98F4E'; g.fillRect(sx + 52, sy + 40, 96, 78); g.strokeStyle = '#9A6731'; g.lineWidth = 4; g.strokeRect(sx + 52, sy + 40, 96, 78); g.beginPath(); g.moveTo(sx + 100, sy + 40); g.lineTo(sx + 100, sy + 118); g.stroke(); }
  hand(limb(sx + 34 * wide, sy + 20, p.armF, 78, 76, 38, 29, sleeve, short ? skin : sleeve), skin);
  g.restore();
}

// ---------- the cast ----------
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h; };
const from = (o, h) => { const k = Object.keys(o); return k[h % k.length]; };
// A character nobody has designed yet still looks the same every time, because the look comes from the name.
const MEN = /^(রাজা|বাবা|আব্বা|দাদা|চাচা|মামা|নানা|খোকা|রানা|রেজা|মুসা|মোস্তফা|মুস্তাফা|ভাইয়া|raja|baba|rana|musa|mustafa|dada|mama)$/iu, WOMEN = /^(মা|আম্মু|আপা|আপু|দাদি|নানি|খালা|ফুপু|মেয়ে|রিনা|মিনা|সারা|নাদিয়া|সুমি|মিতু|তানিয়া|ফাতেমা|আয়েশা|girl|woman|mother|mom|sister|rina|mina|sara|aisha|fatima|anna|maria)$/iu, KIDS = /^(শিশু|বাচ্চা|ছেলে|মেয়ে|খোকা|খুকি|child|kid|boy|girl|baby)$/iu;
export function newCharacter(name) {
  const n = name.normalize('NFC').trim(), h = hash(n.toLowerCase()), woman = WOMEN.test(n) || !MEN.test(n) && !KIDS.test(n) && /(া|ia|na|ra|ma|sha)$/iu.test(n), kid = KIDS.test(n);
  return { id: n.toLowerCase(), name: n, build: kid ? 'child' : 'adult', voice: '', look: { hair: woman ? ['long', 'bun', 'hijab'][h % 3] : ['short', 'side', 'curly'][h % 3], hairColor: woman && h % 3 === 2 ? ['#2A7F9E', '#7A4BB3', '#B3246B'][(h >>> 4) % 3] : '#1C1513', skin: SKINS[1 + (h >>> 3) % 3], faceShape: from(FACES, h >>> 5), eyes: woman ? 'lashes' : from({ round: 1, soft: 1 }, h >>> 6), facial: 'none', clothes: kid ? 'tshirt' : woman ? ['saree', 'panjabi', 'shirt'][(h >>> 7) % 3] : ['shirt', 'panjabi', 'tshirt'][(h >>> 7) % 3], shirt: ['#E8286B', '#2FA8E0', '#35B56A', '#FF8A33', '#8A5BE0', '#0E8F8A'][(h >>> 9) % 6], glasses: (h >>> 12) % 6 === 0, extra: 'none' } };
}
export const castMember = (cast, name) => { const k = name.normalize('NFC').trim().toLowerCase(); return cast?.find(c => c.id === k || c.name.toLowerCase() === k) || newCharacter(name); };
export const LOOK_CHOICES = { hair: HAIRS, faceShape: FACES, eyes: EYES, facial: FACIAL, clothes: CLOTHES, extra: EXTRAS };
export { MOOD_NAMES, mouthAt };
