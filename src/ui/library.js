import { createDocStore, loadLibrary } from '../lib/doc-store.js';
import { newId, relativeTime, shouldSnapshot, titleFrom } from '../lib/library.js';
import { stripMarkdownExtension } from '../lib/files.js';
import { initPopover } from './popover.js';
import { saveText } from './file-access.js';

const AUTOSAVE_MS = 400;
const LARGE_CHANGE_CHARS = 2000;
const TAB_ID = newId();

/**
 * The document library: every document lives in IndexedDB, edits are saved as you type,
 * and snapshots are taken as you go so earlier versions can be restored.
 *
 * Without IndexedDB, falls back to the single document kept in localStorage.
 */
export async function initLibrary({
  db, store, editor, fileNameInput, toast, banner, sample, elements,
  onSwitch, renderHtml, getMeta = () => ({}), prepareForSave = text => text, onSaved = async () => {},
}) {
  const { button, panel, list, newBtn, historyDialog } = elements;

  if (!db) return singleDocumentMode({ store, editor, fileNameInput, toast, sample, button, onSwitch, prepareForSave });

  const docs = createDocStore(db);
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('md2pdf') : null;
  const loaded = await loadLibrary(docs, {
    legacyContent: store.get('content'),
    sample,
    currentId: store.get('currentDoc'),
    titleOf: content => titleFrom(content),
  });

  // IndexedDB writes started while the page unloads can be lost, so the last edit is also
  // kept in localStorage on the way out and applied here if it is newer
  try {
    const pending = JSON.parse(store.get('pendingEdit') || 'null');
    const doc = pending && loaded.docs.find(d => d.id === pending.id);
    if (doc && pending.at > doc.updatedAt && pending.content !== doc.content) {
      Object.assign(doc, { content: pending.content, title: pending.title, titleLocked: pending.titleLocked });
      await docs.save(doc);
    }
  } catch {
    // A malformed entry is ignored
  }
  store.remove('pendingEdit');

  let current = loaded.current;
  let saveTimer = 0;
  let lastSnapshotAt = Date.now();
  let changedChars = 0;

  const popover = initPopover({
    button,
    panel,
    onOpen: () => renderList().then(() => list.querySelector('.current .doc-open')?.focus()),
  });

  function showTitle() {
    fileNameInput.value = current.title;
  }

  async function persist() {
    clearTimeout(saveTimer);
    saveTimer = 0;
    await docs.save(current);
    channel?.postMessage({ type: 'saved', id: current.id, updatedAt: current.updatedAt, tab: TAB_ID });
  }

  function schedulePersist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persist, AUTOSAVE_MS);
  }

  async function flush() {
    if (saveTimer) await persist();
  }

  async function switchTo(doc) {
    await flush();
    current = doc;
    store.set('currentDoc', doc.id);
    lastSnapshotAt = Date.now();
    changedChars = 0;
    showTitle();
    banner.hide();
    onSwitch(doc.content);
    if (popover.isOpen()) renderList();
  }

  /** Called after every render with the editor's text. */
  function noteEdit(content) {
    if (content === current.content) return;
    const delta = Math.abs(content.length - current.content.length) || 1;
    if (delta >= LARGE_CHANGE_CHARS) docs.snapshot(current.id, current.content, 'Before a large change');
    changedChars += delta;
    current.content = content;
    if (!current.titleLocked) {
      current.title = titleFrom(content, getMeta());
      showTitle();
    }
    const now = Date.now();
    if (shouldSnapshot({ lastAt: lastSnapshotAt, changedChars, now })) {
      docs.snapshot(current.id, content, 'Autosave');
      lastSnapshotAt = now;
      changedChars = 0;
    }
    schedulePersist();
  }

  async function create({ content = '', title, titleLocked = false, fileHandle = null } = {}) {
    await flush();
    const doc = await docs.create({ title: title ?? titleFrom(content, {}), content, titleLocked, fileHandle });
    await switchTo(doc);
    return doc;
  }

  async function remove(doc) {
    if (doc.id === current.id) await flush();
    const removed = await docs.remove(doc.id);
    channel?.postMessage({ type: 'deleted', id: doc.id, tab: TAB_ID });
    if (doc.id === current.id) {
      const [next] = await docs.list();
      if (next) await switchTo(next);
      else await create({ content: '' });
    } else if (popover.isOpen()) renderList();
    toast(`Deleted "${doc.title}"`, {
      action: {
        label: 'Undo',
        onClick: async () => {
          await docs.unremove(removed);
          await switchTo(removed.doc);
        },
      },
    });
  }

  async function duplicate(doc) {
    const source = doc.id === current.id ? current : doc;
    await create({ content: source.content, title: `${source.title} (copy)`, titleLocked: true });
  }

  function rename(doc, row) {
    const input = document.createElement('input');
    input.className = 'doc-rename';
    input.value = doc.title;
    input.setAttribute('aria-label', 'Document name');
    const titleBtn = row.querySelector('.doc-open');
    titleBtn.replaceWith(input);
    input.focus();
    input.select();
    let finished = false;
    const finish = async commit => {
      if (finished) return;
      finished = true;
      const value = input.value.trim();
      if (commit && value && value !== doc.title) {
        const target = doc.id === current.id ? current : doc;
        target.title = value;
        target.titleLocked = true;
        await docs.save(target);
        if (target === current) showTitle();
      }
      renderList();
    };
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') finish(true);
      if (e.key === 'Escape') {
        e.stopPropagation();
        finish(false);
      }
    });
    input.addEventListener('blur', () => finish(true));
  }

  function iconButton(icon, label, onClick) {
    const btn = document.createElement('button');
    btn.className = 'ctrl-btn';
    btn.title = label;
    btn.setAttribute('aria-label', label);
    btn.innerHTML = `<svg class="icon"><use href="#i-${icon}"/></svg>`;
    btn.addEventListener('click', e => {
      e.stopPropagation();
      onClick();
    });
    return btn;
  }

  async function renderList() {
    await flush();
    const all = await docs.list();
    list.replaceChildren(...all.map(doc => {
      const li = document.createElement('li');
      li.className = 'doc-row';
      if (doc.id === current.id) li.classList.add('current');
      const open = document.createElement('button');
      open.className = 'doc-open';
      open.innerHTML = '<b></b><small></small>';
      open.querySelector('b').textContent = doc.title;
      open.querySelector('small').textContent = relativeTime(doc.updatedAt) + (doc.fileHandle ? ` · ${doc.fileHandle.name}` : '');
      open.addEventListener('click', async () => {
        popover.close();
        if (doc.id !== current.id) await switchTo(doc);
      });
      li.append(
        open,
        iconButton('pencil', 'Rename', () => rename(doc, li)),
        iconButton('copy', 'Duplicate', () => duplicate(doc)),
        iconButton('clock', 'History', () => {
          popover.close();
          openHistory(doc.id === current.id ? current : doc);
        }),
        iconButton('trash', 'Delete', () => remove(doc)),
      );
      return li;
    }));
  }

  // History: earlier versions of one document, with a read-only preview
  const historyList = historyDialog.querySelector('.history-list');
  const historyPreview = historyDialog.querySelector('.history-preview');
  const restoreBtn = historyDialog.querySelector('[data-action="restore"]');
  let selectedSnapshot = null;

  async function openHistory(doc) {
    if (doc.id !== current.id) await switchTo(doc);
    await flush();
    const snapshots = await docs.snapshots(doc.id);
    historyDialog.querySelector('.history-title').textContent = `History · ${doc.title}`;
    selectedSnapshot = null;
    restoreBtn.disabled = true;
    historyPreview.innerHTML = '<p class="history-empty">Pick a version to preview it.</p>';
    if (!snapshots.length) {
      historyList.innerHTML = '<li class="history-empty">No earlier versions yet. Versions are kept as you edit, and before big changes.</li>';
    } else {
      historyList.replaceChildren(...snapshots.map(snapshot => {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.innerHTML = '<b></b><small></small>';
        btn.querySelector('b').textContent = new Date(snapshot.at).toLocaleString();
        btn.querySelector('small').textContent = snapshot.reason;
        btn.addEventListener('click', () => {
          historyList.querySelectorAll('button').forEach(b => b.classList.toggle('selected', b === btn));
          selectedSnapshot = snapshot;
          restoreBtn.disabled = false;
          historyPreview.innerHTML = renderHtml(snapshot.content);
        });
        li.append(btn);
        return li;
      }));
    }
    historyDialog.showModal();
  }

  restoreBtn.addEventListener('click', async () => {
    if (!selectedSnapshot) return;
    await docs.snapshot(current.id, current.content, 'Before restoring an earlier version');
    historyDialog.close();
    onSwitch(selectedSnapshot.content, { undoable: true });
    toast('Restored an earlier version. ⌘/Ctrl+Z undoes it.');
  });
  historyDialog.querySelector('[data-action="close"]').addEventListener('click', () => historyDialog.close());

  newBtn.addEventListener('click', async () => {
    popover.close();
    await create({ content: '' });
    editor.focus();
  });

  fileNameInput.addEventListener('change', () => {
    const value = fileNameInput.value.trim();
    current.titleLocked = Boolean(value);
    current.title = value || titleFrom(current.content, getMeta());
    showTitle();
    persist();
  });

  // Another tab saved or deleted the document open here
  channel?.addEventListener('message', async ({ data }) => {
    if (data.tab === TAB_ID) return;
    if (popover.isOpen()) renderList();
    if (data.id !== current.id) return;
    if (data.type === 'deleted') {
      banner.show('This document was deleted in another tab.', [
        { label: 'Keep it here', primary: true, onClick: () => persist() },
      ]);
      return;
    }
    if (data.updatedAt <= current.updatedAt) return;
    banner.show('This document was changed in another tab.', [
      {
        label: 'Load their version', primary: true, onClick: async () => {
          const fresh = await docs.get(current.id);
          if (fresh) await switchTo(fresh);
        },
      },
      { label: 'Keep mine', onClick: () => persist() },
    ]);
  });

  const flushNow = () => {
    if (!saveTimer) return;
    const { id, content, title, titleLocked } = current;
    store.set('pendingEdit', JSON.stringify({ id, content, title, titleLocked, at: Date.now() }));
    persist();
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushNow(); });
  addEventListener('pagehide', flushNow);

  store.set('currentDoc', current.id);
  showTitle();

  return {
    multiDocument: true,
    get current() { return current; },
    initialContent: current.content,
    noteEdit,
    flush,
    /** Imports files as new documents and opens the last one. */
    async importFiles(entries) {
      await flush(); // so the open document's pending edit doesn't make it newer than the imports
      let last = null;
      for (const { text, name, handle } of entries) {
        last = await docs.create({ title: stripMarkdownExtension(name), content: text, titleLocked: true, fileHandle: handle ?? null });
      }
      if (last) await switchTo(last);
      if (popover.isOpen()) renderList();
    },
    create,
    snapshot: reason => docs.snapshot(current.id, current.content, reason),
    async saveMarkdown({ saveAs = false } = {}) {
      try {
        await flush();
        const text = await prepareForSave(current.content);
        const result = await saveText(text, { handle: saveAs ? null : current.fileHandle, suggestedName: `${current.title || 'document'}.md` });
        if (!result) return;
        if (result === 'downloaded') {
          toast(`Downloaded ${current.title}.md`);
        } else {
          current.fileHandle = result;
          await persist();
          toast(`Saved ${result.name}`);
        }
        await onSaved();
      } catch (err) {
        if (err?.name === 'AbortError') return;
        console.error(err);
        toast('Could not save the file');
      }
    },
    /** Every document, for features that work across the library (e.g. image clean-up). */
    all: () => docs.list(),
    allSnapshots: async () => (await db.getAll('snapshots')),
    findByContent: async content => (await docs.list()).find(d => d.content === content) ?? null,
    switchTo,
  };
}

