import { describe, expect, it } from 'vitest';
import { splitFrontMatter } from '../src/lib/front-matter.js';
import { documentOverrides, resolveSettings } from '../src/lib/doc-settings.js';

describe('splitFrontMatter', () => {
  it('reads flat key: value pairs and reports how many lines they took', () => {
    const r = splitFrontMatter('---\ntitle: "Report: Q3"\nauthor: Ana # lead\ncover: true\ntoc-depth: 2\n---\n# Body\n');
    expect(r.meta).toEqual({ title: 'Report: Q3', author: 'Ana', cover: true, 'toc-depth': 2 });
    expect(r.body).toBe('# Body\n');
    expect(r.lineOffset).toBe(6);
  });

  it('accepts ... as the closing line and single-quoted strings', () => {
    expect(splitFrontMatter("---\ntitle: 'It''s'\n...\nx").meta).toEqual({ title: "It's" });
  });

  it('treats anything else as no front matter', () => {
    for (const source of ['---\n\nJust a rule\n\n---\n', '---\n---\n', '---\ntitle: open', 'title: x\n---']) {
      expect(splitFrontMatter(source)).toEqual({ meta: {}, body: source, lineOffset: 0 });
    }
  });
});

describe('document settings', () => {
  it('takes valid style, font, page and mode from the front matter', () => {
    expect(documentOverrides({ style: 'Academic', font: 'sans', page: 'letter', mode: 'slides' }))
      .toEqual({ docStyle: 'academic', docFont: 'sans', page: 'Letter', mode: 'slides' });
  });
  it('ignores invalid values', () => {
    expect(documentOverrides({ style: 'fancy', page: 'A3' })).toEqual({});
  });
  it('lets the document win over the panel', () => {
    expect(resolveSettings({ docStyle: 'classic', page: 'A4' }, { page: 'Letter' }))
      .toEqual({ docStyle: 'classic', page: 'Letter', mode: 'document' });
  });
});
