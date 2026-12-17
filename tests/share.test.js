// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { deflateRawSync } from 'node:zlib';
import { decodeShare, encodeShare, isShareHash } from '../src/lib/share.js';

describe('share links', () => {
  it('round-trips text, emoji and CJK', async () => {
    const content = '# Hello 👋\n\n日本語のテキスト and `code` | pipes\n'.repeat(20);
    const hash = await encodeShare(content);
    expect(hash).toMatch(/^d=[\w-]+$/);
    expect(hash.length).toBeLessThan(content.length); // compressed
    expect(await decodeShare(`#${hash}`)).toEqual({ content, heading: null });
  });

  it('carries a heading to scroll to', async () => {
    const hash = await encodeShare('# A', { heading: 'h-a b' });
    expect(isShareHash(`#${hash}`)).toBe(true);
    expect((await decodeShare(hash)).heading).toBe('h-a b');
  });

  it('reads uncompressed links', async () => {
    const u = Buffer.from('plain é').toString('base64url');
    expect((await decodeShare(`#u=${u}`)).content).toBe('plain é');
  });

  it('rejects damaged links', async () => {
    await expect(decodeShare('#d=not-really-deflate')).rejects.toThrow('damaged');
    await expect(decodeShare('#x=1')).rejects.toThrow('no document');
  });

  it('refuses links that inflate past 2 MB', async () => {
    const bomb = deflateRawSync(Buffer.alloc(3 * 1024 * 1024, 'a')).toString('base64url');
    expect(bomb.length).toBeLessThan(10_000);
    await expect(decodeShare(`#d=${bomb}`)).rejects.toThrow('more text');
  });

  it('recognises share hashes', () => {
    expect(isShareHash('#d=abc')).toBe(true);
    expect(isShareHash('#h-intro')).toBe(false);
  });
});
