export const MAX_DECODED_BYTES = 2 * 1024 * 1024;
export const WARN_LINK_CHARS = 8000;
export const MAX_LINK_CHARS = 60000;

function toBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text) {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(binary, ch => ch.charCodeAt(0));
}

async function readAll(stream, limit) {
  const reader = stream.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw new Error('This link holds more text than a document can have');
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

const canCompress = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';

/**
 * A document as URL-hash parameters: `d=` deflate-compressed, base64url-encoded UTF-8, or
 * `u=` uncompressed where the browser can't compress. The hash never reaches a server.
 */
export async function encodeShare(content, { heading } = {}) {
  const bytes = new TextEncoder().encode(content);
  let param;
  if (canCompress()) {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    param = `d=${toBase64Url(await readAll(stream, Infinity))}`;
  } else {
    param = `u=${toBase64Url(bytes)}`;
  }
  return heading ? `${param}&h=${encodeURIComponent(heading)}` : param;
}

/** Whether a URL hash carries a shared document. */
export const isShareHash = hash => /^#?(?:.*&)?[du]=/.test(hash);

/**
 * The document in a share hash: { content, heading }. Throws for a damaged link, and
 * refuses to inflate more than 2 MB so a crafted link can't exhaust memory.
 */
export async function decodeShare(hash) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const heading = params.get('h') || null;
  const compressed = params.get('d');
  const plain = params.get('u');
  try {
    let bytes;
    if (compressed !== null) {
      if (!canCompress()) throw new Error('This browser cannot open compressed links');
      const stream = new Blob([fromBase64Url(compressed)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      bytes = await readAll(stream, MAX_DECODED_BYTES);
    } else if (plain !== null) {
      bytes = fromBase64Url(plain);
      if (bytes.length > MAX_DECODED_BYTES) throw new Error('This link holds more text than a document can have');
    } else {
      throw new Error('This link has no document in it');
    }
    return { content: new TextDecoder('utf-8', { fatal: true }).decode(bytes), heading };
  } catch (err) {
    if (/more text|no document|cannot open/.test(err.message)) throw err;
    throw new Error('This link is damaged or incomplete', { cause: err });
  }
}
