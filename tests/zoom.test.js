import { describe, expect, it } from 'vitest';
import { clampZoom, fitPageZoom, fitWidthZoom, parseZoom, stepZoom } from '../src/lib/zoom.js';

describe('stepZoom', () => {
  it('moves to the next preset step', () => {
    expect(stepZoom(1, 1)).toBe(1.1);
    expect(stepZoom(1, -1)).toBe(0.9);
  });

  it('snaps an in-between zoom (e.g. after fitting) to the nearest step in that direction', () => {
    expect(stepZoom(1.33, 1)).toBe(1.5);
    expect(stepZoom(1.33, -1)).toBe(1.25);
  });

  it('stops at the limits', () => {
    expect(stepZoom(2, 1)).toBe(2);
    expect(stepZoom(0.5, -1)).toBe(0.5);
  });
});

describe('fit zoom', () => {
  it('fits the page width to the available width', () => {
    expect(fitWidthZoom(397, 794)).toBe(0.5);
  });

  it('fits a whole page, limited by whichever side is tighter', () => {
    expect(fitPageZoom(1588, 561.5, 794, 1123)).toBe(0.5);
  });

  it('never leaves the 50-200% range', () => {
    expect(fitWidthZoom(100, 794)).toBe(0.5);
    expect(fitWidthZoom(5000, 794)).toBe(2);
  });
});

describe('clampZoom', () => {
  it('falls back to 100% for bad input', () => {
    expect(clampZoom(NaN)).toBe(1);
  });
});

describe('parseZoom', () => {
  it('accepts fit modes and in-range numbers', () => {
    expect(parseZoom('auto')).toBe('auto');
    expect(parseZoom('fit-width')).toBe('fit-width');
    expect(parseZoom('fit-page')).toBe('fit-page');
    expect(parseZoom('1.25')).toBe(1.25);
  });

  it('rejects anything else', () => {
    for (const bad of [null, '', 'huge', '0.1', '9']) expect(parseZoom(bad)).toBeNull();
  });
});
