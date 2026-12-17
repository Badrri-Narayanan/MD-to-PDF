import { describe, expect, it } from 'vitest';
import { encodeWav } from '../src/lib/wav.js';

describe('encodeWav', () => {
  it('writes a 16-bit mono PCM header and clamps samples', () => {
    const bytes = encodeWav(new Float32Array([0, 1, -1, 2]), 24000);
    const view = new DataView(bytes.buffer);
    const ascii = (o, n) => String.fromCharCode(...bytes.slice(o, o + n));
    expect(ascii(0, 4)).toBe('RIFF');
    expect(ascii(8, 4)).toBe('WAVE');
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(24000);
    expect(view.getUint32(40, true)).toBe(8);
    expect([0, 1, 2, 3].map(i => view.getInt16(44 + i * 2, true))).toEqual([0, 32767, -32768, 32767]);
  });
});
