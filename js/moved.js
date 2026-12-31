// Takes over projects from the separate Kothachitro, inside Creator Studio.
import { $, toast } from './ui.js';
import { projects, templates, assets } from './store.js';
import { unpackProject } from './project.js';
import { connectAI } from './ai.js';
const known = () => { try { return JSON.parse(localStorage.kothachitroMoved || '{}'); } catch { return {}; } };
let busy = false, more = false; // asked again while it was still looking
export async function collect(again) {
  if (busy) { more = true; return; } busy = true; let n = 0; try {
    const { files } = await (await fetch('api/move')).json(), had = known();
    for (const f of files) {
      const text = await (await fetch(`api/move/${f}`)).text(), raw = JSON.parse(text), stamp = `${raw.id}:${raw.updated}`;
      if (!had[stamp]) { const { project, files: parts } = unpackProject(text); project.updated = raw.updated || project.updated; for (const [k, b] of parts) await assets(project.id).set(k, b); await (raw.wasTemplate ? templates : projects).set(project.id, project); had[stamp] = 1; localStorage.kothachitroMoved = JSON.stringify(had); n++; }
      await fetch(`api/move/${f}`, { method: 'DELETE' });
    }
    if (n) { localStorage.kothachitroOldDone = '1'; toast(`${n} project${n > 1 ? 's' : ''} came over from the old Kothachitro.`); again(); }
  } catch (e) { toast(`Some projects did not come over: ${e.message}`); } busy = false; if (more) { more = false; await collect(again); }
}
export async function setupMove(again) {
  let done; try { done = localStorage.kothachitroOldDone; } catch { /* private mode */ }
  const { oldAddress } = await (await fetch('/api/script')).json(); $('oldBox').hidden = !!done;
  $('oldNote').textContent = 'Projects you made before are still in this browser, at the old address. They are copied, never deleted.'; $('oldHide').onclick = () => { localStorage.kothachitroOldDone = '1'; $('oldBox').hidden = true; };
  $('oldGet').onclick = () => { if (!oldAddress) { toast('Close the window of the old Kothachitro, then start Creator Studio again.'); return; } const w = open(`${oldAddress}/move.html`, '_blank'); if (!w) { toast(`Open ${oldAddress}/move.html in this browser.`); return; } let left = 400; const t = setInterval(() => { collect(again); if (!left-- || (w.closed && !busy)) clearInterval(t); }, 1500); }; // some browsers never say that the other tab was closed, so just keep looking
  $('oldFolder').onclick = async () => { const b = $('oldFolder'); b.disabled = true; try { const r = await fetch('api/move/folder', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: $('oldPath').value }) }), d = await r.json(); if (!r.ok) throw new Error(d.error); await connectAI(); toast(d.copied ? `Copied.${d.ai ? ' Your AI keys are here too.' : ''}` : 'Everything from that folder was already here.'); again(); } catch (e) { toast(e.message); } b.disabled = false; };
  addEventListener('focus', () => collect(again)); collect(again);
}
