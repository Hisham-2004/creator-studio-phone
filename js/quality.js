// The checker. It draws and measures the real video, and says only what it measured.
import { renderFrame, stage, isSpeaking, THEMES } from './render.js';
import { PLACES } from './places.js';
import { ART } from './art.js';
import { mixdown, evenGain } from './audio.js';
import { pickCodec, frameSize } from './export.js';
import { understand } from './suggest.js';
import { tokens, ENDING } from './script.js';

const lum = hex => { const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); return v[0] * .2126 + v[1] * .7152 + v[2] * .0722; };
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
const RANK = { critical: 0, warning: 1, suggestion: 2 };

// ctx: { video, problems, takes: [{ take, has }], sound, settings: { quality, fps }, ops }. ops holds the fixes.
export async function checkVideo(ctx, onStep = () => {}) {
  const { video, problems, sound, settings, ops } = ctx, T = video.timeline, found = [], ran = [];
  const say = (level, scene, text, fix, label) => found.push({ level, scene, text, fix, label }), ran_ = name => ran.push(name);
  if (!T.scenes.length) return { found: [{ level: 'critical', scene: null, text: 'There are no scenes yet. Write a script first.' }], ran: ['Scenes'], at: Date.now() };
  onStep('Reading the scenes');
  for (const p of problems) say('warning', +(p.match(/^Scene (\d+)/)?.[1] || 0) - 1, p.replace(/^Scene \d+: /, '')); ran_('Script tags');
  T.scenes.forEach((s, i) => {
    if (!s.speech && !s.heading && !s.visual && !s.actors.length && !s.adds.length) say('critical', i, 'This scene is empty.', () => ops.remove(i), 'Delete it');
    else if (!s.speech) say('warning', i, 'Nobody speaks in this scene, so it is silent.');
    if (s.speech && !s.take.buffer && !s.take.knocks) say('critical', i, 'This scene has no voice yet.', () => ops.voices(), 'Make the voices');
    if (s.visual?.type === 'image' && !video.media.has(s.visual.items[0].text)) say('critical', i, `The picture “${s.visual.items[0].text}” is missing.`, () => ops.put(i, { visual: '' }), 'Remove the drawing');
    if (s.visual?.type === 'shots' && !video.toon) { const gone = s.visual.items.filter(x => x.text !== ENDING && !video.media.has(x.text)).length; if (gone) say('critical', i, `${gone} AI picture${gone > 1 ? 's are' : ' is'} still missing. Open the storyboard and press “Draw the missing pictures”.`); }
    s.adds.forEach((a, n) => { if (a.raw.startsWith('image ') && !video.media.has(a.raw.slice(6).trim())) say('critical', i, `The picture “${a.raw.slice(6).trim()}” is missing.`, () => ops.put(i, { adds: s.adds.filter((_, k) => k !== n) }), 'Remove it'); });
    for (const it of [...(s.visual?.items || []), ...s.adds]) if (it.art && !ART[it.art]) say('critical', i, `There is no drawing called “:${it.art}:”.`);
    if (s.set.place && !PLACES[s.set.place]) say('warning', i, `There is no place called “${s.set.place}”.`, () => ops.put(i, { set: { ...s.set, place: '' } }), 'Remove it'); if (s.set.theme && !THEMES[s.set.theme]) say('warning', i, `There is no style called “${s.set.theme}”.`, () => ops.put(i, { set: { ...s.set, theme: '' } }), 'Remove it');
    if (s.say && !s.actors.some(a => a.name.toLowerCase() === s.say.toLowerCase())) say('warning', i, `“${s.say}” should speak but is not in this scene.`, () => ops.put(i, { say: '' }), 'Use the narrator');
    // moving things that would fight each other
    if ((s.set.cam === 'follow') && !s.actors.length) say('warning', i, 'The camera follows a character, but there is none.', () => ops.put(i, { set: { ...s.set, cam: 'drift' } }), 'Use a gentle drift');
    if (s.set.loop === 'spin' && ['list', 'bar', 'compare', 'text'].includes(s.visual?.type)) say('warning', i, 'A spinning drawing with words is hard to read.', () => ops.put(i, { set: { ...s.set, loop: '' } }), 'Stop the spin');
    for (const a of s.actors) if (a.set.from !== undefined && a.set.from !== a.set.x && (a.set.at || 0) > s.duration - 1) say('warning', i, `${a.name} starts moving when the scene is almost over.`);
  }); ran_('Empty scenes, missing voices, pictures, drawings and people');

  onStep('Checking the timing');
  T.scenes.forEach((s, i) => {
    const w = s.take.words; for (let k = 1; k < w.length; k++) if (w[k].start < w[k - 1].start - .02 || w[k].end > s.take.duration + .3) { say('critical', i, 'The words and the sound do not line up.', () => ops.voices(true), 'Make this voice again'); break; }
    const idle = s.duration - s.lead - (w.at(-1)?.end ?? 0); if (s.speech && idle > 3.5) say('warning', i, `${idle.toFixed(1)} seconds of silence at the end.`, () => ops.put(i, { set: { ...s.set, hold: '', time: '' } }), 'Shorten it');
    for (let k = 1; k < w.length; k++) if (w[k].start - w[k - 1].end > 2.5) { say('warning', i, `A pause of ${(w[k].start - w[k - 1].end).toFixed(1)} seconds in the middle.`); break; }
    if (s.duration > 24) say('suggestion', i, `This scene stays for ${Math.round(s.duration)} seconds. Shorter scenes hold attention better.`, tokens(s.speech).length > 12 ? () => ops.split(i) : null, 'Split it in two');
    if (s.visual && s.visual.type !== 'shots' && s.reveals.some(r => r > s.duration - .4)) say('warning', i, 'Part of the drawing appears too late to be seen.');
  });
  const guessed = T.scenes.filter(s => s.take.buffer && !s.take.exact).length; if (guessed) say('suggestion', null, `Word timing is estimated in ${guessed} of ${T.scenes.length} scenes, because that voice gives no exact times. Play them to check.`); ran_('Timing and silence');
  T.scenes.forEach((s, i) => { if (s.take.differs && s.take.heard?.length) say('warning', i, 'Your recording says something else than the script, so the subtitles would be wrong.', () => ops.useHeard(i), 'Use what was said'); if (s.set.captions === 'off' && s.speech) say('warning', i, 'Subtitles are hidden in this scene.', () => ops.put(i, { set: { ...s.set, captions: '' } }), 'Show them'); }); if (!video.look.captions) say('warning', null, 'Subtitles are off. Many people watch without sound.', () => ops.look({ captions: true }), 'Show subtitles'); ran_('Subtitles');

  // draw the real frames, small, and look at where things are and whether anything is there
  const [fw, fh] = frameSize(video.shape, 270), c = new OffscreenCanvas(fw, fh), g = c.getContext('2d', { alpha: false, willReadFrequently: true });
  for (let i = 0; i < T.scenes.length; i++) {
    onStep(`Looking at scene ${i + 1} of ${T.scenes.length}`); if (i % 3 === 0) await new Promise(r => setTimeout(r));
    const s = T.scenes[i], P = stage(video, s, fw, fh), out = new Map(), times = [.1, .35, .6, .92].map(q => s.start + s.duration * q); let empty = 0;
    for (const t of times) {
      const hits = []; renderFrame(g, video, t, hits); const px = g.getImageData(0, 0, fw, fh).data; let same = 0, n = 0; for (let k = 0; k < px.length; k += 4 * 37) { n++; if (Math.abs(px[k] - px[0]) + Math.abs(px[k + 1] - px[1]) + Math.abs(px[k + 2] - px[2]) < 9) same++; } if (same / n > .995) empty++;
      for (const h of hits) { const seen = Math.max(0, Math.min(fw, h.x + h.w) - Math.max(0, h.x)) * Math.max(0, Math.min(fh, h.y + h.h) - Math.max(0, h.y)) / Math.max(1, h.w * h.h); if (!out.has(h.id) || out.get(h.id).seen < seen) out.set(h.id, { seen, h }); }
      const box = hits.find(h => h.id === 'caption'); if (box && (box.x < -1 || box.y < -1 || box.x + box.w > fw + 1 || box.y + box.h > fh + 1)) out.set('cap!', {});
      // a caption over a face
      for (const h of hits.filter(h => h.id.startsWith('actor'))) if (box && box.y < h.y + h.h * .32 && box.y + box.h > h.y && box.x < h.x + h.w && box.x + box.w > h.x) out.set('face!', {});
    }
    if (empty === times.length) say('critical', i, 'Nothing can be seen in this scene.');
    if (out.has('cap!')) say('critical', i, 'The caption goes outside the picture.', () => ops.look({ cap: { ...video.look.cap, size: 1, pos: 'bottom' } }), 'Use the normal size and place');
    if (out.has('face!')) say('warning', i, 'The caption covers a character’s face.', () => ops.look({ cap: { ...video.look.cap, pos: 'bottom', size: Math.min(1, video.look.cap?.size || 1) } }), 'Move captions to the bottom');
    for (const [id, o] of out) if (o.h && o.seen < .72 && id !== 'caption') {
      const a = id.startsWith('actor') ? s.actors[+id.slice(5)] : null, k = id.startsWith('add') ? +id.slice(3) : -1, name = a ? a.name : id === 'drawing' ? 'The drawing' : id === 'heading' ? 'The heading' : id === 'presenter' ? 'The presenter' : `“${s.adds[k]?.raw}”`;
      say(o.seen < .1 ? 'critical' : 'warning', i, `${name} is ${o.seen < .1 ? 'outside the picture' : 'partly outside the picture'}.`, () => a ? ops.put(i, { actors: s.actors.map(x => x === a || x.name === a.name ? { ...x, set: { ...x.set, x: Math.max(-36, Math.min(36, x.set.x || 0)), y: '', size: Math.min(110, x.set.size || 100) } } : x) }) : k >= 0 ? ops.put(i, { adds: s.adds.map((x, n) => n === k ? { ...x, set: { ...x.set, x: '', y: '', tx: '', ty: '', size: Math.min(100, x.set.size || 100) } } : x) }) : ops.put(i, { set: { ...s.set, ...(id === 'drawing' ? { x: '', y: '', size: '', turn: '' } : id === 'heading' ? { hx: '', hy: '', hsize: '' } : { px: '', py: '', psize: '' }) } }), 'Bring it back');
    }
    if (P.acting && s.actors.length > 1) { const xs = s.actors.map((a, n) => P.set(a, n).x ?? 0).sort((a, b) => a - b); if (xs.some((x, n) => n && x - xs[n - 1] < 7)) say('warning', i, 'Two characters stand on top of each other.', () => ops.put(i, { actors: s.actors.map((a, n) => ({ ...a, set: { ...a.set, x: Math.round(-24 + 48 * n / (s.actors.length - 1)) } })) }), 'Space them out'); }
  } ran_('Blank pictures, things outside the frame, captions and faces, from 4 drawn moments in each scene');

  const L = video.look, cap = L.cap || {}, Th = THEMES[L.theme]; if (L.captions && cap.box !== false && !['minimal', 'keyword'].includes(cap.style)) { const q = contrast(cap.color && cap.color !== 'auto' ? cap.color : Th.capInk, cap.bg && cap.bg !== 'auto' ? cap.bg : Th.cap); if (q < 4.5) say('warning', null, `Caption letters are hard to read on their box (contrast ${q.toFixed(1)}, it should be 4.5 or more).`, () => ops.look({ cap: { ...cap, color: 'auto', bg: 'auto' } }), 'Use the style’s colours'); } if (L.captions && (cap.size || 1) < .75) say('warning', null, 'Captions are very small, above all on phones.', () => ops.look({ cap: { ...cap, size: 1 } }), 'Use the normal size'); ran_('Caption size and contrast');

  // repetition
  let run = 1; for (let i = 1; i < T.scenes.length; i++) { const a = T.scenes[i - 1], b = T.scenes[i], alike = a.visual && b.visual && a.visual.type !== 'shots' && a.visual.type === b.visual.type && a.set.place === b.set.place; run = alike ? run + 1 : 1; if (run === 3) { const idea = b.speech && understand(b.speech).options.find(o => !o.tag.startsWith('[' + b.visualText.match(/\[\s*(\w+)/)?.[1])); say('suggestion', i, 'Three scenes in a row use the same kind of drawing.', idea ? () => ops.put(i, { visual: idea.tag }) : null, 'Try another drawing'); } if (a.visualText && a.visualText === b.visualText) say('suggestion', i, 'This scene shows the same drawing as the one before it.'); }
  T.scenes.forEach((s, i) => { if (s.speech && !s.visual && !s.heading && !s.actors.length && !s.adds.length && !s.set.place) { const idea = understand(s.speech).best; say('suggestion', i, 'Only the presenter and captions are shown here.', idea ? () => ops.put(i, { visual: idea.tag }) : null, 'Add a drawing that fits'); } }); ran_('Repetition');

  // the real mix, before the limiter
  if (T.scenes.some(s => s.take.buffer)) {
    onStep('Listening to the mix'); let top = 0, over = 0, n = 0; const talk = { sum: 0, n: 0 };
    for (let f = 0; f < T.duration; f += 20) { const b = await mixdown(T, { ...sound, open: true }, f, Math.min(T.duration, f + 20)); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let k = 0; k < d.length; k += 2) { const v = Math.abs(d[k]); if (v > top) top = v; if (v > 1) over++; n++; } } }
    if (over / n > .0005) say('warning', null, `The sound is too loud in places (up to ${(20 * Math.log10(top)).toFixed(1)} dB over the limit). The limiter softens it, but it can sound harsh.`, () => ops.change({ volume: 1, musicLevel: Math.min(.1, sound.level), effects: Math.min(1, sound.effects) }), 'Use safe volumes');
    for (const s of T.scenes) if (s.take.buffer) { talk.sum += evenGain(s.take); talk.n++; const q = s.take.buffer.getChannelData(0); let flat = 0; for (let k = 1; k < q.length; k += 1) if (Math.abs(q[k]) > .985 && Math.abs(q[k - 1]) > .985) flat++; if (flat > 200) say('warning', T.scenes.indexOf(s), 'This voice was recorded too loud, so it crackles. Record it again a little further from the microphone.'); if (evenGain(s.take) >= 3.9) say('warning', T.scenes.indexOf(s), 'This voice is very quiet. Record it closer to the microphone.'); }
    if (sound.music && !sound.duck && sound.level > .15) say('warning', null, 'The music may cover the voice.', () => ops.change({ duck: true }), 'Lower the music while someone speaks'); ran_('Loudness of the finished mix');
  }
  onStep('Checking the export settings'); const [w, h] = frameSize(video.shape, +settings.quality), codec = await pickCodec(w, h, +settings.fps); if (!codec) say('critical', null, `This browser cannot make ${w} × ${h} at ${settings.fps} frames per second${'VideoEncoder' in globalThis ? '' : ' (it has no video encoder)'}.`, () => ops.settings({ quality: '720', fps: '30' }), 'Use 720p at 30'); else if (codec !== 'avc') say('suggestion', null, `This browser will save as ${codec.toUpperCase()}, which some phones and apps cannot play.`); ran_('Export settings on this browser');
  found.sort((a, b) => RANK[a.level] - RANK[b.level] || (a.scene ?? -1) - (b.scene ?? -1)); return { found, ran, at: Date.now() };
}
