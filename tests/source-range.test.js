import { describe, expect, it } from 'vitest';
import { fenceBodyRange } from '../src/lib/source-range.js';

const replace = (source, range, body) => source.slice(0, range.start) + range.replacement(body) + source.slice(range.end);

describe('fenceBodyRange', () => {
  it('finds the body of a backtick fence', () => {
    const src = 'intro\n\n```mermaid\ngraph A\n  B\n```\nafter';
    const r = fenceBodyRange(src, 2, 5);
    expect(r.text).toBe('graph A\n  B');
    expect(r.lang).toBe('mermaid');
    expect(replace(src, r, 'graph Z')).toBe('intro\n\n```mermaid\ngraph Z\n```\nafter');
  });

  it('handles tilde fences and longer fences', () => {
    const src = '~~~~chart\nx\n~~~~\n';
    expect(fenceBodyRange(src, 0, 2).text).toBe('x');
  });

  it('handles an empty body', () => {
    const src = '```mermaid\n```';
    const r = fenceBodyRange(src, 0, 1);
    expect(r.text).toBe('');
    expect(replace(src, r, 'graph A')).toBe('```mermaid\ngraph A\n```');
  });

  it('handles a fence left open at the end of the file', () => {
    const src = '```mermaid\ngraph A\nB';
    const r = fenceBodyRange(src, 0, 2);
    expect(r.text).toBe('graph A\nB');
    expect(replace(src, r, 'x')).toBe('```mermaid\nx');
  });

  it('keeps the indentation of an indented fence', () => {
    const src = '  ```mermaid\n  graph A\n    B\n  ```';
    const r = fenceBodyRange(src, 0, 3);
    expect(r.text).toBe('graph A\n  B');
    expect(replace(src, r, 'graph Z\n  Y')).toBe('  ```mermaid\n  graph Z\n    Y\n  ```');
  });

  it('returns null when the line is not a fence', () => {
    expect(fenceBodyRange('text', 0, 0)).toBeNull();
  });
});
