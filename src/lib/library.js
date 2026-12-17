export const SNAPSHOT_INTERVAL_MS = 5 * 60 * 1000;
export const SNAPSHOT_CHARS = 500;
export const SNAPSHOTS_KEPT = 50;

export function newId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

const stripInline = text => text.replace(/[*_`~]|\[|\]\([^)]*\)|\]/g, '').replace(/\s+/g, ' ').trim();

/** A document's title: its front-matter title, else its first # heading, else "Untitled". */
export function titleFrom(content, meta = {}) {
  if (meta.title) return String(meta.title).trim().slice(0, 120);
  let inFence = false;
  for (const line of content.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
    if (inFence) continue;
    const match = /^#[ \t]+(.+?)[ \t#]*$/.exec(line);
    if (match) return stripInline(match[1]).slice(0, 120) || 'Untitled';
  }
  return 'Untitled';
}

/** Whether enough has changed since the last snapshot to take another. */
export function shouldSnapshot({ lastAt, changedChars, now }) {
  if (changedChars <= 0) return false;
  return now - lastAt >= SNAPSHOT_INTERVAL_MS || changedChars >= SNAPSHOT_CHARS;
}

/** Ids of the snapshots to delete so only the newest `keep` remain. */
export function snapshotsToPrune(snapshots, keep = SNAPSHOTS_KEPT) {
  return [...snapshots].sort((a, b) => b.at - a.at).slice(keep).map(s => s.id);
}

/** Documents, most recently edited first. */
export function sortDocs(docs) {
  return [...docs].sort((a, b) => b.updatedAt - a.updatedAt);
}

/** "just now", "5 min ago", "3 h ago", or a date. */
export function relativeTime(at, now = Date.now()) {
  const minutes = Math.floor((now - at) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
