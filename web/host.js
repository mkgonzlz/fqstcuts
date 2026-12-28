// host.js: what the app gets from the device it runs on. Installed on a phone or iPad, in the Windows program, or in a plain browser window.
export const VERSION = '0.0.0-dev', desk = window.fqst || null, phoneLike = /iPhone|iPad|Android/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const installed = !!desk || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: window-controls-overlay)').matches;
export const ask = desk && desk.ask ? desk.ask : null;
const TYPES = { mp4: 'video/mp4', mov: 'video/quicktime', gif: 'image/gif', jpg: 'image/jpeg', png: 'image/png', wav: 'audio/wav', m4a: 'audio/mp4' };

// Saving. A phone gets its own share sheet (Save Video puts it in Photos), a computer asks where to put it.
export async function save(blob, name) {
  if (desk) { const id = await desk.saveStart(name); if (!id) return 'no'; let ok = false; try { for (let a = 0, z = 8e6; a < blob.size; a += z) await desk.saveChunk(id, new Uint8Array(await blob.slice(a, a + z).arrayBuffer())); ok = true; } finally { await desk.saveEnd(id, ok); } return 'saved'; } const ext = name.split('.').pop().toLowerCase(), f = new File([blob], name, { type: TYPES[ext] || blob.type || 'application/octet-stream' });
  if (phoneLike && navigator.canShare && navigator.canShare({ files: [f] })) try { await navigator.share({ files: [f] }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'no'; if (e.name !== 'NotAllowedError' && e.name !== 'DataError') throw e; }
  if (!phoneLike && window.showSaveFilePicker) try { const h = await showSaveFilePicker({ suggestedName: name }), w = await h.createWritable(); await w.write(blob); await w.close(); return 'saved'; } catch (e) { if (e.name === 'AbortError') return 'no'; if (e.name !== 'SecurityError' && e.name !== 'NotAllowedError') throw e; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return 'saved';
}

/* ---------- a short diary of what went wrong, kept only on this device ---------- */
let diary = []; try { diary = JSON.parse(localStorage.getItem('fqst-diary') || '[]'); } catch (e) { } let dT = 0;
export const notes = row => { const { ua, screen, run, n, ...r } = row; diary.push(r); if (diary.length > 160) diary.splice(0, diary.length - 160); clearTimeout(dT); dT = setTimeout(() => { try { localStorage.setItem('fqst-diary', JSON.stringify(diary)); } catch (e) { } }, 400); };
export const report = async () => { const e = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate().catch(() => null) : null; return `FqstCuts ${VERSION}\n${navigator.userAgent}\n${innerWidth}x${innerHeight}@${devicePixelRatio}, installed ${installed}, ${e ? Math.round(e.usage / 1e6) + ' of ' + Math.round(e.quota / 1e6) + ' MB' : ''}\n` + diary.slice(-60).map(r => JSON.stringify(r)).join('\n'); };

/* ---------- updates: a new version downloads by itself and takes over the next time the app opens ---------- */
const listeners = new Set(); export const updates = { state: desk ? 'desk' : 'none', on: f => { listeners.add(f); return () => listeners.delete(f); }, check: async () => { }, apply: () => { } }; const tell = s => { updates.state = s; for (const f of listeners) f(s); };
export const offline = { done: 0, all: 0, on: null };
export async function begin() {
  if (desk) { desk.onUpdate && desk.onUpdate(s => tell(s)); updates.check = () => desk.check(); updates.apply = () => desk.restart(); return; }
  if (!('serviceWorker' in navigator) || !/^https:|localhost/.test(location.href)) return; const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => null); if (!reg) return; if (!navigator.serviceWorker.controller) tell('first');
  const seen = () => { if (reg.waiting && navigator.serviceWorker.controller) tell('ready'); }, watch = w => w && w.addEventListener('statechange', () => { if (w.state === 'installed') navigator.serviceWorker.controller ? tell('ready') : tell('none'); if (w.state === 'activated' && updates.state === 'first') tell('none'); }); watch(reg.installing); reg.addEventListener('updatefound', () => { if (navigator.serviceWorker.controller) tell('loading'); watch(reg.installing); }); seen();
  updates.check = async () => { try { await reg.update(); } catch (e) { return 'offline'; } if (reg.installing || reg.waiting) { seen(); return updates.state; } return 'latest'; };
  let going = false; updates.apply = () => { if (!reg.waiting) return location.reload(); going = true; reg.waiting.postMessage('go'); }; navigator.serviceWorker.addEventListener('controllerchange', () => { if (going) location.reload(); });
  let last = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 36e5) { last = Date.now(); updates.check(); } });
  navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.snd) { offline.done = e.data.done; offline.all = e.data.all; offline.on && offline.on(); } }); const w = (await navigator.serviceWorker.ready).active; setTimeout(() => w && w.postMessage('fill'), 6000); // then every sound comes down once, so the whole app works with no signal
}

/* ---------- opened in Safari instead of from its icon: show how to install it ---------- */
export function gate(start) {
  if (installed || !phoneLike || /[?&]here\b/.test(location.search)) return start(); const n = document.createElement('section'); n.id = 'gate'; n.innerHTML = `<img src="icon-192.png" alt="" width="92" height="92"><h2>Put FqstCuts on your Home Screen</h2><ol><li>Tap <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 15V3.500M8 7l4-4 4 4M7 10.500H5.500V20.500h13V10.500H17"/></svg> <b>Share</b> at the bottom. If you don’t see it, tap <b>•••</b> first.</li><li>Scroll down and tap <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>, then open FqstCuts from its icon.</li></ol><p>After that it opens on its own like any other app, works with no signal, and keeps your edits.</p><button type="button">Just look around here</button>`; document.body.append(n); n.querySelector('button').onclick = () => { n.remove(); start(); };
}
