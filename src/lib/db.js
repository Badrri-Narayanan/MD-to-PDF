const VERSION = 1;

const promised = request => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

/**
 * The app's IndexedDB database: `docs`, `snapshots` (indexed by docId) and `assets`
 * (pasted images). Resolves to null when IndexedDB is unavailable or blocked, e.g. in some
 * private windows; the app then keeps a single document in localStorage as before.
 */
export async function openDb(name = 'md2pdf', idb = globalThis.indexedDB) {
  if (!idb) return null;
  let db;
  try {
    const request = idb.open(name, VERSION);
    request.onupgradeneeded = () => {
      const d = request.result;
      if (!d.objectStoreNames.contains('docs')) d.createObjectStore('docs', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('snapshots')) {
        d.createObjectStore('snapshots', { keyPath: 'id' }).createIndex('docId', 'docId');
      }
      if (!d.objectStoreNames.contains('assets')) d.createObjectStore('assets', { keyPath: 'id' });
    };
    db = await promised(request);
  } catch {
    return null;
  }

  const store = (name, mode = 'readonly') => db.transaction(name, mode).objectStore(name);
  const done = tx => new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
  });

  return {
    get: (name, id) => promised(store(name).get(id)),
    getAll: (name) => promised(store(name).getAll()),
    getAllBy: (name, index, key) => promised(store(name).index(index).getAll(key)),
    put: (name, value) => promised(store(name, 'readwrite').put(value)),
    delete: (name, id) => promised(store(name, 'readwrite').delete(id)),
    /** Deletes many records of one store in a single transaction. */
    deleteMany(name, ids) {
      const tx = db.transaction(name, 'readwrite');
      ids.forEach(id => tx.objectStore(name).delete(id));
      return done(tx);
    },
    close: () => db.close(),
  };
}
