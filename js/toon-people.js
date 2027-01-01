// The people of a story cartoon. Every line is drawn here; each person is built from a few choices, so anyone can appear and always looks the same.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), out = v => '#' + v.map(n => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, k) => { const x = hex(a), y = hex(b); return out(x.map((v, i) => v + (y[i] - v) * k)); };
// The light of the scene falls on every colour, so people belong to the night or the sunset they stand in.
export const lit = (c, L) => { const v = hex(c); return out(v.map((n, i) => n * L.mul[i] / 255 + (L.add?.[i] || 0))); };

export const KINDS = { man: 'Man', woman: 'Woman', oldman: 'Old man', oldwoman: 'Old woman', boy: 'Boy', girl: 'Girl', teenboy: 'Teenage boy', teengirl: 'Teenage girl' };
export const WEARS = { tshirt: 'T-shirt and trousers', shirt: 'Shirt and trousers', panjabi: 'Panjabi', lungi: 'Vest and lungi', suit: 'Suit', uniform: 'School uniform', jacket: 'Jacket and trousers', shorts: 'T-shirt and shorts', saree: 'Saree', salwar: 'Salwar kameez', frock: 'Frock', abaya: 'Abaya', doctor: 'Doctor’s coat', police: 'Uniform' };
export const HAIR = { short: 'Short', curly: 'Curly', side: 'Side parting', long: 'Long', bun: 'Bun', braids: 'Two braids', bald: 'Bald', messy: 'Messy' };
export const COVERS = { none: 'Nothing', ghomta: 'Saree over the head', hijab: 'Hijab', tupi: 'Cap for prayer', gamcha: 'Gamcha', cap: 'Cap', helmet: 'Helmet' };
export const COLOURS = { red: '#C8453B', orange: '#DD8038', yellow: '#E2B23D', green: '#3C8A5C', teal: '#2B8285', blue: '#3B6FB3', navy: '#2F4371', purple: '#7B5299', pink: '#D77A9C', maroon: '#8A3040', brown: '#8A6242', cream: '#E9DDC4', white: '#EEF0EC', grey: '#8D9498', black: '#33363D' };
export const DOES = ['stand', 'walk', 'run', 'sit', 'chair', 'kneel', 'lie', 'point', 'wave', 'hold', 'give', 'read', 'think', 'pray', 'cover', 'cheer', 'arms', 'reach', 'carry', 'write', 'hug', 'back', 'ride'];
export const FEELS = ['calm', 'happy', 'laugh', 'sad', 'cry', 'angry', 'afraid', 'shocked', 'tired', 'love', 'think', 'asleep', 'proud'];
// A series keeps its people: whoever has the same name in the earlier part looks the same here.
const plainName = s => String(s || '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]/gu, '').trim();
export function sameFaces(people, earlier = []) {
  const free = [...earlier]; return people.map(p => { const n = plainName(p.name), k = free.findIndex(q => { const m = plainName(q.name); return n && m && (m === n || Math.min(m.length, n.length) > 3 && (m.startsWith(n) || n.startsWith(m))); }); if (k < 0) return p; const [q] = free.splice(k, 1); return { ...q, id: p.id, name: p.name, ...(p.teller ? { teller: true } : {}) }; });
}
export function cleanPerson(p, i = 0) {
  const one = (v, o, d) => typeof v === 'string' && v in o ? v : d, kind = one(p.kind, KINDS, 'man'), her = /woman|girl/.test(kind), old = kind.startsWith('old'), kid = /^(boy|girl)$/.test(kind);
  return { id: String(p.id || 'p' + (i + 1)).slice(0, 20), name: String(p.name || KINDS[kind]).slice(0, 40), kind, skin: clamp(Math.round(+p.skin || 3), 1, 5), hair: one(p.hair, HAIR, her ? kid ? 'braids' : old ? 'bun' : 'long' : old ? 'side' : 'short'), wear: one(p.wear, WEARS, her ? kid ? 'frock' : 'saree' : old ? 'panjabi' : kid ? 'shorts' : 'shirt'), c1: one(p.c1, COLOURS, ['teal', 'maroon', 'blue', 'green', 'purple', 'orange'][i % 6]), c2: one(p.c2, COLOURS, ['cream', 'yellow', 'grey', 'brown'][i % 4]), cover: one(p.cover, COVERS, 'none'), beard: !her && !kid && !!p.beard, ...(!her && !kid && !p.beard && p.stubble ? { stubble: true } : {}), moustache: !her && !kid && !!p.moustache, glasses: !!p.glasses, ...(p.teller ? { teller: true } : {}), ...(typeof p.voice === 'string' && /^[\w-]{2,80}$/.test(p.voice) ? { voice: p.voice } : {}), ...(p.mole === 'left' || p.mole === 'right' ? { mole: p.mole } : {}) };
}

// Drawn and moved in toon-body.js.
export { drawPerson } from './toon-body.js';
