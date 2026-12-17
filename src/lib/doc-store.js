import { newId, snapshotsToPrune, sortDocs } from './library.js';

/** Documents and their snapshots, stored in IndexedDB (see db.js). */
export function createDocStore(db, { now: clock = Date.now } = {}) {
  // Strictly increasing, so documents saved in the same millisecond still sort by recency
  let last = 0;
  const now = () => {
    last = Math.max(clock(), last + 1);
    return last;
  };
  return {
    async list() {
      return sortDocs(await db.getAll('docs'));
    },
    get: id => db.get('docs', id),
    async create({ title = 'Untitled', content = '', titleLocked = false, fileHandle = null }) {
      const at = now();
      const doc = { id: newId(), title, titleLocked, content, createdAt: at, updatedAt: at, fileHandle };
      await db.put('docs', doc);
      return doc;
    },
    async save(doc) {
      doc.updatedAt = now();
      await db.put('docs', { ...doc });
      return doc;
    },
    /** Deletes a document and its snapshots; returns them so the delete can be undone. */
    async remove(id) {
      const doc = await db.get('docs', id);
      const snapshots = await db.getAllBy('snapshots', 'docId', id);
      await db.delete('docs', id);
      await db.deleteMany('snapshots', snapshots.map(s => s.id));
      return { doc, snapshots };
    },
    async unremove({ doc, snapshots }) {
      if (!doc) return;
      await db.put('docs', doc);
      for (const snapshot of snapshots) await db.put('snapshots', snapshot);
    },
    async snapshots(docId) {
      return (await db.getAllBy('snapshots', 'docId', docId)).sort((a, b) => b.at - a.at);
    },
    async snapshot(docId, content, reason) {
      const snapshot = { id: newId(), docId, at: now(), reason, content };
      await db.put('snapshots', snapshot);
      const stale = snapshotsToPrune(await db.getAllBy('snapshots', 'docId', docId));
      if (stale.length) await db.deleteMany('snapshots', stale);
      return snapshot;
    },
  };
}

/**
 * The documents to start with. On the first run the document from the single-document
 * version (kept in localStorage) becomes the first document; failing that, the sample.
 */
export async function loadLibrary(docStore, { legacyContent, sample, currentId, titleOf }) {
  let docs = await docStore.list();
  if (!docs.length) {
    const content = legacyContent ?? sample;
    await docStore.create({ title: titleOf(content), content });
    docs = await docStore.list();
  }
  return { docs, current: docs.find(d => d.id === currentId) ?? docs[0] };
}