/** No IndexedDB: one document in localStorage, as before the library existed. */
function singleDocumentMode({ store, editor, fileNameInput, toast, sample, button, onSwitch, prepareForSave }) {
  button.hidden = true;
  const current = { id: 'local', title: fileNameInput.value, content: store.get('content') ?? sample };
  return {
    multiDocument: false,
    get current() { return current; },
    initialContent: current.content,
    noteEdit(content) {
      current.content = content;
      store.set('content', content);
    },
    flush: async () => {},
    async importFiles(entries) {
      const last = entries.at(-1);
      if (!last) return;
      if (editor.value.trim() && !confirm('Replace the current document? This browser can keep only one document.')) return;
      fileNameInput.value = stripMarkdownExtension(last.name);
      onSwitch(last.text, { undoable: true });
    },
    async create({ content = '' } = {}) {
      onSwitch(content, { undoable: true });
    },
    snapshot: async () => {},
    async saveMarkdown() {
      const text = await prepareForSave(current.content);
      const name = `${fileNameInput.value.trim() || 'document'}.md`;
      await saveText(text, { suggestedName: name });
      toast(`Saved ${name}`);
    },
    all: async () => [current],
    allSnapshots: async () => [],
    findByContent: async content => (content === current.content ? current : null),
    switchTo: async () => {},
  };
}
