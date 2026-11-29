import { describe, expect, it } from 'vitest';
import { outlineDepths, sectionEnd } from '../src/lib/outline.js';

// heading level per block; 0 = not a heading
const levels = [1, 0, 2, 0, 0, 3, 0, 2, 0, 1, 0];

describe('sectionEnd', () => {
  it('ends at the next heading of the same or a higher level', () => {
    expect(sectionEnd(levels, 2)).toBe(7);
    expect(sectionEnd(levels, 5)).toBe(7);
    expect(sectionEnd(levels, 0)).toBe(9);
  });

  it('runs to the end of the document for the last section', () => {
    expect(sectionEnd(levels, 9)).toBe(levels.length);
  });
});

describe('outlineDepths', () => {
  it('indents relative to the top-most heading level used', () => {
    expect(outlineDepths([2, 3, 3, 2, 4])).toEqual([0, 1, 1, 0, 2]);
  });
});
