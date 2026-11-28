import { describe, expect, it } from 'vitest';
import { DEFAULT_FRACTION, clampFraction, fractionFromPointer, parseFraction } from '../src/lib/split.js';

describe('clampFraction', () => {
  it('keeps both panes at least the minimum width', () => {
    expect(clampFraction(0.05, 1000, 280)).toBeCloseTo(0.28);
    expect(clampFraction(0.99, 1000, 280)).toBeCloseTo(0.72);
  });

  it('leaves in-range values alone', () => {
    expect(clampFraction(0.5, 1000, 280)).toBe(0.5);
  });

  it('centres the split when the track is too narrow for two minimum panes', () => {
    expect(clampFraction(0.1, 400, 280)).toBe(0.5);
  });

  it('falls back to the default for non-finite input', () => {
    expect(clampFraction(NaN, 1000)).toBe(DEFAULT_FRACTION);
  });
});

describe('fractionFromPointer', () => {
  it('centres the handle under the pointer', () => {
    // track starts at x=16, 1000px wide, 16px handle; pointer at 524 -> editor is 500px wide
    expect(fractionFromPointer(524, 16, 1000, 16)).toBe(0.5);
  });
});

describe('parseFraction', () => {
  it('accepts numbers strictly between 0 and 1', () => {
    expect(parseFraction('0.4')).toBe(0.4);
  });

  it('rejects missing, empty and out-of-range values', () => {
    for (const bad of [null, undefined, '', 'abc', '0', '1', '-0.2', '3']) {
      expect(parseFraction(bad)).toBeNull();
    }
  });
});
