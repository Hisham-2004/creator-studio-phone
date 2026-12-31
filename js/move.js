// Opened at the old address (localhost:8080), where the browser kept the projects of the separate Kothachitro. It copies them out and deletes nothing.
import { projects, templates, assets } from './store.js';
import { packProject } from './project.js';
const note = t => { document.getElementById('note').textContent = t; };
try {
  const all = [...(await projects.all()).map(p => ({ ...p })), ...(await templates.all()).map(p => ({ ...p, wasTemplate: true }))]; let n = 0; const bad = [];
  for (const p of all) {
    note(`Copying ${n + 1} of ${all.length}: ${p.name}`);
    try { const r = await fetch('api/move', { method: 'PUT', body: await packProject(p, await assets(p.id).list()) }); if (!r.ok) throw new Error(); n++; } catch { bad.push(p.name); }
  }
  note(all.length ? `${n} of ${all.length} copied.${bad.length ? ` These did not work: ${bad.join(', ')}.` : ''} You can close this tab and go back to Creator Studio.` : 'This browser has no projects of the old Kothachitro. If you used another browser for it, open Creator Studio there once and do the same.');
  document.title = 'Ready'; if (!bad.length && all.length) setTimeout(() => close(), 1500);
} catch (e) { note(`The projects could not be read: ${e.message}`); }
