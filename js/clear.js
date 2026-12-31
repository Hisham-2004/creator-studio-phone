// Puts a cleaned recording and the original together so that the noise goes and no word does.
// The cleaner sometimes takes speech for noise, above all the first word or a very short one. Where the sound was clearly speech and came out much weaker, the original is used.
const KEEP = .12; // this much of the original always stays in
export function protect(x, c, hz) {
  const F = Math.round(hz * .05), n = Math.max(1, Math.floor(x.length / F)), a = new Float64Array(n), o = new Float64Array(n);
  for (let k = 0; k < n; k++) { let p = 0, q = 0; for (let i = k * F; i < (k + 1) * F && i < x.length; i++) { const v = c[i] * (1 - KEEP) + x[i] * KEEP; p += x[i] * x[i]; q += v * v; } a[k] = Math.sqrt(p / F) + 1e-7; o[k] = Math.sqrt(q / F) + 1e-7; }
  const by = [...a].sort((p, q) => p - q), loud = by[Math.floor((n - 1) * .9)], quiet = by[Math.floor((n - 1) * .1)], at = (l, k) => l[Math.max(0, Math.min(n - 1, k))];
  const lost = a.map((v, k) => v > loud * .2 && v > quiet * 2.5 ? Math.max(0, Math.min(1, (20 * Math.log10(v / o[k]) - 3) / 5)) : 0), word = lost.map((v, k) => Math.min(v, Math.max(at(lost, k - 1), at(lost, k + 1))) > 0 ? v : 0), back = word.map((v, k) => Math.max(v, .8 * at(word, k - 1), .8 * at(word, k + 1))); // one short knock alone is not a word
  const out = new Float32Array(x.length); for (let i = 0; i < x.length; i++) { const t = i / F - .5, k = Math.floor(t), r = at(back, k) + (at(back, k + 1) - at(back, k)) * Math.max(0, Math.min(1, t - k)), m = KEEP + (1 - KEEP) * r; out[i] = c[i] * (1 - m) + x[i] * m; } return out;
}
// Cleans half a minute at a time, so long recordings fit in memory. The cleaner needs a moment to get used to a voice, so it hears two seconds before each piece; before the first piece, the beginning played backwards.
export function clearUp(run, x, hz, tell = () => {}) {
  const out = new Float32Array(x.length), long = 30 * hz, join = hz / 50;
  for (let a = 0; a < x.length; a += long) { const to = Math.min(x.length, a + long), w = Math.min(2 * hz, a || to), before = a ? x.slice(a - w, a) : x.slice(0, w).reverse(), piece = new Float32Array(w + to - a); piece.set(before); piece.set(x.subarray(a, to), w); const y = run(piece); for (let i = a ? a - join : 0; i < to; i++) { const v = y[i - a + w] || 0; out[i] = i < a ? out[i] * (a - i) / join + v * (1 - (a - i) / join) : v; } tell(to / x.length); }
  return protect(x, out, hz);
}
