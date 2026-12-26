/* Speicher: im Claude-Artefakt privat im Konto (db), auf einer eigenen Webseite im Browser (IndexedDB). */
const Speicher = (() => {
  const CHUNK = 180000;
  let cloud = null; // { songs, samples } Sammlungen
  const idb = new Promise(res => { try { const r = indexedDB.open('pad-studio', 1); r.onupgradeneeded = () => { r.result.createObjectStore('songs', { keyPath: 'id' }); r.result.createObjectStore('samples', { keyPath: 'id' }); }; r.onsuccess = () => res(r.result); r.onerror = () => res(null); } catch { res(null); } });
  const local = async (st, mode, fn) => { const d = await idb; if (!d) throw Error('kein Speicher'); return new Promise((ok, no) => { const tx = d.transaction(st, mode), q = fn(tx.objectStore(st)); tx.oncomplete = () => ok(q.result); tx.onerror = tx.onabort = () => no(tx.error); }); };
  const ready = (async () => {
    if (!window.claude?.use) return;
    const go = async () => { const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); const id = db && user && await user.id(); if (id) { cloud = { songs: db.collection('data/users/' + id), samples: db.collection('data/users/' + id + '/lists/samples') }; onCloud.forEach(f => f()); } };
    await Promise.race([go().catch(() => {}), new Promise(r => setTimeout(r, 10000))]);
  })();
  const onCloud = [];
  const list = async st => (await local(st, 'readonly', s => s.getAll()).catch(() => [])) || [];
  const merge = (a, b) => { const m = new Map(); for (const x of [...a, ...b]) if (!m.has(x.id) || m.get(x.id).at < x.at) m.set(x.id, x); return [...m.values()].sort((x, y) => y.at - x.at); };
  return {
    ready, onCloud: f => onCloud.push(f), where: () => cloud ? 'in deinem Claude-Konto' : 'auf diesem Gerät',
    async songs() { // { id, name, at, json }
      await ready; let c = []; if (cloud) c = (await cloud.songs.get()).docs.map(d => ({ id: d.id, ...d.data() })).filter(d => typeof d.json === 'string');
      return merge(c, await list('songs'));
    },
    async saveSong(o) { await ready; if (cloud) { const { id, ...r } = o; await cloud.songs.doc(id).set(r); } else await local('songs', 'readwrite', s => s.put(o)); },
    async delSong(id) { await ready; if (cloud) await cloud.songs.doc(id).delete(); await local('songs', 'readwrite', s => s.delete(id)).catch(() => {}); },
    async samples() { // { id, name, at, rate, data(base64) }
      await ready; let c = [];
      if (cloud) { const by = {}; for (const d of (await cloud.samples.get()).docs) { const x = d.data(); (by[x.sid] ||= [])[x.n] = x; } c = Object.values(by).map(a => a[0] && { id: a[0].sid, name: a[0].name, at: a[0].at, rate: a[0].rate, of: a[0].of, data: a.filter(Boolean).length === a[0].of ? a.map(x => x.data).join('') : null }).filter(x => x && x.data); }
      return merge(c, await list('samples'));
    },
    async saveSample(o) {
      await ready; if (!cloud) return local('samples', 'readwrite', s => s.put(o));
      const of = Math.ceil(o.data.length / CHUNK); for (let n = 0; n < of; n++) await cloud.samples.doc(`${o.id}-${n}`).set({ sid: o.id, n, of, name: o.name, at: o.at, rate: o.rate, data: o.data.slice(n * CHUNK, (n + 1) * CHUNK) });
    },
    async delSample(id) { await ready; if (cloud) for (const d of (await cloud.samples.get()).docs) if (d.data().sid === id) await cloud.samples.doc(d.id).delete(); await local('samples', 'readwrite', s => s.delete(id)).catch(() => {}); },
  };
})();
