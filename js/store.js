// Everything the person makes stays in this browser (IndexedDB). Nothing is deleted unless they ask.
import { cleanProject } from './project.js';
let opening;
const db = () => opening ??= new Promise((ok, no) => {
  const r = indexedDB.open('kothachitro', 3);
  r.onupgradeneeded = () => { for (const s of ['files', 'projects', 'videos', 'templates']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); };
  r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); };
  r.onerror = () => { opening = null; no(r.error); };
  r.onblocked = () => no(new Error('Close other Kothachitro tabs, then reload.'));
});
async function run(store, mode, fn) {
  const d = await db();
  return new Promise((ok, no) => { const t = d.transaction(store, mode), r = fn(t.objectStore(store)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error || new Error('This browser is out of storage space.')); });
}
const table = s => ({ get: k => run(s, 'readonly', o => o.get(k)), set: (k, v) => run(s, 'readwrite', o => o.put(v, k)), del: k => run(s, 'readwrite', o => o.delete(k)), keys: () => run(s, 'readonly', o => o.getAllKeys()), all: () => run(s, 'readonly', o => o.getAll()) });
export const files = table('files'), projects = table('projects'), videos = table('videos'), templates = table('templates');
// Assets of one project: pictures "img:name", recordings "rec:spoken text", the same before cleaning "raw:spoken text", what was heard in them "heard:spoken text", and "music".
export const assets = id => ({
  get: k => files.get(`${id}/${k}`), set: (k, v) => files.set(`${id}/${k}`, v), del: k => files.del(`${id}/${k}`),
  list: async () => { const out = []; for (const k of await files.keys()) if (String(k).startsWith(id + '/')) out.push([k.slice(id.length + 1), await files.get(k)]); return out; },
});
export async function removeProject(id) { for (const [k] of await assets(id).list()) await assets(id).del(k); await projects.del(id); }
// Everything in this browser: projects, pictures, recordings, videos, templates.
export async function eraseAll() { for (const t of [files, projects, videos, templates]) for (const k of await t.keys()) await t.del(k); try { for (const k of await caches.keys()) if (k === 'kothachitro-speech' || k === 'kothachitro-told') await caches.delete(k); } catch { /* not supported */ } try { const d = await navigator.storage.getDirectory(); for await (const n of d.keys()) if (n.startsWith('export-')) await d.removeEntry(n); } catch { /* not supported */ } }
export async function copyAssets(from, to) { for (const [k, v] of await assets(from).list()) await assets(to).set(k, v); }

// Bring the single project from version 1 across, once. The old data is left in place.
export async function migrate() {
  let old; try { if (localStorage.kothachitroMigrated) return; old = JSON.parse(localStorage.kothachitro || 'null'); } catch { return; }
  if (old?.source) {
    const p = cleanProject({ ...old, name: old.source.match(/^#+\s*(.+)$/m)?.[1] || 'My first video', id: undefined, format: undefined });
    for (const k of await files.keys()) if (/^(img|rec):/.test(k)) { const v = await files.get(k); await assets(p.id).set(k, v instanceof Blob ? v : new Blob([v], { type: 'audio/wav' })); }
    await projects.set(p.id, p);
  }
  localStorage.kothachitroMigrated = '1';
}
