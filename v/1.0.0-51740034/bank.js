// The app's own copy of every clip. A picked file on an iPhone is only lent for a while, so pointing at it is not enough.
const dir = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('clips', { create: true });
const same = async (a, b) => { const n = 65536; for (const at of [0, Math.max(0, Math.floor(a.size / 2)), Math.max(0, a.size - n)]) { const [x, y] = await Promise.all([a, b].map(async f => new Uint8Array(await f.slice(at, at + n).arrayBuffer()))); if (x.length !== y.length) return false; for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false; } return true; };
const byWorker = (id, file, tick) => new Promise((ok, no) => { const w = new Worker(new URL('./bankworker.js', import.meta.url)); const end = (f, v) => { w.terminate(); f(v); }; w.onmessage = e => { const m = e.data; if (m.done) end(ok); else if (m.err) end(no, new Error(m.err)); else tick(m.p); }; w.onerror = e => { e.preventDefault && e.preventDefault(); end(no, new Error('worker: ' + (e.message || 'did not start'))); }; w.postMessage({ id, file }); });
async function byStream(id, file, tick) { const h = await (await dir()).getFileHandle(id, { create: true }); if (!h.createWritable) throw new Error('no writer'); const w = await h.createWritable(), step = 8 * 1024 * 1024; try { for (let at = 0; at < file.size; at += step) { await w.write(await file.slice(at, at + step).arrayBuffer()); tick(Math.min(1, (at + step) / file.size)); } await w.close(); } catch (e) { try { await w.abort(); } catch (x) { } throw e; } }
export const room = async () => { try { const e = await navigator.storage.estimate(); return e.quota - e.usage; } catch (e) { return Infinity; } };
export async function bank(id, file, tick = () => {}) {
  const why = []; for (const [how, go] of [['worker', byWorker], ['stream', byStream]]) { try { await go(id, file, tick); const back = await (await (await dir()).getFileHandle(id)).getFile(); if (back.size !== file.size || !await same(file, back)) throw new Error('copy did not match'); return { how, why }; } catch (e) { why.push(how + ' ' + String(e && (e.message || e.name) || e).slice(0, 120)); await unbank(id); } }
  throw Object.assign(new Error(why.join('; ')), { why });
}
export async function fromBank(id) { return (await (await dir()).getFileHandle(id)).getFile(); }
export async function unbank(id) { try { await (await dir()).removeEntry(id); } catch (e) { } }
export async function inBank() { const o = []; try { for await (const k of (await dir()).keys()) o.push(k); } catch (e) { } return o; }
