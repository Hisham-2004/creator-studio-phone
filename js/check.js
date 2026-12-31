// The quality report in the Make video panel.
import { el, toast } from './ui.js';
import { checkVideo } from './quality.js';
const NAMES = { critical: 'Must fix', warning: 'Worth fixing', suggestion: 'Ideas' };
export async function runCheck(app) {
  app.report = null; const stamp = app.version; app.checking = 'Starting the check'; app.showPanel();
  try { const r = await checkVideo(app.checkInput(), t => { app.checking = t; const n = document.getElementById('checkNote'); if (n) n.textContent = t; }); if (app.version === stamp) app.report = { ...r, version: stamp }; else toast('The video changed during the check. Run it again.'); } catch (e) { toast(`The check stopped: ${e.message}`); console.error(e); }
  app.checking = ''; if (app.tab() === 'make') app.showPanel(); return app.report;
}
export async function fixOne(app, x) { app.commit(); await x.fix(); app.commit(); }
export function checkBox(app) {
  const r = app.report, old = r && r.version !== app.version, busy = !!app.checking, box = el('div', { className: 'check' }, el('div', { className: 'row' }, el('button', { id: 'check', textContent: busy ? 'Checking' : r ? 'Check again' : 'Check the video', disabled: busy || !!app.job || !app.scenes.length, onclick: () => runCheck(app) })), el('p', { id: 'checkNote', role: 'status', textContent: busy ? app.checking : !r ? 'Looks for empty scenes, missing things, hidden captions, silence and bad sound.' : old ? 'The video has changed since this check.' : r.found.length ? '' : `No problems found in the ${r.ran.length} things that were checked.` })); if (!r || busy) return box;
  for (const level of Object.keys(NAMES)) { const all = r.found.filter(f => f.level === level), list = all.filter((x, n) => all.findIndex(y => y.text === x.text) === n), twins = x => all.filter(y => y.text === x.text); if (!list.length) continue; box.append(el('b', { className: level, textContent: `${NAMES[level]}: ${all.length}` }), el('ul', { className: 'rows' }, ...list.map(x => el('li', {}, el('span', {}, ...twins(x).filter(y => y.scene !== null && y.scene >= 0).map(y => el('button', { className: 'link', textContent: `Scene ${y.scene + 1}`, onclick: () => app.selectScene(y.scene, true) })), ' ', x.text), x.fix ? el('button', { textContent: x.label, disabled: old, onclick: async e => { e.target.disabled = true; try { for (const y of twins(x).reverse()) { await fixOne(app, y); if (/voices/.test(x.label)) break; } } catch (err) { toast(err.message); } await runCheck(app); } }) : '')))); }
  const can = r.found.filter(f => f.fix && f.level !== 'suggestion'); if (can.length > 1 && !old) box.append(el('button', { id: 'fixAll', className: 'main', textContent: `Fix ${can.length} problems`, onclick: () => fixAll(app) }));
  box.append(el('details', {}, el('summary', { textContent: 'What was checked' }), el('ul', { className: 'plain' }, ...r.ran.map(t => el('li', { textContent: t }))))); return box;
}
// One at a time, checking again after each, because fixing one thing can change another.
export async function fixAll(app) { for (let n = 0; n < 40; n++) { const x = app.report?.found.find(f => f.fix && f.level !== 'suggestion'); if (!x) return; const same = x.text + x.scene; await fixOne(app, x); await runCheck(app); if (app.report?.found.some(f => f.text + f.scene === same)) return toast('Some problems need your own choice.'); } }
