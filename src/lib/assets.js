import { newId } from './library.js';

/** `local:<id>` image references, which point at images stored in this browser. */
export const LOCAL_REF = /\blocal:([A-Za-z0-9-]+)/g;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

let db = null;
const urls = new Map(); // id -> object URL

export function setAssetDb(value) {
  db = value;
}

export const canStoreAssets = () => Boolean(db);

/** Stores an image and returns its id. */
export async function saveImage(blob, name = 'image') {
  if (!db) throw new Error('Images can only be stored where IndexedDB is available');
  if (blob.size > MAX_IMAGE_BYTES) throw new Error(`"${name}" is larger than 10 MB`);
  const id = newId();
  await db.put('assets', { id, blob, name, type: blob.type, at: Date.now() });
  return id;
}

/** An object URL for a stored image, or null when it no longer exists. */
export async function imageUrl(id) {
  if (urls.has(id)) return urls.get(id);
  const asset = db && await db.get('assets', id);
  if (!asset) return null;
  const url = URL.createObjectURL(asset.blob);
  urls.set(id, url);
  return url;
}

/** A stored image's data, or null. */
export async function getAssetBlob(id) {
  return (db && (await db.get('assets', id))?.blob) ?? null;
}

/** Frees the object URLs, e.g. when switching documents. */
export function releaseImageUrls() {
  urls.forEach(url => URL.revokeObjectURL(url));
  urls.clear();
}

export async function blobToDataUri(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${blob.type || 'application/octet-stream'};base64,${btoa(binary)}`;
}

/** The ids of the local images a text refers to. */
export function referencedIds(text) {
  return new Set([...text.matchAll(LOCAL_REF)].map(m => m[1]));
}

/** Replaces `local:` references with data URIs so the Markdown works anywhere. */
export async function embedLocalImages(text) {
  const ids = referencedIds(text);
  const uris = new Map();
  for (const id of ids) {
    const asset = db && await db.get('assets', id);
    if (asset) uris.set(id, await blobToDataUri(asset.blob));
  }
  return text.replace(LOCAL_REF, (match, id) => uris.get(id) ?? match);
}

/** Deletes stored images that no document or snapshot refers to any more. */
export async function collectGarbage(texts) {
  if (!db) return 0;
  const keep = new Set();
  for (const text of texts) referencedIds(text).forEach(id => keep.add(id));
  const stale = (await db.getAll('assets')).filter(a => !keep.has(a.id)).map(a => a.id);
  if (stale.length) await db.deleteMany('assets', stale);
  return stale.length;
}
