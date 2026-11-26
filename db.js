// IndexedDB (nights, events, clips) + preferences in localStorage. Everything stays on this device.
const DBN = 'khabsanj', VER = 1;
let dbp = null;
function open() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DBN, VER);
    r.onupgradeneeded = () => { const d = r.result;
      if (!d.objectStoreNames.contains('nights')) d.createObjectStore('nights', { keyPath: 'id', autoIncrement: true });
      if (!d.objectStoreNames.contains('events')) d.createObjectStore('events', { keyPath: 'id', autoIncrement: true }).createIndex('night', 'night');
      if (!d.objectStoreNames.contains('clips')) d.createObjectStore('clips'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return dbp;
}
const tx = async (store, mode, fn) => { const d = await open(); return new Promise((res, rej) => { const t = d.transaction(store, mode), s = t.objectStore(store); const out = fn(s); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); }); };
export const db = {
  saveNight: n => tx('nights', 'readwrite', s => s.put(n)),
  night: id => tx('nights', 'readonly', s => s.get(id)),
  nights: () => tx('nights', 'readonly', s => s.getAll()),
  delNight: async id => { const evs = await db.events(id); await tx('nights', 'readwrite', s => s.delete(id)); for (const e of evs) { await tx('events', 'readwrite', s => s.delete(e.id)); await tx('clips', 'readwrite', s => s.delete(e.id)); } },
  addEvent: e => tx('events', 'readwrite', s => s.add(e)),
  putEvent: e => tx('events', 'readwrite', s => s.put(e)),
  events: night => tx('events', 'readonly', s => s.index('night').getAll(night)),
  allEvents: () => tx('events', 'readonly', s => s.getAll()),
  putClip: (id, blob) => tx('clips', 'readwrite', s => s.put(blob, id)),
  clip: id => tx('clips', 'readonly', s => s.get(id)),
  clear: async () => { for (const st of ['nights', 'events', 'clips']) await tx(st, 'readwrite', s => s.clear()); },
};
export async function persistStorage() { try { if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist(); } catch (e) { } return false; }

const DEF = { lang: 'fa', wizard: false, alarmOn: true, alarmH: 7, alarmM: 0, window: 30, snooze: 9, alarmSound: 0, aid: -1, aidTimer: 30, aidVol: 50, goal: 480, goalSet: false, sens: 1, calib: 96, recClips: true, keepNights: 20 };
export const P = {
  get(k) { const v = localStorage.getItem('ks_' + k); return v == null ? DEF[k] : JSON.parse(v); },
  set(k, v) { localStorage.setItem('ks_' + k, JSON.stringify(v)); },
};
