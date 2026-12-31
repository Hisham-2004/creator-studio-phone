// How written words are said by the offline Bangla voice: numbers, years, signs, English words. The same rules as offline_voice.py; a test compares the two.
import { WORDS, ONES, ORDINALS, LETTERS, SIGNS } from './bangla-words.js';
const nfc = s => s.normalize('NFC'), ascii = s => s.replace(/[০-৯]/g, d => d.charCodeAt(0) - 0x9e6), own = (o, k) => Object.hasOwn(o, k) ? o[k] : undefined;
export function number(n) {
  if (n < 100) return ONES[n];
  for (const [size, name] of [[10000000, ' কোটি'], [100000, ' লাখ'], [1000, ' হাজার'], [100, 'শো']]) if (n >= size) return number(Math.floor(n / size)) + name + (n % size ? ' ' + number(n % size) : '');
}
export function sayNumber(raw, year = false) {
  const [whole, part] = ascii(raw).replaceAll(',', '').split('.'), n = +(whole || 0);
  const out = whole.length > 15 || (whole.length > 1 && whole[0] === '0') ? [...whole].map(c => ONES[+c]).join(' ') : year && n >= 1100 && n <= 1999 ? ONES[Math.floor(n / 100)] + 'শো' + (n % 100 ? ' ' + ONES[n % 100] : '') : number(n);
  return out + (part ? ' দশমিক ' + [...part].map(c => ONES[+c]).join(' ') : '');
}
const D = '0-9০-৯', B = '\\u0980-\\u09ff';
export function spoken(token, following = '') {
  let t = nfc(token); const core = t.replace(/^[^\p{L}\p{N}_]+|[^\p{L}\p{N}_\u0980-\u09ff]+$/gu, ''); if (own(ORDINALS, core)) return [ORDINALS[core], ''];
  const year = /^[^\p{L}\p{N}_]*(সাল|সন|খ্রি)/u.test(nfc(following));
  t = t.replace(new RegExp(`^([৳$])\\s*([${D},.]*[${D}])`), '$2 $1').replace(new RegExp(`(^|[^${D}])[-−](?=[${D}])`, 'g'), '$1 মাইনাস ').replace(new RegExp(`[${D}]+(?:,[${D}]+)*(?:\\.[${D}]+)?`, 'g'), m => ' ' + sayNumber(m, year));
  for (const [a, b] of Object.entries(SIGNS)) t = t.replaceAll(a, b);
  t = t.replace(/[A-Za-z]+/g, m => { const w = own(WORDS, m.toLowerCase()); return w && !(m === m.toUpperCase() && m.length < 3 && m !== 'AI') ? w : m; });
  t = t.replace(/(?<![\p{L}\p{N}_])[A-Z]{1,6}(?![\p{L}\p{N}_])/gu, m => [...m].map(c => LETTERS[c]).join(' '));
  const lost = (t.match(/[A-Za-z]+/g) || []).join(' ');
  t = t.replace(new RegExp(`(?<=[${B}])[-‐](?=[${B}])`, 'g'), /[A-Z]/.test(token) ? '' : ' ').replace(/[।॥]/g, ' ').replace(new RegExp(`[^${B}\\u200c ]`, 'g'), ' ').replace(/\s+/g, ' ').trim();
  return [t, lost];
}
const VOWELS = Object.fromEntries([...'\u09be\u09bf\u09c0\u09c1\u09c2\u09c3\u09c7\u09c8\u09cb\u09cc'].map((c, i) => [c, [...'আইঈউঊঋএঐওঔ'][i]]));
export const forModel = said => nfc(said).replace(/\u09af\u09bc([\u09be-\u09cc])/g, (_, c) => VOWELS[c] || c).replaceAll('\u09af\u09bc', 'এ').replaceAll('\u09a1\u09bc', '\u09dc').replaceAll('\u09a2\u09bc', '\u09dd');
export function phrases(text, bangla = true) {
  const list = text.split(/\s+/).filter(Boolean), out = [], lost = []; let now = [];
  list.forEach((tok, i) => {
    const [said, bad] = bangla ? spoken(tok, list[i + 1] || '') : [tok.replace(/[^\w\s'%$.,-]/g, '').replace(/^[.,-]+|[.,-]+$/g, ''), '']; if (bad) lost.push(bad); now.push([tok, said]);
    const end = tok.match(/([।॥.!?…]|[,;:—–])["'”’)\]]*$/), long = now.reduce((a, [, s]) => a + s.length, 0) > 150;
    if (end && /[,;:—–]/.test(end[1]) && !long && i < list.length - 1 && now.filter(x => x[1]).length < 4) return; // a word or two alone sounds slurred, so it is said together with what follows
    if (end || long || i === list.length - 1) { out.push([now, !end ? .12 : '।॥.!?…'.includes(end[1]) ? .34 : .17, end?.[1] === '?' ? '?' : ',']); now = []; }
  });
  return [out, lost];
}
// One scene, spoken. `generate(text, speed)` gives the raw samples of a phrase.
export async function speakPhrases(generate, text, { rate = 0, tone = 1, bangla = true, hz }) {
  const [parts, lost] = phrases(text, bangla), chunks = [new Float32Array(Math.floor(hz * .05))], words = []; let size = chunks[0].length;
  const add = a => { chunks.push(a); size += a.length; };
  for (const [tokens, pause, mark] of parts) {
    const said = tokens.map(([tok, s], i) => s && i < tokens.length - 1 && /[,;:—–]["'”’)\]]*$/.test(tok) ? s + ',' : s).filter(Boolean).join(' '), start = size / hz; let a = new Float32Array(0);
    if (said) {
      a = await generate(bangla ? ', ' + forModel(said) + mark : said + (mark === '?' ? '?' : '.'), Math.max(.5, 1 + rate / 100) / tone);
      if (tone !== 1) { const s = a, n = Math.floor((s.length - 1) / tone); a = new Float32Array(n); for (let i = 0; i < n; i++) { const q = i * tone, k = Math.floor(q); a[i] = s[k] + (s[k + 1] - s[k]) * (q - k); } }
      let top = 0; for (const v of a) top = Math.max(top, Math.abs(v)); let x = -1, y = -1; for (let i = 0; i < a.length; i += 64) if (Math.abs(a[i]) > top * .04) { if (x < 0) x = i; y = i; }
      if (x >= 0) { a = a.slice(Math.max(0, x - Math.floor(hz * .03)), y + Math.floor(hz * .07)); let e = 0; for (const v of a) e += v * v; const g = Math.min(.78 / top, .11 / Math.max(Math.sqrt(e / a.length), 1e-6)), fade = Math.floor(hz * .006); for (let i = 0; i < a.length; i++) a[i] *= g * Math.min(1, i / fade, (a.length - 1 - i) / fade); }
    }
    const weights = tokens.map(([, s]) => s.replace(/[\u0981-\u0983\u09bc-\u09cd\u200c ]/g, '').length + (s ? .6 : 0)), total = weights.reduce((p, q) => p + q, 0) || 1, long = a.length / hz; let run = 0;
    tokens.forEach(([tok], i) => { words.push([tok, start + long * run / total, start + long * (run + weights[i]) / total]); run += weights[i]; });
    add(a); add(new Float32Array(Math.floor(hz * pause / Math.max(.5, 1 + rate / 100))));
  }
  const sound = new Float32Array(size); let p = 0; for (const c of chunks) { sound.set(c, p); p += c.length; } return { sound, hz, words, lost };
}
