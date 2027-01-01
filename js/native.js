// Creator Studio. Copyright (c) 2026 Abrar Hisham. All rights reserved.
// Inside the Android app, files go to the phone's own folders and its share sheet. Everywhere else this file does nothing.
export const native = globalThis.AndroidApp || null;
const text = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no(r.error); r.readAsDataURL(b); });
/** A large video goes over in pieces, so it never has to fit in memory twice. */
export async function hand(blob, name, share = false) {
  const id = native.begin(name, blob.type || 'application/octet-stream'); if (!id) throw new Error('The phone could not save this file. Is there enough space?');
  const step = 3 * 2 ** 19; for (let i = 0; i < blob.size; i += step) if (!native.add(id, await text(blob.slice(i, i + step)))) throw new Error('The phone could not save this file. Is there enough space?'); native.end(id, share);
}
if (native) { navigator.canShare = () => true; navigator.share = async ({ files }) => { for (const f of files || []) await hand(f, f.name, true); }; }

// The voices that are already on the phone, in the order in which they are offered.
export const phoneVoices = async () => { if (!native?.voices) return {}; for (let i = 0; i < 25; i++) { const t = native.voices(); if (t) return JSON.parse(t); await new Promise(r => setTimeout(r, 200)); } return {}; };
/** Read by the phone itself: { audio, words }. */
export async function phoneSay(text, voice, rate, pitch) {
  const id = native.say(text, voice.replace(/^phone-(bn|en)-/, ''), 1 + rate / 100, 1 + pitch / 180), end = Date.now() + 90000;
  while (Date.now() < end) { const t = native.said(id); if (t) { const j = JSON.parse(t); if (j.error) throw new Error(j.error); return j; } await new Promise(r => setTimeout(r, 60)); } throw new Error('The phone did not read this scene. Choose an Offline voice in the Voice tab.');
}
