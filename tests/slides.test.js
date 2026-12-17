import { describe, expect, it } from 'vitest';
import { parseDocument } from '../src/lib/document.js';
import { pageMetrics } from '../src/lib/page.js';
import { pdfOptions } from '../src/lib/pdf.js';
import { pageCss } from '../src/lib/running.js';

const deck = '---\nmode: slides\n---\n# Title\n\n---\n\n## Two\n\ntext\n\n```\n---\n```\n\n---\n\n---\n\n## Three\n';

describe('slides', () => {
  it('splits at top-level rules only and skips empty slides', () => {
    const { blocks, slides } = parseDocument(deck);
    expect(slides).toBe(true);
    expect(blocks).toHaveLength(3);
    expect(blocks[0].html).toContain('class="slide title-slide"');
    expect(blocks[1].html).toContain('<pre');
    expect(blocks[1].line).toBe(7);
  });

  it('keeps line stamps inside slides and changes the key when lines move', () => {
    const a = parseDocument(deck).blocks[1];
    const b = parseDocument(deck.replace('# Title', '# Title\n\nmore')).blocks[1];
    expect(a.html).toContain('data-line="9"');
    expect(b.key).not.toBe(a.key);
  });

  it('gives footnotes a slide of their own', () => {
    const { blocks } = parseDocument('---\nmode: slides\n---\n## A\n\nNote[^1]\n\n[^1]: Source.\n');
    expect(blocks).toHaveLength(2);
    expect(blocks[1].html).toContain('footnotes');
  });

  it('ignores the cover in slides', () => {
    expect(parseDocument('---\nmode: slides\ncover: true\ntitle: X\n---\n# A').blocks[0].html).not.toContain('cover');
  });

  it('uses 16:9 pages of 1280 × 720 px with no margins', () => {
    const m = pageMetrics('Slides');
    expect(Math.round(m.width)).toBe(1280);
    expect(Math.round(m.height)).toBe(720);
    expect(m.marginX).toBe(0);
    expect(pdfOptions({ fileName: 'deck', pageSize: 'Slides' }).jsPDF.orientation).toBe('landscape');
    expect(pageCss('Slides', null, {})).toContain('margin: 0');
  });
});
