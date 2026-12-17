import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { openDb } from '../src/lib/db.js';
import { createDocStore, loadLibrary } from '../src/lib/doc-store.js';
import { relativeTime, shouldSnapshot, snapshotsToPrune, titleFrom } from '../src/lib/library.js';

let dbCount = 0;
const freshStore = async (now = Date.now) => createDocStore(await openDb(`test-${++dbCount}`), { now });

describe('titleFrom', () => {
  it('prefers the front-matter title, then the first # heading', () => {
    expect(titleFrom('# Hello *world*\n\n# Other', {})).toBe('Hello world');
    expect(titleFrom('# Heading', { title: 'From meta' })).toBe('From meta');
  });
  it('ignores headings inside code fences and falls back to Untitled', () => {
    expect(titleFrom('```\n# not a title\n```\ntext')).toBe('Untitled');
  });
});

describe('snapshot rules', () => {
  it('snapshots after 5 minutes or 500 changed characters', () => {
    expect(shouldSnapshot({ lastAt: 0, changedChars: 10, now: 60_000 })).toBe(false);
    expect(shouldSnapshot({ lastAt: 0, changedChars: 10, now: 5 * 60_000 })).toBe(true);
    expect(shouldSnapshot({ lastAt: 0, changedChars: 500, now: 1 })).toBe(true);
    expect(shouldSnapshot({ lastAt: 0, changedChars: 0, now: 10 * 60_000 })).toBe(false);
  });
  it('prunes all but the newest', () => {
    const snaps = [1, 5, 3, 4, 2].map(at => ({ id: `s${at}`, at }));
    expect(snapshotsToPrune(snaps, 3).sort()).toEqual(['s1', 's2']);
  });
  it('formats relative times', () => {
    expect(relativeTime(0, 30_000)).toBe('just now');
    expect(relativeTime(0, 5 * 60_000)).toBe('5 min ago');
    expect(relativeTime(0, 3 * 3600_000)).toBe('3 h ago');
  });
});

describe('doc store', () => {
  it('migrates the single-document content on first run', async () => {
    const docs = await freshStore();
    const { current, docs: all } = await loadLibrary(docs, { legacyContent: '# Old notes', sample: '# Sample', titleOf: titleFrom });
    expect(all).toHaveLength(1);
    expect(current.content).toBe('# Old notes');
    expect(current.title).toBe('Old notes');
  });

  it('starts from the sample when there is nothing to migrate, and reopens the last document', async () => {
    const docs = await freshStore();
    const first = await loadLibrary(docs, { sample: '# Sample', titleOf: titleFrom });
    expect(first.current.content).toBe('# Sample');
    const other = await docs.create({ title: 'B', content: 'b' });
    const again = await loadLibrary(docs, { sample: '# Sample', currentId: other.id, titleOf: titleFrom });
    expect(again.current.id).toBe(other.id);
    expect(again.docs).toHaveLength(2);
  });

  it('creating a document leaves the others untouched', async () => {
    const docs = await freshStore();
    const a = await docs.create({ title: 'A', content: 'keep me' });
    await docs.create({ title: 'Imported', content: 'new' });
    expect((await docs.get(a.id)).content).toBe('keep me');
  });

  it('lists the most recently edited first', async () => {
    let t = 0;
    const docs = await freshStore(() => ++t);
    const a = await docs.create({ title: 'A' });
    await docs.create({ title: 'B' });
    await docs.save(a);
    expect((await docs.list()).map(d => d.title)).toEqual(['A', 'B']);
  });

  it('deletes a document with its snapshots, and can undo it', async () => {
    const docs = await freshStore();
    const a = await docs.create({ title: 'A', content: 'x' });
    await docs.snapshot(a.id, 'v1', 'Autosave');
    const removed = await docs.remove(a.id);
    expect(await docs.list()).toEqual([]);
    expect(await docs.snapshots(a.id)).toEqual([]);
    await docs.unremove(removed);
    expect((await docs.list())[0].id).toBe(a.id);
    expect(await docs.snapshots(a.id)).toHaveLength(1);
  });

  it('keeps at most 50 snapshots per document, newest first', async () => {
    let t = 0;
    const docs = await freshStore(() => ++t);
    const a = await docs.create({ title: 'A' });
    for (let i = 0; i < 55; i++) await docs.snapshot(a.id, `v${i}`, 'Autosave');
    const snaps = await docs.snapshots(a.id);
    expect(snaps).toHaveLength(50);
    expect(snaps[0].content).toBe('v54');
  });
});
