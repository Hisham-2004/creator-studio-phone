// The storyboard planner. It reads the script and decides what is shown: drawing, people, place, camera, change of scene and sound.
// The words that are spoken are never changed. An AI plan, when the person asks for one, goes through the same checks.
import { parseScript, parseVisual, toBlocks, fromBlocks, writeBlock, tokens, guessSeconds, toNumber, VISUALS, OPTIONS, ACTOR } from './script.js';
import { understand } from './suggest.js';
import { PLACES } from './places.js';
import { ART } from './art.js';
import { castMember, newCharacter } from './actor.js';
import { THEMES } from './themes.js';

const norm = w => w.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
const ENDS = /^(র|ের|এর|য়ের|কে|ে|য়|তে|টি|টা|টির|টার|টিকে|গুলো|রা|দের|ও|ই|েও|েই|s|es)?$/;
const said = (word, name) => word === name || word.startsWith(name) && ENDS.test(word.slice(name.length));
const any = (list, names) => names.find(n => { const p = n.split(' '); return list.some((w, i) => p.every((x, k) => list[i + k] !== undefined && (k === p.length - 1 ? said(list[i + k], x) : list[i + k] === x))); });

// ---------- cutting plain writing into scenes ----------
const sentencesOf = s => (s.match(/[^।॥.!?\n]+(?:[.](?=\d)[^।॥.!?\n]*)*[।॥.!?]*["”’']?|\n/g) || []).map(x => x.trim()).filter(Boolean);
const FRESH = /^(এরপর|তারপর|অন্যদিকে|এবার|এখন|কিন্তু|সবশেষে|শেষে|একদিন|পরদিন|প্রথমে|দ্বিতীয়ত|তৃতীয়ত|next|then|now|however|but|finally|one day|first|second|third|meanwhile|on the other hand|in conclusion)(?=[\s,])/i;
export const isPlain = source => { const b = toBlocks(source); return b.length > 0 && !/^\s*(#|\[|[-•*]\s)/m.test(source) && b.some(x => sentencesOf(x).length > 3); };
export function cut(source) {
  if (!isPlain(source)) return source;
  return fromBlocks(toBlocks(source).flatMap(block => {
    const out = []; let now = [];
    const size = () => now.join(' ').length;
    for (const s of sentencesOf(block)) { if (now.length && (size() + s.length > 170 || now.length >= 3 || FRESH.test(s) || /\?$/.test(now.at(-1)))) { out.push(now.join(' ')); now = []; } now.push(s); }
    if (now.length) { if (out.length && size() < 25) out.push(out.pop() + ' ' + now.join(' ')); else out.push(now.join(' ')); }
    return out;
  }));
}

// ---------- who, where, what ----------
const ROLES = { কৃষক: { clothes: 'tshirt', shirt: '#7FA843' }, শিক্ষক: { clothes: 'shirt', glasses: true, shirt: '#2F7DB8' }, শিক্ষিকা: { hair: 'bun', clothes: 'saree', shirt: '#8A5BE0', eyes: 'lashes' }, ডাক্তার: { clothes: 'coat', shirt: '#5AB6E8', glasses: true }, বিজ্ঞানী: { clothes: 'coat', shirt: '#2A3B6E', glasses: true, hair: 'curly' }, রাজা: { clothes: 'panjabi', shirt: '#A3202B', facial: 'beard' }, রানি: { hair: 'long', clothes: 'saree', shirt: '#A3202B', extra: 'earrings', eyes: 'lashes' }, ছাত্র: { clothes: 'shirt', shirt: '#F1F3F5' }, ছাত্রী: { hair: 'long', clothes: 'shirt', shirt: '#5AB6E8', eyes: 'lashes' }, দোকানদার: { clothes: 'panjabi' }, জেলে: { clothes: 'tshirt', shirt: '#3B95D6' }, পুলিশ: { clothes: 'shirt', shirt: '#33507A' }, ছেলে: null, মেয়ে: null, শিশু: null, বাচ্চা: null, মা: null, বাবা: null, দাদা: { facial: 'beard', hair: 'tupi' }, দাদি: { hair: 'bun', hairColor: '#C9CDD2', clothes: 'saree' }, বন্ধু: null, farmer: 'কৃষক', teacher: 'শিক্ষক', doctor: 'ডাক্তার', scientist: 'বিজ্ঞানী', king: 'রাজা', queen: 'রানি', student: 'ছাত্র', police: 'পুলিশ', boy: null, girl: null, mother: null, father: null, child: null };
for (const k of Object.keys(ROLES)) { const n = k.normalize('NFC'); if (n !== k) { ROLES[n] = ROLES[k]; delete ROLES[k]; } }
const KID_ROLE = /^(ছেলে|মেয়ে|শিশু|বাচ্চা|boy|girl|child)$/u;
export function roleCharacter(name) {
  const n = name.normalize('NFC').trim(), key = n.toLowerCase(); let r = ROLES[key]; if (typeof r === 'string') r = ROLES[r.normalize('NFC')];
  const c = newCharacter(n); if (r) Object.assign(c.look, r); if (KID_ROLE.test(key)) c.build = 'child'; return c;
}
const DOES = [['run', ['দৌড়ায়', 'দৌড়াচ্ছে', 'দৌড়ে', 'দৌড়', 'ছুটে', 'ছুটছে', 'runs', 'running', 'ran']], ['walk', ['হাঁটে', 'হাঁটছে', 'হেঁটে', 'হাঁটতে', 'যাচ্ছে', 'যাচ্ছিল', 'গেল', 'এল', 'এলো', 'walks', 'walking', 'walked', 'goes', 'went', 'came']], ['jump', ['লাফ', 'লাফায়', 'লাফিয়ে', 'jumps', 'jumped', 'jumping']], ['sit', ['বসে', 'বসল', 'বসেছে', 'বসলো', 'sits', 'sat', 'sitting']], ['dance', ['নাচে', 'নাচছে', 'dances', 'dancing']], ['carry', ['বহন', 'বয়ে', 'carries', 'carrying', 'carried']], ['think', ['ভাবে', 'ভাবছে', 'ভাবল', 'ভাবলো', 'চিন্তা', 'thinks', 'thought', 'wonders', 'wondered']], ['sad', ['কাঁদে', 'কাঁদছে', 'কাঁদল', 'মন খারাপ', 'cries', 'cried', 'crying']], ['cheer', ['জিতল', 'জিতলো', 'আনন্দে', 'উল্লাস', 'won', 'cheers', 'celebrates']], ['react', ['চমকে', 'ভয়', 'ভয়ে', 'অবাক', 'scared', 'surprised', 'shocked']], ['wave', ['হাত নাড়ে', 'বিদায়', 'স্বাগত', 'waves', 'waved', 'goodbye', 'welcome']], ['point', ['দেখাল', 'দেখালো', 'দেখায়', 'shows', 'showed', 'points']], ['talk', ['বলল', 'বললো', 'বলেন', 'বললেন', 'বলে', 'says', 'said', 'asks', 'asked', 'explains']]].map(([k, w]) => [k, w.map(x => x.normalize('NFC'))]);
const FEELS = [['laughing', ['হাসে', 'হাসছে', 'হাসল', 'হেসে', 'laughs', 'laughed']], ['happy', ['খুশি', 'আনন্দ', 'আনন্দে', 'সুখী', 'ভালোবাসে', 'happy', 'glad', 'joy']], ['sad', ['দুঃখ', 'দুঃখী', 'কষ্ট', 'কাঁদে', 'কাঁদল', 'মন খারাপ', 'sad', 'unhappy']], ['angry', ['রাগ', 'রেগে', 'রাগী', 'angry', 'furious']], ['surprised', ['অবাক', 'চমকে', 'আশ্চর্য', 'surprised', 'amazed']], ['confused', ['বুঝতে পারছে না', 'বুঝল না', 'দ্বিধা', 'confused', 'puzzled']], ['thinking', ['ভাবে', 'ভাবছে', 'ভাবল', 'চিন্তা', 'thinks', 'thought']]].map(([k, w]) => [k, w.map(x => x.normalize('NFC'))]);
const placeWords = Object.entries(PLACES).flatMap(([k, p]) => p.words.split(' ').map(w => [w.normalize('NFC'), k]));
const NIGHT = ['রাতে', 'রাত', 'night'], DUSK = ['সন্ধ্যায়', 'সন্ধ্যা', 'বিকেলে', 'evening', 'sunset'], WET = ['বৃষ্টিতে', 'বৃষ্টির দিনে', 'rainy'];

function people(text, words, cast) {
  const out = [], add = n => { n = n.normalize('NFC'); if (n && !out.some(o => o.toLowerCase() === n.toLowerCase())) out.push(n); };
  for (const c of cast) if (words.some(w => said(w, norm(c.name)))) add(c.name);
  // “রিনা নামে এক …”, “named Rina”, “রহিম বলল”
  for (const m of text.matchAll(/([\p{L}\p{M}]{2,20})\s+নামে(?:র)?\s+এক/gu)) add(m[1]); for (const m of text.matchAll(/\bnamed\s+([A-Z][a-z]{1,20})/g)) add(m[1]);
  // “গাছ আমাদের পরম বন্ধু” is not a person
  const figure = /(?:আমাদের|মানুষের|পরিবেশের|প্রকৃতির|পরম)\s+(?:\S+\s+)?বন্ধু|\b(?:our|man's|best)\s+(?:\w+\s+)?friends?\b/u.test(text.normalize('NFC'));
  for (const w of words) for (const r of Object.keys(ROLES)) if (said(w, r) && !(figure && /^(?:বন্ধু|friend)$/.test(r)) && !(r === 'মা' && w !== 'মা' && !/^মা(য়ের|কে|র)$/.test(w))) add(r);
  // the same person named twice (“রিনা নামে এক মেয়ে”) is one character
  const named = [...text.matchAll(/নামে(?:র)?\s+এক(?:টি|জন)?\s+((?:[\p{L}\p{M}]+\s*){1,3})/gu)].flatMap(m => m[1].split(/\s+/).map(norm)).filter(Boolean); return out.filter(n => !named.some(x => said(x, n))).slice(0, 3);
}

// ---------- the plan ----------
// What the person wrote about their video: a title, the things to draw when a scene names nothing, and where it takes place.
export function readAbout(about) {
  const text = (about || '').replace(/[[\]#|]/g, ' ').replace(/[ \t]+/g, ' ').trim(); if (!text) return { title: '', art: [], place: '' };
  const first = sentencesOf(text)[0] || '', words = text.split(/\s+/).map(norm).filter(Boolean), hit = words.map(w => placeWords.find(([n]) => said(w, n))).find(Boolean), seen = new Set(), art = [];
  for (const w of text.split(/\s+/)) { const o = understand(w).options.find(o => o.tag.startsWith('[art:')); if (o && !seen.has(o.tag)) { seen.add(o.tag); art.push(o.tag); } }
  return { title: [...first].length <= 60 ? first.replace(/[।.]$/, '').trim() : '', art, place: hit ? hit[1] : '' };
}
export function planScript(source, { cast = [], theme = 'rickshaw', look = {}, about = '' } = {}) {
  const topic = readAbout(about); let spare = 0, bare = 0;
  const { scenes } = parseScript(source), known = [...cast], added = [], T = THEMES[theme] || THEMES.rickshaw, plan = [], used = []; let place = '', placeAge = 9, lastCam = '', lastGo = '';
  scenes.forEach((s, i) => {
    const text = s.speech, words = text.split(/\s+/).map(norm).filter(Boolean), u = understand(text), why = [], last = i === scenes.length - 1, tellsStory = words.length > 1;
    // where
    let here = s.set.place || ''; if (!here && tellsStory) { const hit = words.map(w => placeWords.find(([n]) => said(w, n))).find(Boolean); if (hit) { here = hit[1]; why.push(`“${hit[0]}” sets the place`); } else if (i === 0 && topic.place) { here = topic.place; why.push('Your description sets the place'); } }
    // who
    let actors = s.actors.map(a => ({ ...a, set: { ...a.set } })), who = actors.length ? [] : people(text, words, known), action = DOES.find(([, w]) => any(words, w))?.[0], feel = FEELS.find(([, w]) => any(words, w))?.[0];
    const story = who.length && (action || feel || here || known.some(c => who.includes(c.name)));
    if (story) {
      for (const n of who) if (!known.some(c => c.name.toLowerCase() === n.toLowerCase())) { const c = roleCharacter(n); known.push(c); added.push(c); }
      actors = who.map((name, k) => { const x = who.length === 1 ? (u.best && !here ? 24 : 0) : [-22, 22, 0][k], set = { x }; if (action && k === 0) { if (['walk', 'run', 'carry'].includes(action)) { set.do = action; set.from = -62; } else set.do = action; } else set.do = who.length > 1 && k ? 'stand' : 'stand'; if (who.length > 1) set.look = x < 0 ? 'right' : 'left'; if (feel) set.face = feel; return { name, set }; });
      why.push(`${who.join(', ')} ${action ? `can act this out (${action})` : 'is in this scene'}`);
    }
    if (here) { place = here; placeAge = 0; } else if (actors.length && place && ++placeAge <= 2) here = place;
    // what is drawn: the writer's own drawing always stays
    let visual = s.visualText, type = s.visual?.type || '';
    if (!visual) { const run = used.slice(-2), ok = o => { const v = parseScript(o.tag).scenes[0]?.visual; return v && !(run.length === 2 && run.every(x => x === v.type)) && !(actors.length && (v.type === 'show' && v.items.every(q => q.art === 'person') || ['question', 'highlight'].includes(v.style) && here)); }, pick = u.options.find(ok); if (pick) { visual = pick.tag; type = parseScript(pick.tag).scenes[0].visual.type; why.push(pick.why); } }
    // nothing in the words can be drawn: show what the description is about, but not in every such scene
    if (!visual && !actors.length && topic.art.length && text && bare++ % 2 === 0) { visual = topic.art[spare++ % topic.art.length]; type = 'show'; why.push('From your description'); }
    used.push(type || (actors.length ? 'actors' : 'words'));
    const setOf = s.set, moving = actors.some(a => a.set.from !== undefined);
    // how the camera moves: with a reason, and not the same twice running
    let camera = setOf.cam || ''; if (!camera) { const wish = moving ? ['follow', 'drift'] : u.kind === 'Question' ? ['in', 'drift'] : ['flow', 'cycle', 'compare', 'show', 'bar', 'list'].includes(type) ? ['focus', 'in'] : u.kind === 'Conclusion' || last ? ['out', 'drift'] : here ? ['drift', 'right', 'in'] : ['in', 'drift', 'none']; camera = wish.find(c => c !== lastCam) || wish[0]; } lastCam = camera;
    let transition = i ? setOf.go || '' : ''; if (i && !transition) { const own = T.go === 'none' ? 'fade' : T.go, wish = here && here === plan[i - 1].place ? ['fade'] : last ? ['circle', 'fade'] : here ? ['wipe', 'push', own] : [own, 'fade', 'push', 'zoom']; transition = wish.find(g => g !== lastGo) || wish[0]; } lastGo = transition;
    const sound = setOf.sound || (s.visual?.style === 'highlight' || /^\[highlight/.test(visual) ? 'ding' : ['number', 'trend'].includes(type) ? 'rise' : type === 'show' && i % 2 && /^\[(show|art)/.test(visual) ? 'pop' : '');
    const heading = s.heading || (i === 0 && topic.title && !s.set.take ? topic.title : '') || (i === 0 && !visual && !actors.length ? shortHeading(text) : '');
    plan.push({ scene_id: i + 1, heading, narration: text, kind: u.kind, visual, place: here, when: setOf.when || (any(words, NIGHT) ? 'night' : any(words, DUSK) ? 'evening' : any(words, WET) ? 'rain' : ''), actors, say: s.say || (actors.length && action === 'talk' ? actors[0].name : ''), camera, transition, mood: setOf.face || feel || '', sound, caption: s.caption, picture: '', estimated_duration: Math.round((guessSeconds(text) + 1) * 10) / 10, why });
  });
  return { plan, cast: added, by: 'rules' };
}
const shortHeading = text => { const first = sentencesOf(text)[0] || ''; return [...first].length <= 42 ? first.replace(/[।.]$/, '') : ''; };

// Turns a plan into script. Whatever the writer set by hand and the plan leaves alone is kept.
export function writePlan(source, plan) {
  const blocks = toBlocks(source), { scenes } = parseScript(source);
  plan.forEach((p, i) => { const s = scenes[i]; if (!s) return;
    const set = { ...s.set, place: p.place || s.set.place, when: p.place ? p.when : s.set.when, cam: p.camera && p.camera !== 'none' ? p.camera : s.set.cam, go: p.transition && p.transition !== 'none' ? p.transition : s.set.go, sound: p.sound && p.sound !== 'none' ? p.sound : s.set.sound, face: p.mood && !p.actors.length ? p.mood : s.set.face }; for (const k of Object.keys(set)) if (!set[k]) delete set[k];
    blocks[i] = writeBlock({ heading: p.heading, visual: p.visual, voice: s.voice, speech: s.speechText, set, adds: s.adds, actors: p.actors, say: p.say, caption: s.caption }) || blocks[i]; });
  return fromBlocks(blocks);
}

// ---------- checking an AI plan ----------
const digits = s => (s.match(/[\d০-৯][\d০-৯,]*(?:\.[\d০-৯]+)?/g) || []).map(toNumber);
const fromNarration = (label, words) => { const w = label.split(/\s+/).map(norm).filter(x => x.length > 1); if (!w.length) return true; const hit = w.filter(x => words.some(y => y === x || y.length > 2 && x.length > 2 && (y.startsWith(x.slice(0, Math.max(3, Math.ceil(x.length * .7)))) || x.startsWith(y.slice(0, Math.max(3, Math.ceil(y.length * .7))))))).length; return hit >= w.length / 2; };
export function vocabulary() { return { drawings: Object.keys(ART), places: Object.keys(PLACES), do: ACTOR.do, face: OPTIONS.face, camera: OPTIONS.cam, transition: OPTIONS.go, mood: OPTIONS.face, sound: OPTIONS.sound }; }
export function checkPlan(raw, base, cast = []) {
  const notes = [], list = Array.isArray(raw?.scenes) ? raw.scenes : [], byId = new Map(list.filter(x => x && typeof x === 'object').map(x => [Number(x.scene_id), x])), added = [], known = [...cast, ...base.cast];
  const oneOf = (v, l) => typeof v === 'string' && l.includes(v.trim().toLowerCase()) ? v.trim().toLowerCase() : '';
  const plan = base.plan.map((b, i) => {
    const a = byId.get(i + 1) || (list.some(x => x?.scene_id !== undefined) || list.length !== base.plan.length ? null : list[i]); if (!a) { notes.push(`Scene ${i + 1}: the AI left it out, so the built-in plan is used.`); return b; }
    const words = b.narration.split(/\s+/).map(norm).filter(Boolean), nums = digits(b.narration), p = { ...b, why: ['Chosen by AI'] };
    const h = typeof a.heading === 'string' ? a.heading.replace(/[\n[\]#]/g, ' ').trim().slice(0, 80) : ''; if (h && !b.heading) { if (fromNarration(h, words) && digits(h).every(n => nums.includes(n))) p.heading = h; else notes.push(`Scene ${i + 1}: a heading that was not in your words was left out.`); }
    // the writer's own drawing always stays; anything new must be readable and true to the narration
    let v = typeof a.visual === 'string' ? a.visual.trim().replace(/\s*\n\s*/g, ' ').slice(0, 600) : '';
    if (v && b.visual !== '' && !b.why.length) v = b.visual;
    else if (v) { const r = parseScript(v + '\nx'), q = r.scenes[0]?.visual, name = v.match(/^\[\s*([a-z]+)/i)?.[1].toLowerCase(), labels = q ? q.items.flatMap(z => [z.text, ...(z.points || [])]).filter(Boolean) : [];
      const why = !q || r.problems.length || !VISUALS.includes(name) || name === 'image' || r.scenes.length !== 1 ? 'could not be drawn' : q.items.some(z => z.art && !ART[z.art]) ? 'used a drawing that does not exist' : digits(v.replace(/:[a-z]+:/g, '')).some(n => !nums.includes(n)) ? 'used a number that is not in your words' : !labels.every(l => fromNarration(l, words)) ? 'said something that is not in your words' : '';
      if (why) { notes.push(`Scene ${i + 1}: the AI’s drawing ${why}, so the built-in choice is used.`); v = b.visual; } }
    p.visual = v; p.place = oneOf(a.place, Object.keys(PLACES)) || (a.place ? b.place : ''); p.camera = oneOf(a.camera, OPTIONS.cam) || b.camera; p.transition = i ? oneOf(a.transition, OPTIONS.go) || b.transition : ''; p.mood = oneOf(a.mood, OPTIONS.face); p.sound = oneOf(a.sound, OPTIONS.sound);
    if (Array.isArray(a.actors)) p.actors = a.actors.slice(0, 3).filter(x => x && typeof x.name === 'string' && x.name.trim()).map((x, k, l) => { const name = x.name.replace(/[|[\]\n;]/g, ' ').trim().slice(0, 40), act = oneOf(x.do, ACTOR.do) || 'stand', set = { x: l.length === 1 ? (v ? 24 : 0) : [-22, 22, 0][k], do: act }; if (['walk', 'run', 'carry'].includes(act)) set.from = -62; const f = oneOf(x.face, OPTIONS.face); if (f) set.face = f; if (l.length > 1) set.look = set.x < 0 ? 'right' : 'left'; if (!known.some(c => c.name.toLowerCase() === name.toLowerCase())) { const c = roleCharacter(name); known.push(c); added.push(c); } return { name, set }; });
    p.say = p.actors.some(q => q.name === b.say) ? b.say : ''; p.picture = typeof a.picture === 'string' ? a.picture.replace(/\s+/g, ' ').slice(0, 500) : ''; return p;
  });
  const names = new Set(plan.flatMap(p => p.actors.map(a => a.name.toLowerCase())));
  return { plan, cast: [...base.cast, ...added].filter(c => names.has(c.name.toLowerCase())), by: 'ai', notes, topic: String(raw?.topic || '').slice(0, 200), message: String(raw?.message || '').slice(0, 300) };
}
export { castMember, tokens, parseVisual };
