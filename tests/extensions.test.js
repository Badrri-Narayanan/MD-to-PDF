import { describe, expect, it } from 'vitest';
import { parseDocument } from '../src/lib/document.js';
import { blocksToHtml } from '../src/lib/markdown.js';
import { headingIds, pageOf, slugify, tocDepth } from '../src/lib/toc.js';

function render(md) {
  const div = document.createElement('div');
  div.innerHTML = blocksToHtml(parseDocument(md).blocks);
  return div;
}

describe('callouts', () => {
  it('turns > [!NOTE] blockquotes into callouts', () => {
    const doc = render('> [!WARNING]\n> Be **careful**.\n');
    const callout = doc.querySelector('.callout.callout-warning');
    expect(callout.querySelector('.callout-title').textContent).toBe('Warning');
    expect(callout.querySelector('strong').textContent).toBe('careful');
    expect(doc.querySelector('blockquote')).toBeNull();
  });
  it('leaves other blockquotes alone', () => {
    expect(render('> [!UNKNOWN] text').querySelector('blockquote')).not.toBeNull();
  });
});

describe('footnotes', () => {
  it('numbers references in order of first use and lists them at the end', () => {
    const doc = render('B[^b] then A[^a] and B again[^b].\n\n[^a]: Note A.\n[^b]: Note **B**.\n');
    expect([...doc.querySelectorAll('.fn-ref')].map(s => s.textContent)).toEqual(['1', '2', '1']);
    const items = doc.querySelectorAll('.footnotes li');
    expect(items[0].id).toBe('fn-1');
    expect(items[0].querySelector('strong').textContent).toBe('B');
    expect(items[1].textContent).toContain('Note A.');
  });

  it('shows undefined references as text and drops unused definitions', () => {
    const doc = render('See[^missing].\n\n[^unused]: Never cited.\n');
    expect(doc.textContent).toContain('See[^missing].');
    expect(doc.querySelector('.footnotes')).toBeNull();
  });

  it('supports multi-paragraph definitions', () => {
    const doc = render('X[^1]\n\n[^1]: First.\n\n    Second paragraph.\n');
    expect(doc.querySelectorAll('.footnotes li p')).toHaveLength(2);
  });

  it('re-renders a citing block when its footnote number changes', () => {
    const one = parseDocument('A[^a]\n\nB[^b]\n\n[^a]: a\n[^b]: b\n').blocks;
    const two = parseDocument('B first[^b]\n\nA[^a]\n\nB[^b]\n\n[^a]: a\n[^b]: b\n').blocks;
    const keyOf = (blocks, text) => blocks.find(b => b.token?.raw.startsWith(text)).key;
    expect(keyOf(two, 'B[^b]')).not.toBe(keyOf(one, 'B[^b]'));
  });
});

describe('front matter in documents', () => {
  it('hides front matter and keeps editor line numbers', () => {
    const { meta, blocks } = parseDocument('---\ntitle: T\n---\n# Heading\n');
    expect(meta.title).toBe('T');
    expect(blocks[0].line).toBe(3);
  });
  it('adds a cover page when asked', () => {
    const doc = render('---\ntitle: Annual <Report>\nauthor: Ana\ncover: true\n---\nBody');
    expect(doc.querySelector('.cover .cover-title').textContent).toBe('Annual <Report>');
    expect(doc.querySelector('.cover + .page-break')).not.toBeNull();
  });
});

describe('table of contents', () => {
  it('renders a placeholder for [[toc]]', () => {
    expect(render('[[toc]]\n\n# A').querySelector('nav.toc[data-toc] .toc-list')).not.toBeNull();
  });
  it('makes unique slugs', () => {
    expect(slugify('Hello, World! Ünïcode')).toBe('hello-world-ünïcode');
    expect(headingIds(['Intro', 'Intro', 'Other'])).toEqual(['h-intro', 'h-intro-1', 'h-other']);
  });
  it('finds the page a position falls on', () => {
    expect(pageOf(10, [1000, 2000])).toBe(1);
    expect(pageOf(1000, [1000, 2000])).toBe(2);
    expect(pageOf(2500, [1000, 2000])).toBe(3);
  });
  it('reads the depth from front matter', () => {
    expect(tocDepth({})).toBe(3);
    expect(tocDepth({ 'toc-depth': 2 })).toBe(2);
    expect(tocDepth({ 'toc-depth': 9 })).toBe(3);
  });
});
