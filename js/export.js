import * as MB from '../vendor/mediabunny.min.mjs';
import { renderFrame, ratio } from './render.js';
import { mixdown, schedule, audioContext } from './audio.js';
import { files } from './store.js';

export function frameSize(shape, quality) {
  const [a, b] = ratio(shape), k = quality / Math.min(a, b);
  return [Math.round(a * k / 2) * 2, Math.round(b * k / 2) * 2];
}
export const videoBitrate = (w, h, fps) => Math.round(w * h * (fps === 60 ? 45 : fps) * .11);
export const QUALITIES = { 720: '720p, faster and smaller', 1080: '1080p, sharp', 1440: '1440p, extra sharp', 2160: '4K, slow and very large' };
export const PIECE = 10; // seconds of sound mixed at a time

export async function pickCodec(width, height, fps) {
  if (!('VideoEncoder' in window)) return null;
  return MB.getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1'], { width, height, bitrate: videoBitrate(width, height, fps) });
}
// Fast path: encoded in a worker, usually quicker than real time.
export async function exportVideo(video, options) {
  try { return await encode(video, options); } catch (e) {
    if (e.name === 'AbortError' || !('VideoEncoder' in window)) throw e;
    console.warn('Export failed, trying again without the graphics chip:', e.message); options.onRetry?.(); return encode(video, options, true); // some graphics drivers fail half-way
  }
}
// Files left behind by a page that was closed. Newer ones may belong to another video that is being made right now.
const clearDisk = async () => { try { if (!await copies()) return; const d = await navigator.storage.getDirectory(); for await (const n of d.keys()) if (Date.now() - (n.match(/^export-(\d+)/)?.[1] || Infinity) > 12 * 3600e3) await d.removeEntry(n).catch(() => {}); } catch { /* not supported */ } };
// The working file of one video, when it has been stored or was stopped.
// In a private window the browser keeps only a pointer to the working file, so removing it would empty the stored video. A tiny file tells which kind of window this is.
let probe; const copies = () => probe ??= (async () => {
  const n = `export-${Date.now()}-try`, d = await navigator.storage.getDirectory(), h = await d.getFileHandle(n, { create: true }), w = await h.createWritable(); await w.write('ok'); await w.close();
  await files.set(n, await h.getFile()); await d.removeEntry(n); const b = await files.get(n); try { return await b.text() === 'ok'; } catch { return false; } finally { await files.del(n); }
})().catch(() => false);
export const dropStored = async name => { if (name && await copies()) await dropFile(name); };
export const dropFile = async name => { for (let i = 0; name && i < 8; i++) try { return await (await navigator.storage.getDirectory()).removeEntry(name); } catch (e) { if (e.name === 'NotFoundError') return; await new Promise(r => setTimeout(r, 250)); } };
// Opens the finished file and reads it back. An export only counts as done when this passes.
export async function verify(blob, { width, height, duration }) {
  const input = new MB.Input({ source: new MB.BlobSource(blob), formats: MB.ALL_FORMATS });
  try {
    const v = await input.getPrimaryVideoTrack(), a = await input.getPrimaryAudioTrack(); if (!v) throw new Error('it has no picture'); if (!a) throw new Error('it has no sound');
    if (width && (v.displayWidth !== width || v.displayHeight !== height)) throw new Error(`its size is ${v.displayWidth} × ${v.displayHeight}`);
    const long = await input.computeDuration(); if (Math.abs(long - duration) > Math.max(.5, duration * .01)) throw new Error(`it is ${long.toFixed(1)} seconds long instead of ${duration.toFixed(1)}`);
    if (await v.canDecode()) { const sink = new MB.CanvasSink(v, { width: 160 }); for (const q of [0, .5, .97]) { const c = await sink.getCanvas(duration * q); if (!c) throw new Error('part of the picture is missing'); } }
    return { duration: long, sound: true };
  } finally { input.dispose?.(); }
}
async function encode(video, options, soft = false) {
  const { quality = 1080, fps = 30, onProgress, signal, tail } = options, sound = tail ? { ...options.sound, tail } : options.sound;
  const [width, height] = frameSize(video.shape, quality), codec = await pickCodec(width, height, fps);
  if (!codec) return recordVideo(video, { ...options, width, height });
  await clearDisk(); const disk = navigator.storage?.getDirectory ? `export-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.mp4` : null; let good = false;
  const worker = new Worker(new URL('./export-worker.js', import.meta.url), { type: 'module' });
  // sound buffers stay here; the worker only needs the words and loudness
  const plain = { ...video, timeline: { ...video.timeline, scenes: video.timeline.scenes.map(s => ({ ...s, take: { ...s.take, buffer: null } })) } };
  try {
    const buffer = await new Promise((ok, no) => {
      worker.onerror = e => no(new Error(e.message || 'The video worker could not start.'));
      signal?.addEventListener('abort', () => worker.postMessage({ type: 'stop' }));
      worker.onmessage = async ({ data }) => {
        try {
          if (data.type === 'progress') onProgress?.(data.value);
          else if (data.type === 'need') {
            const b = await mixdown(video.timeline, sound, data.from, data.to), d = new Float32Array(b.length * 2);
            d.set(b.getChannelData(0), 0); d.set(b.getChannelData(1), b.length);
            worker.postMessage({ type: 'sound', data: d }, [d.buffer]);
          } else if (data.type === 'done') ok(new Blob([data.buffer], { type: 'video/mp4' }));
          else if (data.type === 'saved') { const f = await (await (await navigator.storage.getDirectory()).getFileHandle(data.name)).getFile(); ok(f.slice(0, f.size, 'video/mp4')); }
          else if (data.type === 'error') no(data.name === 'AbortError' ? new DOMException('Stopped', 'AbortError') : new Error(data.message));
        } catch (e) { no(e); }
      };
      worker.postMessage({ type: 'start', video: plain, width, height, fps, bitrate: videoBitrate(width, height, fps), codec, piece: PIECE, disk, soft, tail: tail && { blob: tail.blob, duration: tail.duration } });
    });
    onProgress?.(1); try { await verify(buffer, { width, height, duration: video.timeline.duration + (tail?.duration || 0) }); } catch (e) { throw new Error(`The finished file did not pass its check: ${e.message}.`); }
    good = true; return { blob: buffer, codec, ext: 'mp4', width, height, disk };
  } finally { worker.terminate(); if (!good) dropFile(disk); }
}
// Fallback for browsers without WebCodecs: play the video once and record it.
export async function recordVideo(video, { width, height, fps = 30, quality = 1080, sound, onProgress, signal }) {
  if (!width) [width, height] = frameSize(video.shape, quality);
  const type = globalThis.MediaRecorder && ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
  if (!type) throw new Error('This browser cannot make videos. Use a recent Chrome or Edge.');
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  const g = canvas.getContext('2d', { alpha: false }), ctx = audioContext(), speaker = ctx.createMediaStreamDestination();
  await ctx.resume(); renderFrame(g, video, 0);
  const stream = new MediaStream([...canvas.captureStream(Math.min(fps, 30)).getVideoTracks(), ...speaker.stream.getAudioTracks()]);
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: videoBitrate(width, height, 30) }), parts = [];
  rec.ondataavailable = e => e.data.size && parts.push(e.data);
  const end = video.timeline.duration, t0 = ctx.currentTime + .1;
  rec.start(1000);
  const nodes = schedule(ctx, speaker, video.timeline, sound, 0, end, t0);
  try {
    await new Promise((ok, no) => { const timer = setInterval(() => {
      if (signal?.aborted) { clearInterval(timer); return no(new DOMException('Stopped', 'AbortError')); }
      const t = ctx.currentTime - t0; if (t >= end) { clearInterval(timer); return ok(); }
      renderFrame(g, video, Math.max(0, t)); onProgress?.(Math.max(0, t / end));
    }, 1000 / Math.min(fps, 30)); });
  } finally { nodes.forEach(n => { try { n.stop(); } catch { /* finished */ } }); await new Promise(r => { rec.onstop = r; rec.stop(); }); stream.getTracks().forEach(t => t.stop()); }
  return { blob: new Blob(parts, { type: type.split(';')[0] }), codec: 'recorded', ext: type.includes('mp4') ? 'mp4' : 'webm' };
}
const stamp = (t, dot) => { const ms = Math.round(t * 1000), p = (n, k = 2) => String(n).padStart(k, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}${dot}${p(ms % 1000, 3)}`; };
export const cues = tl => tl.scenes.flatMap(s => s.lines.map(l => [s.start + s.lead + l.start, s.start + s.lead + l.end, l.words.map(w => w.text).join(' ')]));
export const srt = tl => cues(tl).map(([a, b, x], i) => `${i + 1}\n${stamp(a, ',')} --> ${stamp(b, ',')}\n${x}\n`).join('\n');
export const vtt = tl => 'WEBVTT\n\n' + cues(tl).map(([a, b, x]) => `${stamp(a, '.')} --> ${stamp(b, '.')}\n${x.replace(/&/g, '&amp;').replace(/</g, '&lt;')}\n`).join('\n');
export const transcript = tl => tl.scenes.map(s => [s.heading, s.speech].filter(Boolean).join('\n')).join('\n\n') + '\n';
