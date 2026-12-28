// Writes a real copy of a clip into the app's own storage, a piece at a time, so big files never fill up memory.
onmessage = async e => {
  const { id, file } = e.data; let h = null;
  try {
    const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('clips', { create: true }), f = await dir.getFileHandle(id, { create: true }); h = await f.createSyncAccessHandle(); h.truncate(0);
    const step = 8 * 1024 * 1024; for (let at = 0; at < file.size; at += step) { const b = new Uint8Array(await file.slice(at, at + step).arrayBuffer()); let n = 0; while (n < b.length) { const w = h.write(b.subarray(n), { at: at + n }); if (!w) throw new Error('no room'); n += w; } postMessage({ p: Math.min(1, (at + step) / file.size) }); }
    h.flush(); h.close(); h = null; postMessage({ done: 1 });
  } catch (x) { try { if (h) h.close(); } catch (y) { } postMessage({ err: String(x && (x.name + ': ' + x.message) || x).slice(0, 160) }); }
};
