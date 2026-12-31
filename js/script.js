// Turns the written script into scenes. Everything here is pure: same text, same scenes.
const EMOJI = /^(\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*)\s*/u;
const BN = '০১২৩৪৫৬৭৮৯';
export const toNumber = s => parseFloat(String(s).replace(/[০-৯]/g, d => BN.indexOf(d)).replace(/,/g, ''));
export const isBangla = s => /[\u0980-\u09ff]/.test(s);
export function formatLike(sample, n) {
  if (n === toNumber(sample)) return String(sample); // finished counting: exactly as written
  const decimals = (String(sample).split('.')[1] || '').length;
  const out = n.toLocaleString(/\d,\d\d,/.test(sample.replace(/[০-৯]/g, '0')) ? 'en-IN' : 'en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: /,/.test(sample) });
  return /[০-৯]/.test(sample) ? out.replace(/\d/g, d => BN[d]) : out;
}
export function item(raw) {
  raw = raw.trim();
  const art = raw.match(/^:([a-z]+):\s*/); // a drawing from the library, like :earth:
  if (art) return { emoji: '', art: art[1], text: raw.slice(art[0].length).trim() };
  const m = raw.match(EMOJI);
  return { emoji: m ? m[1] : '', text: (m ? raw.slice(m[0].length) : raw).trim() };
}
const split = (s, by) => s.split(by).map(x => x.trim()).filter(Boolean);
const NUM = /[+-]?[\d০-৯][\d০-৯,]*(?:\.[\d০-৯]+)?/;

// Other names for the same drawings.
const ALIAS = { steps: 'flow', diagram: 'flow', chart: 'bar' };

export function parseVisual(name, arg) {
  const type = ALIAS[name] || name;
  switch (type) {
    case 'flow': case 'cycle': return { type, items: split(arg, /\s*(?:>|→)\s*/).map(item) };
    case 'list': return { type, items: split(arg, /[;|]/.test(arg) ? /[;|]/ : /\s+>\s+/).map(item) };
    case 'bar': return { type, items: split(arg, /[;|]|,\s+/).map(s => {
      const all = [...s.matchAll(new RegExp(NUM, 'g'))], m = all.at(-1);
      if (!m) return { ...item(s), value: 0, raw: '0', unit: '', missing: true };
      return { ...item(s.slice(0, m.index).replace(/[:=]\s*$/, '')), value: toNumber(m[0]), raw: m[0], unit: s.slice(m.index + m[0].length).trim() };
    }) };
    case 'number': {
      const [n, label = ''] = arg.split('|').map(s => s.trim()), m = n.match(NUM);
      return { type, items: [{ emoji: '', text: label, value: m ? toNumber(m[0]) : null, raw: m ? m[0] : n, before: m ? n.slice(0, m.index) : '', after: m ? n.slice(m.index + m[0].length) : '' }] };
    }
    case 'compare': return { type, items: arg.split(arg.includes('|') ? '|' : /\s+>\s+/).slice(0, 2).map(side => {
      const skip = side.match(/^\s*:[a-z]+:/)?.[0].length || 0, i = side.indexOf(':', skip); // the colons of :leaf: are not the divider
      return { ...item(i < 0 ? side : side.slice(0, i)), points: i < 0 ? [] : split(side.slice(i + 1), /[;,]/) };
    }) };
    case 'big': return { type: 'number', items: [{ emoji: '', text: arg.split('|')[1]?.trim() || '', value: null, raw: arg.split('|')[0].trim() }] };
    case 'question': case 'highlight': case 'quote': return { type: 'text', style: type, items: [item(arg)] };
    case 'orbit': return { type, items: split(arg, /\s*(?:>|→)\s*/).slice(0, 2).map(item) };
    case 'show': return { type, items: split(arg, /\s\+\s|[;|]/).slice(0, 6).map(item) };
    case 'morph': return { type, items: split(arg, /\s*(?:>|→)\s*/).slice(0, 5).map(item) };
    case 'art': return { type: 'show', items: [item(arg)] };
    case 'trend': { const [way, label = ''] = arg.split('|').map(s => s.trim()); return { type, down: /^(down|কম)/i.test(way), items: [item(label)] }; }
    // pictures that follow the words: “name @word move air”
    case 'shots': return { type, items: split(arg, /\s*>\s*/).map(t => { const m = t.match(/^(\S+)(?:\s+@(\d+))?(?:\s+(in|out|left|right|up|down))?(?:\s+(rain|fog|snow|dust|none))?/); return { emoji: '', text: m?.[1] || '', word: +(m?.[2] || 0), move: m?.[3] || 'in', air: m?.[4] || 'none' }; }).filter(i => i.text) };
    case 'text': case 'image': return { type, items: [item(arg)] };
  }
  return null;
}
export const VISUALS = ['flow', 'steps', 'diagram', 'cycle', 'list', 'bar', 'chart', 'number', 'big', 'compare', 'text', 'question', 'highlight', 'quote', 'image', 'art', 'show', 'orbit', 'trend', 'morph', 'shots'];
export const OPTIONS = { in: ['none', 'fade', 'slide', 'zoom', 'pop', 'draw', 'reveal', 'bounce', 'rotate', 'wipe'], out: ['none', 'fade', 'slide', 'shrink', 'dissolve', 'wipe'], loop: ['none', 'float', 'pulse', 'sway', 'spin'], presenter: ['left', 'right', 'center', 'corner', 'off'], face: ['neutral', 'happy', 'surprised', 'thinking', 'listening', 'sad', 'angry', 'confused', 'laughing'], mark: ['none', 'underline', 'circle'], take: [], sound: ['none', 'pop', 'ding', 'whoosh', 'click', 'chime', 'sparkle', 'thud', 'swish', 'rise'], cam: ['none', 'in', 'out', 'left', 'right', 'up', 'drift', 'focus', 'follow'], go: ['none', 'fade', 'push', 'wipe', 'circle', 'zoom', 'page', 'slide'], place: [], when: ['day', 'evening', 'night', 'rain'], board: ['on', 'off'], path: ['line', 'arc', 'hop'], captions: ['on', 'off'], theme: [] };
export const NUMBERS = { x: [-100, 100], y: [-100, 100], size: [10, 400], turn: [-360, 360], hx: [-100, 100], hy: [-100, 100], hsize: [20, 300], px: [-100, 100], py: [-100, 100], psize: [30, 200], hold: [0, 60], time: [0, 600], at: [0, 600], tx: [-100, 100], ty: [-100, 100], dur: [.2, 30] };
Object.setPrototypeOf(OPTIONS, null); Object.setPrototypeOf(NUMBERS, null);
// Reads “in=pop; x=10”. Returns the settings and the names it did not understand.
export function readOptions(text, themes) {
  const set = {}, bad = [];
  for (const part of split(text, /[;,]/)) {
    const [k, v = ''] = part.split('=').map(s => s.trim().toLowerCase()), list = OPTIONS[k];
    if (NUMBERS[k] && Number.isFinite(toNumber(v))) set[k] = Math.max(NUMBERS[k][0], Math.min(NUMBERS[k][1], toNumber(v)));
    else if (list && (list.includes(v) || !list.length && /^[a-z]+$/.test(v))) set[k] = v; else bad.push(part);
  }
  return { set, bad };
}
// The name a recording is kept under: its own number when it has one, so the words can be corrected, and otherwise the words.
export const recKey = s => s.set?.take ? '@' + s.set.take : s.speech;
// A character in a scene: [actor: রিনা | do=walk; from=-60; x=-20; then=wave; face=happy]
export const ACTOR = { do: ['stand', 'walk', 'run', 'jump', 'wave', 'point', 'talk', 'think', 'cheer', 'sit', 'turn', 'react', 'clap', 'carry', 'sad', 'dance'], look: ['left', 'right'] };
ACTOR.then = ACTOR.do; ACTOR.face = OPTIONS.face; Object.setPrototypeOf(ACTOR, null);
const ACTOR_NUMBERS = { x: [-75, 75], from: [-75, 75], y: [-60, 20], size: [30, 250], at: [0, 600] };
function readActor(text) {
  const set = {}, bad = [];
  for (const part of split(text, /[;,]/)) { const [k, v = ''] = part.split('=').map(s => s.trim().toLowerCase()), n = toNumber(v); if (Object.hasOwn(ACTOR_NUMBERS, k) && Number.isFinite(n)) set[k] = Math.max(ACTOR_NUMBERS[k][0], Math.min(ACTOR_NUMBERS[k][1], n)); else if (ACTOR[k]?.includes(v)) set[k] = v; else bad.push(part); }
  return { set, bad };
}
export const writeOptions = set => Object.entries(set).filter(([, v]) => v !== '' && v !== undefined && v !== null).map(([k, v]) => `${k}=${typeof v === 'number' ? Math.round(v * 10) / 10 : v}`).join('; ');
function nearest(word) {
  const far = (a, b) => { let row = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = next; } return row[b.length]; };
  const best = [...VISUALS, 'voice', 'set', 'add', 'caption', 'actor', 'say'].map(v => [far(word, v), v]).sort((a, b) => a[0] - b[0])[0];
  return best[0] <= 2 ? best[1] : '';
}
// What is wrong with a tag, in words the writer can act on.
function complaint(name, v) {
  const n = v.items.length;
  if (!n || (v.type !== 'number' && v.items.every(i => !i.text && !i.emoji && !i.art))) return `[${name}: ] is empty.`;
  if (['flow', 'cycle', 'orbit', 'morph'].includes(v.type) && n < 2) return `[${name}: …] needs at least two steps with > between them.`;
  if (v.type === 'compare' && n < 2) return '[compare: …] needs two sides, like: Plants | Animals.';
  if (v.type === 'bar') { const bad = v.items.find(i => i.missing); if (bad) return `“${bad.text}” has no number. Write it like: ${bad.text || 'Rice'} = 40.`; }
  return '';
}
// The script cut at blank lines. Scenes point back here, so the editor can change one scene and leave the rest alone.
export const toBlocks = source => source.replace(/\r/g, '').split(/\n[^\S\n]*\n/).map(b => b.replace(/^\n+|\s+$/g, '')).filter(b => b.trim());
export const fromBlocks = blocks => blocks.join('\n\n');
/** The last scene that the studio adds by itself: subscribe and follow. It is not a part of the story. */
export const ENDING = 'channel-end', isEnding = s => s?.visual?.type === 'shots' && s.visual.items[0]?.text === ENDING;
export function writeBlock({ heading, visual, voice, speech, set = {}, adds = [], actors = [], say = '', caption = '' }) {
  return [heading.trim() && '# ' + heading.trim().replace(/\s*\n\s*/g, ' '), visual.trim(), voice && `[voice: ${voice}]`, writeOptions(set) && `[set: ${writeOptions(set)}]`, ...actors.map(a => `[actor: ${a.name}${writeOptions(a.set) ? ` | ${writeOptions(a.set)}` : ''}]`), say && `[say: ${say}]`, ...adds.map(a => `[add: ${a.raw}${writeOptions(a.set) ? ` | ${writeOptions(a.set)}` : ''}]`), caption.trim() && `[caption: ${caption.trim().replace(/\s*\n\s*/g, ' ')}]`, speech.replace(/\n\s*\n+/g, '\n').trim()].filter(Boolean).join('\n');
}

