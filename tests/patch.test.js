import { describe, expect, it } from 'vitest';
import { diffKeys } from '../src/lib/patch.js';

describe('diffKeys', () => {
  it('keeps everything when nothing changed', () => {
    expect(diffKeys(['a', 'b'], ['a', 'b'])).toEqual({ prefix: 2, suffix: 0 });
  });
  it('finds an edit in the middle', () => {
    expect(diffKeys(['a', 'b', 'c'], ['a', 'x', 'c'])).toEqual({ prefix: 1, suffix: 1 });
  });
  it('finds an insertion and a deletion', () => {
    expect(diffKeys(['a', 'c'], ['a', 'b', 'c'])).toEqual({ prefix: 1, suffix: 1 });
    expect(diffKeys(['a', 'b', 'c'], ['a', 'c'])).toEqual({ prefix: 1, suffix: 1 });
  });
  it('handles edits at either end', () => {
    expect(diffKeys(['a', 'b'], ['x', 'b'])).toEqual({ prefix: 0, suffix: 1 });
    expect(diffKeys(['a', 'b'], ['a', 'x'])).toEqual({ prefix: 1, suffix: 0 });
  });
  it('never lets prefix and suffix overlap with duplicate keys', () => {
    expect(diffKeys(['p', 'p'], ['p', 'p', 'p'])).toEqual({ prefix: 2, suffix: 0 });
    expect(diffKeys(['p', 'p', 'p'], ['p'])).toEqual({ prefix: 1, suffix: 0 });
  });
  it('handles empty lists', () => {
    expect(diffKeys([], ['a'])).toEqual({ prefix: 0, suffix: 0 });
    expect(diffKeys(['a'], [])).toEqual({ prefix: 0, suffix: 0 });
  });
});
