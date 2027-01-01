// Draws and encodes the video away from the page, so the studio stays responsive.
import * as MB from '../vendor/mediabunny.min.mjs';
import { renderFrame } from './render.js';
import { loadFonts } from './fonts.js';
let waiting = null, stopped = false;
self.onmessage = ({ data }) => {
  if (data.type === 'start') make(data).catch(e => postMessage({ type: 'error', message: e.message, name: e.name }));
  else if (data.type === 'sound') waiting?.(data);
  else if (data.type === 'stop') { stopped = true; waiting?.(null); }
};
const stopCheck = () => { if (stopped) throw new DOMException('Stopped', 'AbortError'); };
// The person's own ending video, one picture after another, whole and in the middle.
async function frameReader(blob, width, height, times) {
  const input = new MB.Input({ source: new MB.BlobSource(blob), formats: MB.ALL_FORMATS }), first = await input.getFirstTimestamp(), list = new MB.CanvasSink(await input.getPrimaryVideoTrack(), { width, height, fit: 'contain', poolSize: 2 }).canvasesAtTimestamps(times.map(t => t + Math.max(0, first)));
  return async () => { const { value, done } = await list.next(); return done ? null : value?.canvas; };
}
async function make({ video, width, height, fps, bitrate, codec, piece, disk, soft, tail }) {
  await loadFonts();
  if (!(await MB.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000, bitrate: 160000 }))) (await import('../vendor/mediabunny-aac-encoder.min.mjs')).registerAacEncoder();
  const canvas = new OffscreenCanvas(width, height), g = canvas.getContext('2d', { alpha: false });
  // Written straight to a private file on the disk where the browser allows it, so a long video never has to fit in memory.
  let file = null; if (disk) try { file = await (await (await navigator.storage.getDirectory()).getFileHandle(disk, { create: true })).createSyncAccessHandle(); file.truncate(0); } catch { file = null; }
  const target = file ? new MB.StreamTarget(new WritableStream({ write: c => { file.write(c.data, { at: c.position }); } }), { chunked: true, chunkSize: 4 * 2 ** 20 }) : new MB.BufferTarget();
  const out = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: file ? false : 'in-memory' }), target });
  const pictures = new MB.CanvasSource(canvas, { codec, bitrate, keyFrameInterval: 2, ...(soft ? { hardwareAcceleration: 'prefer-software' } : {}) }), sound = new MB.AudioSampleSource({ codec: 'aac', bitrate: 160000 });
  out.addVideoTrack(pictures, { frameRate: fps }); out.addAudioTrack(sound);
  await out.start();
  try {
    const own = video.timeline.duration, end = own + (tail?.duration || 0), frames = Math.ceil(end * fps), last = tail && await frameReader(tail.blob, width, height, Array.from({ length: frames - Math.ceil(own * fps) }, (_, i) => Math.min(tail.duration - .001, (Math.ceil(own * fps) + i) / fps - own)));
    let heard = 0, job = Promise.resolve();
    for (let i = 0; i < frames; i++) {
      stopCheck();
      const t = i / fps;
      if (t >= heard && heard < end) {
        await job;
        const reply = await new Promise(r => { waiting = r; postMessage({ type: 'need', from: heard, to: Math.min(end, heard + piece) }); });
        stopCheck();
        const s = new MB.AudioSample({ data: reply.data, format: 'f32-planar', numberOfChannels: 2, sampleRate: 48000, timestamp: heard });
        job = sound.add(s).finally(() => s.close()); job.catch(() => {});
        heard += piece;
      }
      if (t < own) renderFrame(g, video, t); else { const c = await last(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; if (c) { g.fillStyle = '#000'; g.fillRect(0, 0, width, height); g.drawImage(c, 0, 0, width, height); } }
      await pictures.add(t, 1 / fps);
      if (i % 10 === 0) { postMessage({ type: 'progress', value: i / frames }); await new Promise(r => setTimeout(r)); }
    }
    await job; await out.finalize();
  } catch (e) { await out.cancel().catch(() => {}); file?.close(); throw e; }
  if (file) { file.flush(); file.close(); return postMessage({ type: 'saved', name: disk }); }
  const buffer = out.target.buffer;
  postMessage({ type: 'done', buffer }, [buffer]);
}
