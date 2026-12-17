import { describe, expect, it } from 'vitest';
import { pageBreaks } from '../src/lib/page-breaks.js';

const block = (top, bottom, extra = {}) => ({ top, bottom, avoid: false, forceBreak: false, ...extra });

describe('pageBreaks', () => {
  it('has no breaks when everything fits on one page', () => {
    expect(pageBreaks([block(0, 100), block(120, 900)], 1000)).toEqual([]);
  });

  it('breaks plain text exactly at the page height, even mid-block', () => {
    expect(pageBreaks([block(0, 2500)], 1000)).toEqual([1000, 2000]);
  });

  it('moves a block that must not split to the next page', () => {
    expect(pageBreaks([block(0, 900), block(920, 1100, { avoid: true })], 1000)).toEqual([920]);
  });

  it('splits an avoid block anyway when it is taller than a page', () => {
    expect(pageBreaks([block(0, 100), block(120, 1400, { avoid: true })], 1000)).toEqual([1000]);
  });

  it('measures later pages from the moved break', () => {
    const blocks = [block(0, 900), block(920, 1100, { avoid: true }), block(1100, 2000)];
    expect(pageBreaks(blocks, 1000)).toEqual([920, 1920]);
  });

  it('forces a break after a page-break element, but not at the very end', () => {
    expect(pageBreaks([block(0, 100), block(100, 100, { forceBreak: true }), block(110, 300)], 1000)).toEqual([100]);
    expect(pageBreaks([block(0, 100), block(100, 100, { forceBreak: true })], 1000)).toEqual([]);
  });
});

describe('pageBreaks with tall tables measured by row', () => {
  it('breaks between rows instead of moving the table', () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({ top: i * 30, bottom: i * 30 + 30, avoid: true, forceBreak: false }));
    expect(pageBreaks(rows, 100)).toEqual([90, 180, 270]);
  });
});
