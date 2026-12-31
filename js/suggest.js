// Reads what a scene says and proposes drawings. It works by plain rules on this device, so it can say why,
// and it stays silent when nothing fits. It never invents numbers.
import { artFor } from './art.js';
import { toNumber } from './script.js';
const has = (s, list) => list.some(w => new RegExp(`(^|[^\\p{L}\\p{M}])(${w})(?![\\p{L}\\p{M}])`, 'iu').test(s));
const strip = w => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{M}\p{N}%]+$/gu, '');
const sentences = s => (s.match(/[^।.!?]+(?:[.](?=\d)[^।.!?]*)*[।.!?]*/g) || []).map(x => x.trim()).filter(Boolean);
const brief = (s, n = 6) => strip(s.split(/\s+/).slice(0, n).join(' '));
const safe = s => s.replace(/[[\]|;>=:]/g, ' ').replace(/\s+/g, ' ').trim();
const NUMBER = /[০-৯\d][০-৯\d,]*(?:\.[০-৯\d]+)?/;

const UP = ['বৃদ্ধি', 'বাড়ছে', 'বাড়ে', 'বাড়বে', 'বেড়েছে', 'বেড়ে', 'increas(?:e|es|ed|ing)', 'grow(?:s|n|ing)?', 'grew', 'ris(?:e|es|ing)'], DOWN = ['হ্রাস', 'কমছে', 'কমে', 'কমবে', 'কমেছে', 'decreas(?:e|es|ed|ing)', 'fall(?:s|ing)?', 'shrink(?:s|ing)?', 'declin(?:e|es|ed|ing)'];
export function understand(speech) {
  const text = speech.trim(), list = sentences(text), low = text.toLowerCase(), arts = [], out = [];
  for (const w of text.split(/\s+/)) { const a = artFor(w); if (a && !arts.some(x => x.art === a.art)) arts.push(a); }
  const mark = a => `:${a.art}: ${a.word}`, add = (tag, why, sure = true) => { if (!out.some(o => o.tag === tag)) out.push({ tag, why, sure }); };
  let kind = 'Explanation';
  const isQuestion = list.length && /\?$/.test(list[0]) && list.length <= 2, compare = has(low, ['তুলনায়', 'অন্যদিকে', 'পার্থক্য', 'বনাম', 'whereas', 'compared', 'versus', 'difference', 'unlike']);
  const order = has(low, ['প্রথমে', 'first']) && has(low, ['এরপর', 'তারপর', 'পরে', 'শেষে', 'then', 'next', 'finally']);
  const ends = has(low, ['সবশেষে', 'অতএব', 'মনে রাখ(?:ুন|বেন|ো|তে)', 'সংক্ষেপে', 'মূল কথা', 'in short', 'therefore', 'remember', 'in conclusion']);

  // something going round something else
  if (has(low, ['চারদিকে', 'চারপাশে', 'orbits?', 'revolves?', 'goes around', 'travels around']) && arts.length >= 2) { kind = 'Movement'; add(`[orbit: ${mark(arts[0])} > ${mark(arts[1])}]`, 'One thing goes around another'); }
  // numbers that are really in the text
  const parts = [];
  for (const s of list) { const ws = s.split(/\s+/); ws.forEach((w, i) => { const m = w.match(NUMBER); if (!m) return; const next = strip(ws[i + 1] || ''), pct = /%/.test(w) || /^(শতাংশ|ভাগ|percent)/i.test(next); const before = ws.slice(Math.max(0, i - 3), i).map(strip).filter(x => x && !/^(প্রায়|মাত্র|এর|মধ্যে|about|only|nearly|is|are|the|of)$/i.test(x)); parts.push({ n: m[0], v: toNumber(m[0]), pct, next, label: before.slice(-2).join(' '), s }); }); }
  const pct = parts.filter(p => p.pct && p.label);
  if (pct.length >= 2) { kind = 'Data'; add(`[chart: ${pct.slice(0, 5).map(p => `${safe(p.label)} = ${p.n}%`).join('; ')}]`, 'Several percentages to compare'); }
  else if (parts.length) {
    const p = parts[0], year = p.v >= 1000 && p.v <= 2100 && !/,/.test(p.n) && /^(সাল|সন|খ্রি)/.test(p.next) || /\b(in|since)\s+(1\d|20)\d\d\b/i.test(p.s);
    if (year) { kind = 'Date'; add(`[big: ${p.n}]`, 'An important year'); }
    else if (p.pct) { kind = 'Data'; add(`[number: ${p.n}% | ${safe(brief(p.s.replace(NUMBER, '').replace(/%|শতাংশ|percent|প্রায়|nearly|about/gi, ''), 5))}]`, 'A percentage worth showing big'); }
    else if (p.v >= 100) { kind = 'Data'; add(`[number: ${p.n} | ${safe(brief(p.s.replace(NUMBER, ''), 5))}]`, 'A number worth showing big'); }
  }
  // rising or falling, without made-up figures
  const up = has(low, [...UP]), down = has(low, [...DOWN]);
  if (up !== down) { const s = list.find(x => has(x.toLowerCase(), up ? UP : DOWN)) || text; if (kind === 'Explanation') kind = 'Change'; add(`[trend: ${up ? 'up' : 'down'} | ${arts[0] ? `:${arts[0].art}: ` : ''}${safe(brief(s, 2))}]`, up ? 'Something is growing' : 'Something is falling'); }
  if (compare && arts.length >= 2) { kind = 'Comparison'; add(`[compare: ${mark(arts[0])} | ${mark(arts.at(-1))}]`, 'Two things are compared'); }
  if (order) {
    kind = 'Steps in order'; const cut = list.filter(s => has(s.toLowerCase(), ['প্রথমে', 'এরপর', 'তারপর', 'পরে', 'শেষে', 'first', 'then', 'next', 'finally']));
    if (arts.length >= 3) add(`[steps: ${arts.slice(0, 5).map(mark).join(' > ')}]`, 'Steps in order');
    else if (cut.length >= 2) add(`[steps: ${cut.slice(0, 5).map(s => safe(brief(s.replace(/^\s*(প্রথমে|এরপর|তারপর|পরে|শেষে|first|then|next|finally),?\s*/i, ''), 3))).join(' > ')}]`, 'Steps in order');
  }
  if (isQuestion) { kind = 'Question'; const q = list[0]; if ([...q].length <= 70) add(`[question: ${safe(q)}]`, 'The scene opens with a question'); }
  if (ends && list.length) { kind = 'Conclusion'; const s = list.at(-1).replace(/^(সবশেষে|অতএব|মনে রাখবেন|মনে রাখো|সংক্ষেপে|মূল কথা|in short|therefore|remember|in conclusion)[,:]?\s*/i, ''); add(`[highlight: ${safe(brief(s, 7))}]`, 'The point to remember'); }
  const def = list[0]?.match(/^(.{2,40}?)\s+(হলো|হল|হচ্ছে|বলতে|মানে|is an?|means|is called)\s+(.+)/i);
  if (def && kind === 'Explanation') { kind = 'Definition'; const a = arts[0]; if (a) add(`[art: ${mark(a)}]`, 'Shows what is being defined'); add(`[highlight: ${safe(brief(def[1], 5))}]`, 'The word being defined'); }
  if (has(low, ['যেমন', 'উদাহরণ', 'for example', 'such as', 'like']) && kind === 'Explanation') kind = 'Example';
  // things that are named: show them, but do not claim an order between them
  if (arts.length === 1) add(`[art: ${mark(arts[0])}]`, `Mentions “${arts[0].word}”`); else if (arts.length >= 2) add(`[show: ${arts.slice(0, 4).map(mark).join(' + ')}]`, 'Shows the things that are named');
  return { kind, options: out.slice(0, 4), best: out[0] || null };
}
