// Speech made and understood inside the browser, by sherpa-onnx. Nothing is sent anywhere.
import { speakPhrases } from './say.js';
import { clearUp } from './clear.js';
const HOME = new URL('../engine/', import.meta.url), STORE = 'kothachitro-engine';
let engine, packs, here = new Map(); // what is loaded now: 'voice' or 'listen' -> { name, it }
const post = (id, m) => self.postMessage({ id, ...m });
async function get(name, size, tell) { // a piece, from this device when it was fetched before
  const url = new URL(name, HOME).href, box = await caches.open(STORE).catch(() => null), old = await box?.match(url); if (old) { const b = await old.arrayBuffer(); if (!size || b.byteLength === size) { tell?.(b.byteLength); return b; } await box.delete(url); }
  const r = await fetch(url); if (!r.ok) throw new Error('MISSING'); const parts = [], rd = r.body.getReader(); let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; tell?.(value.length); }
  const b = await new Blob(parts).arrayBuffer(); if (size && b.byteLength !== size) throw new Error('The download was cut short. Try again.'); await box?.put(url, new Response(b)).catch(() => {}); return b;
}
async function start() {
  if (engine) return; const [{ default: Module }, { default: tts }, { default: asr }, { default: clean }] = await Promise.all(['sherpa.js', 'sherpa-tts.js', 'sherpa-asr.js', 'sherpa-clean.js'].map(f => import(new URL(f, HOME).href)));
  const M = { wasmBinary: await get('sherpa.wasm'), print() {}, printErr: t => /error|abort/i.test(t) && console.warn(t) }; await Module(M); engine = { M, tts, asr, clean };
}
async function load(slot, name, onStep) {
  if (!packs) { packs = await (await fetch(new URL('packs.json', HOME))).json(); const r = await fetch(new URL('more.json', HOME)).catch(() => null); if (r?.ok) Object.assign(packs, await r.json()); } const old = here.get(slot); if (old?.name === name) return old.it; const pack = packs[name]; if (!pack) throw new Error('MISSING');
  for (const [k, v] of here) { v.it.free(); here.delete(k); } // one model at a time, so phones have enough memory
  const own = name === 'voice-bn'; if (!own) await start(); const { M, tts, asr, clean } = engine || {}, PIECE = 20 * 2 ** 20, all = new Uint8Array(pack.size); let got = 0;
  for (let i = 0; i < pack.pieces; i++) all.set(new Uint8Array(await get(`${name}.${i}.bin`, Math.min(PIECE, pack.size - i * PIECE), n => onStep((got += n) / pack.size))), i * PIECE);
  if (own) { const it = await banglaVoice(all, pack); here.set(slot, { name, it }); return it; }
  const root = '/' + name, F = {}; let p = 0; for (const [file, size] of pack.files) { const path = `${root}/${file}`; M.FS.mkdirTree(path.slice(0, path.lastIndexOf('/'))); M.FS.writeFile(path, all.subarray(p, p + size)); F[file] = path; p += size; }
  let it; const bn = name.endsWith('bn'), clear = () => { for (const f of Object.values(F)) try { M.FS.unlink(f); } catch { /* gone */ } };
  if (slot === 'voice') { it = tts.createOfflineTts(M, { offlineTtsModelConfig: { offlineTtsVitsModelConfig: { model: F['model.onnx'], tokens: F['tokens.txt'], lexicon: '', dictDir: '', dataDir: bn ? '' : `${root}/espeak-ng-data`, noiseScale: bn ? .25 : .5, noiseScaleW: bn ? .25 : .6, lengthScale: 1 }, numThreads: 1, debug: 0, provider: 'cpu' }, ruleFsts: '', ruleFars: '', maxNumSentences: 1 }); if (bn) clear(); else M.FS.unlink(F['model.onnx']); }
  else if (slot === 'clear') { it = clean.createOfflineSpeechDenoiser(M, { model: { dpdfnet: { model: F['model.onnx'] }, gtcrn: { model: '' }, numThreads: 1, debug: 0, provider: 'cpu' } }); clear(); }
  else { const model = { transducer: { encoder: F['encoder.onnx'], decoder: F['decoder.onnx'], joiner: F['joiner.onnx'] }, tokens: F['tokens.txt'], numThreads: 1, provider: 'cpu', debug: 0 }, featConfig = { sampleRate: 16000, featureDim: 80 };
    if (bn) it = asr.createOnlineRecognizer(M, { modelConfig: model, featConfig, decodingMethod: 'greedy_search', enableEndpoint: 0 }); else it = new asr.OfflineRecognizer({ modelConfig: { ...model, modelType: 'nemo_transducer' }, featConfig, decodingMethod: 'greedy_search' }, M); clear(); }
  here.set(slot, { name, it }); return it;
}
// The Bangla voice runs in ONNX Runtime directly. It is about one and a half times as fast as through sherpa-onnx, and uses more processor cores where the page is allowed to.
async function banglaVoice(all, pack) {
  const ort = await import(new URL('ort.mjs', HOME).href), W = ort.env.wasm, cores = navigator.hardwareConcurrency || 2; W.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(4, cores > 4 ? cores - 2 : cores)) : 1; W.wasmPaths = { mjs: new URL('ort-wasm-simd-threaded.mjs', HOME).href }; W.wasmBinary ??= await get('ort.wasm');
  const size = pack.files[0][1], ids = new Map(new TextDecoder().decode(all.subarray(size)).split(/\r?\n/).filter(Boolean).map(l => { const i = l.lastIndexOf(' '); return [l.slice(0, i), BigInt(l.slice(i + 1))]; })), BLANK = 3n, s = await ort.InferenceSession.create(all.slice(0, size), { executionProviders: ['wasm'] });
  return { sampleRate: 22050, free: () => s.release(), generate: async ({ text, speed }) => { const list = [BLANK]; for (const c of text) if (ids.has(c)) list.push(ids.get(c), BLANK); const T = ort.Tensor, o = await s.run({ input: new T('int64', BigInt64Array.from(list), [1, list.length]), input_lengths: new T('int64', BigInt64Array.of(BigInt(list.length)), [1]), scales: new T('float32', Float32Array.of(.25, 1 / speed, .25), [3]) }), x = o[s.outputNames[0]]; return { samples: Float32Array.from(x.data) }; } };
}
const PAD = .3; // a little silence first, so the first word is not missed. The Bangla listener reports words about .15 s late.
function hear(R, bn, sound) { // one stretch of speech -> tokens and the second each one starts
  const s = R.createStream(), pad = new Float32Array(16000 * PAD); if (bn) { s.acceptWaveform(16000, pad); s.acceptWaveform(16000, sound); s.acceptWaveform(16000, new Float32Array(16000)); s.inputFinished(); while (R.isReady(s)) R.decode(s); } else { const j = new Float32Array(sound.length + pad.length * 2); j.set(sound, pad.length); s.acceptWaveform(16000, j); R.decode(s); }
  const r = R.getResult(s); s.free(); return { tokens: r.tokens || [], at: (r.timestamps || []).map(t => Math.max(0, t - PAD - (bn ? .15 : 0))) };
}
let queue = Promise.resolve();
self.onmessage = ({ data }) => { queue = queue.then(async () => {
  const { id, job } = data, onStep = value => post(id, { step: 'load', value });
  try {
    if (job === 'speak') { const v = await load('voice', data.pack, onStep), hz = v.sampleRate; const r = await speakPhrases(async (text, speed) => (await v.generate({ text, sid: 0, speed })).samples, data.text, { ...data.how, hz }); self.postMessage({ id, done: r }, [r.sound.buffer]); }
    else if (job === 'listen') { const R = await load('listen', 'listen-' + data.lang, onStep), out = []; data.parts.forEach(([from, sound], i) => { const r = hear(R, data.lang === 'bn', sound); out.push({ from, ...r }); post(id, { step: 'hear', value: (i + 1) / data.parts.length }); }); post(id, { done: out }); }
    else if (job === 'clear') { const c = await load('clear', 'clear', onStep), out = clearUp(p => c.run(p, 48000).samples, data.sound, 48000, v => post(id, { step: 'clear', value: v })); self.postMessage({ id, done: out }, [out.buffer]); }
    else if (job === 'load') { await load(data.slot, data.pack, onStep); post(id, { done: true }); }
  } catch (e) { post(id, { error: e.message === 'MISSING' ? 'This voice part is not in this copy of Kothachitro.' : /memory|alloc|Aborted/i.test(e.message) ? 'This device ran out of memory. Close other apps and tabs, then try again.' : e.message || String(e) }); }
}); };