export function parseScript(source) {
  const scenes = [], problems = [];
  toBlocks(source).forEach((block, index) => {
    const s = { block: index, heading: '', visual: null, visualText: '', voice: '', speech: '', speechText: '', set: {}, adds: [], actors: [], say: '', caption: '' }, tags = [], talk = [], bullets = [];
    for (let line of block.split('\n')) {
      line = line.trim();
      if (!line) continue;
      const tag = line.match(/^\[\s*([a-z]+)\s*:\s*(.*?)\s*\]$/i);
      if (tag) {
        const type = tag[1].toLowerCase();
        if (type === 'voice') s.voice = tag[2].toLowerCase();
        else if (type === 'caption') s.caption = tag[2];
        else if (type === 'say') s.say = tag[2];
        else if (type === 'actor') { const [name, rest = ''] = tag[2].split('|').map(x => x.trim()), r = readActor(rest); if (name) s.actors.push({ name, set: r.set }); else problems.push(`Scene ${index + 1}: [actor: …] needs a name.`); if (r.bad.length) problems.push(`Scene ${index + 1}: “${r.bad.join(', ')}” is not something ${name || 'an actor'} can do.`); }
        else if (type === 'set') { const r = readOptions(tag[2], []); Object.assign(s.set, r.set); if (r.bad.length) problems.push(`Scene ${index + 1}: “${r.bad.join(', ')}” is not a setting.`); }
        else if (type === 'add') { const cut = tag[2].lastIndexOf('|'), raw = (cut < 0 ? tag[2] : tag[2].slice(0, cut)).trim(), r = readOptions(cut < 0 ? '' : tag[2].slice(cut + 1), []); if (raw) s.adds.push({ raw, ...item(raw), set: r.set }); else problems.push(`Scene ${index + 1}: [add: …] needs something to add.`); }
        else if (VISUALS.includes(type)) {
          const v = parseVisual(type, tag[2]), why = complaint(type, v);
          if (why) problems.push(`Scene ${index + 1}: ${why}`);
          if (s.visual) problems.push(`Scene ${index + 1}: only one drawing per scene, so the last one is used.`);
          if (v.items.length) s.visual = v;
          tags.push(line);
        } else { const near = nearest(type); problems.push(`Scene ${index + 1}: “${tag[1]}” is not a drawing.${near ? ` Did you mean “${near}”?` : ` Use one of: ${VISUALS.join(', ')}.`}`); tags.push(line); }
      } else if (/^\[\s*[a-z]+\s*:/i.test(line)) {
        problems.push(`Scene ${index + 1}: close the tag with ] at the end of the line.`); tags.push(line);
      } else if (line.startsWith('#')) s.heading = line.replace(/^#+\s*/, '');
      else if (/^[-•*]\s+/.test(line)) { bullets.push(item(line.replace(/^[-•*]\s+/, ''))); tags.push(line); }
      else talk.push(line);
    }
    if (bullets.length && !s.visual) s.visual = { type: 'list', items: bullets };
    s.speech = talk.join(' '); s.speechText = talk.join('\n'); s.visualText = tags.join('\n');
    scenes.push(s);
  });
  return { scenes, problems };
}

// ---------- word timing ----------
const clean = w => w.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
export const tokens = text => text.split(/\s+/).filter(Boolean);
// spoken weight of a word: letters, with extra room after punctuation
const weight = w => Math.max(1, [...clean(w)].filter(c => !/\p{M}/u.test(c)).length + .6) + (/\d|[০-৯]/.test(w) ? clean(w).length * 1.5 : 0);

export const guessSeconds = text => tokens(text).reduce((a, w) => a + weight(w) * .085 + (/[।.!?]$/.test(w) ? .35 : /[,;:]$/.test(w) ? .15 : 0), .2);

// Spread words over the parts of the recording that contain sound.
export function spreadWords(text, spans) {
  const list = tokens(text), total = list.reduce((a, w) => a + weight(w), 0);
  const voiced = spans.reduce((a, [x, y]) => a + y - x, 0);
  const at = q => { for (const [x, y] of spans) { if (q <= y - x + 1e-9) return x + q; q -= y - x; } return spans.at(-1)?.[1] ?? 0; };
  let sum = 0;
  return list.map(w => { const a = at(sum / total * voiced + 1e-6); sum += weight(w); return { text: w, start: a, end: Math.max(a + .04, at(sum / total * voiced)) }; });
}
// Match exact timings from the voice engine to the words as written.
// `say` holds how each written word is really spoken, when the person corrected its pronunciation.
export function alignWords(text, spoken, spans, say) {
  if (say) {
    const units = say.flatMap((s, i) => tokens(s).map(t => [t, i])), timed = alignWords(units.map(u => u[0]).join(' '), spoken, spans);
    return tokens(text).map((t, i) => { const mine = timed.filter((_, k) => units[k][1] === i); return { text: t, start: mine[0]?.start ?? 0, end: mine.at(-1)?.end ?? 0 }; });
  }
  const list = tokens(text).map(t => ({ text: t, key: clean(t), start: null, end: null }));
  let p = 0, hits = 0;
  for (const [w, a, b] of spoken) {
    const key = clean(w);
    if (!key) continue;
    for (let k = p; k < Math.min(list.length, p + 5); k++) {
      if (list[k].start !== null && list[k + 1]?.key === key) continue; // a word said twice ("মা! মা!") belongs to the next one
      if (list[k].key && (list[k].key.includes(key) || key.includes(list[k].key))) {
        list[k].start ??= a; list[k].end = b; p = k; hits++; break;
      }
    }
  }
  if (hits < list.length * .5) return spreadWords(text, spans);
  for (let i = 0; i < list.length; i++) if (list[i].start === null) {
    let j = i; while (j < list.length && list[j].start === null) j++;
    const a = i ? list[i - 1].end : 0, b = j < list.length ? list[j].start : a + .3 * (j - i);
    for (let k = i; k < j; k++) { list[k].start = a + (b - a) * (k - i) / (j - i); list[k].end = a + (b - a) * (k - i + 1) / (j - i); }
  }
  return list.map(({ text, start, end }) => ({ text, start, end }));
}

// When should each drawn item appear? On the word that names it.
export function revealTimes(visual, words, duration) {
  if (!visual) return [];
  const n = visual.items.length, out = Array(n).fill(null);
  if (visual.type === 'shots') return visual.items.map((it, i) => i ? Math.max(.1, (words[Math.min(it.word, words.length - 1)]?.start ?? duration * i / n) - .12) : 0);
  if (visual.type === 'image' || visual.type === 'text') return out.fill(.25);
  let from = 0;
  const names = visual.items.map(it => tokens(it.text).map(clean).filter(Boolean));
  names.forEach((keys, i) => {
    for (const key of keys.slice(0, 3)) {
      const stem = key.slice(0, Math.max(3, Math.ceil(key.length * .7)));
      if (key.length < 2) continue;
      const k = words.findIndex((w, j) => j >= from && clean(w.text).startsWith(stem));
      if (k >= 0) { out[i] = Math.max(.15, words[k].start - .12); from = k + 1; break; }
    }
  });
  if (visual.type === 'number' && out[0] === null) {
    const k = words.findIndex(w => clean(w.text).startsWith(clean(visual.items[0].raw)));
    out[0] = k >= 0 ? Math.max(.15, words[k].start - .12) : .4;
  }
  for (let i = 0; i < n; i++) if (out[i] === null) {
    let j = i; while (j < n && out[j] === null) j++;
    const a = i ? out[i - 1] : 0, b = j < n ? out[j] : duration * .85;
    for (let k = i; k < j; k++) out[k] = i || j < n ? a + (b - a) * (k - i + 1) / (j - i + 1) : .3 + (duration * .7) * k / n;
  }
  return out;
}

export function captionLines(words, max) {
  const size = w => [...w.text].filter(c => !/\p{M}/u.test(c)).length + 1, lines = [];
  const flush = part => { // cut a sentence into lines of about equal length, so no word is left alone
    const total = part.reduce((a, w) => a + size(w), 0), n = Math.ceil(total / max);
    let sum = 0, k = 0; const cut = Array.from({ length: n }, () => []);
    for (const w of part) { while (k < n - 1 && cut[k].length && sum + size(w) / 2 > total * (k + 1) / n) k++; cut[k].push(w); sum += size(w); }
    lines.push(...cut.filter(l => l.length));
  };
  let part = [];
  for (const w of words) { part.push(w); if (/[।.!?]["”']?$/.test(w.text)) { flush(part); part = []; } }
  if (part.length) flush(part);
  // a quotation that goes on over several lines would leave one lonely mark in each: such a mark is not shown
  const whole = l => { const t = l.map(w => w.text).join(' '); if ((t.match(/["“”]/g) || []).length % 2 === 0) return l; return l.map(w => ({ ...w, text: w.text.replace(/["“”]/g, '') || w.text })); };
  return lines.map(whole).map(words => ({ words, start: words[0].start, end: words.at(-1).end }));
}

// Words the person wants said differently: [['CSE', 'সি এস ই'], ...]. Punctuation and Bangla endings are kept.
export function pronounce(text, list = []) {
  const map = list.filter(([a, b]) => a && b).map(([a, b]) => [a.trim().normalize('NFC').toLowerCase(), b.trim()]);
  return tokens(text).map(t => {
    const m = t.normalize('NFC').match(/^([^\p{L}\p{N}]*)([\s\S]*?)([^\p{L}\p{M}\p{N}]*)$/u), w = m[2].toLowerCase();
    for (const [a, b] of map) { if (w === a) return m[1] + b + m[3]; const rest = w.slice(a.length); if (w.startsWith(a) && /^-?(র|ের|এর|কে|টি|টা|তে|এ|গুলো|ও|ই)$/.test(rest)) return m[1] + b + m[2].slice(a.length).replace(/^-/, '') + m[3]; }
    return t;
  });
}
