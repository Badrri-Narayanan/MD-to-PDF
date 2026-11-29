import { describe, expect, it } from 'vitest';
import { interpolate, monotonic } from '../src/lib/scroll-sync.js';

describe('interpolate', () => {
  const points = [[0, 0], [100, 400], [200, 500]];

  it('maps linearly between anchors', () => {
    expect(interpolate(points, 50)).toBe(200);
    expect(interpolate(points, 150)).toBe(450);
  });

  it('clamps outside the anchors', () => {
    expect(interpolate(points, -10)).toBe(0);
    expect(interpolate(points, 999)).toBe(500);
  });

  it('handles anchors that share a position', () => {
    expect(interpolate([[0, 0], [100, 300], [100, 350]], 100)).toBe(300);
  });

  it('returns 0 with no anchors', () => {
    expect(interpolate([], 10)).toBe(0);
  });
});

describe('monotonic', () => {
  it('drops anchors that would make the mapping go backwards', () => {
    expect(monotonic([[0, 0], [100, 300], [150, 200], [200, 400]])).toEqual([[0, 0], [100, 300], [200, 400]]);
  });
});
