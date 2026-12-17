import { describe, expect, it } from 'vitest';
import { str } from '../src/lib/typst/emit.js';
import { typstSource } from '../src/lib/typst/export.js';
import { preamble, runningContent, sizesTable } from '../src/lib/typst/template.js';

const emit = md => typstSource(md, { docStyle: 'classic', pageSize: 'A4' });

describe('Typst strings', () => {
  it('escapes backslashes, quotes and newlines', () => {
    expect(str('a "b" \\ c\nd')).toBe('"a \\"b\\" \\\\ c\\nd"');
  });
});

describe('typstSource', () => {
  it('emits every piece of text as a string literal', () => {
    const { markup } = emit('# Title #set\n\nSome *em* and **strong** `code` ~~gone~~ [link](https://x.dev).');
    expect(markup).toContain('#heading(level: 1)[#"Title #set"]');
    expect(markup).toContain('#emph[#"em"]');
    expect(markup).toContain('#strong[#"strong"]');
    expect(markup).toContain('#raw("code")');
    expect(markup).toContain('#strike[#"gone"]');
    expect(markup).toContain('#link("https://x.dev")[#"link"]');
  });

  it('turns soft line breaks into spaces and decodes entities', () => {
    expect(emit('one\ntwo & 3 < 4').markup).toBe('#par[#"one two & 3 < 4"]');
  });

  it('emits lists, tasks, tables and code blocks', () => {
    const { markup } = emit('- a\n- [x] done\n\n3. three\n\n| x | y |\n|:-|-:|\n| 1 | 2 |\n\n```py\nprint(1)\n```');
    expect(markup).toContain('#list(tight: true, [#"a"], [#box');
    expect(markup).toContain('fill: luma(70)');
    expect(markup).toContain('#enum(start: 3, tight: true, [#"three"])');
    expect(markup).toContain('#mdtable(columns: 2, align: (left, right), table.header([#"x"], [#"y"]), [#"1"], [#"2"])');
    expect(markup).toContain('#raw(block: true, lang: "py", "print(1)")');
  });

  it('uses native footnotes, labelled for repeated references', () => {
    const { markup } = emit('A[^n] and again[^n].\n\n[^n]: The *note*.');
    expect(markup).toContain('#footnote[#"The "#emph[#"note"]#"."] <fn-n>');
    expect(markup).toContain('#footnote(<fn-n>)');
  });

  it('asks for images for diagrams, math, emoji and pictures', () => {
    const { markup, requests } = emit('```mermaid\ngraph A\n```\n\n$$x$$\n\nHi 👋 $y$ ![p](local:abc) ![r](./rel.png)');
    expect(requests.map(r => r.kind)).toEqual(['diagram', 'math', 'emoji', 'math', 'image']);
    expect(markup).toContain('#mdfigure("/assets/0.png")');
    expect(markup).toContain('#mathinline("/assets/2.png")');
    expect(typstSource('![r](./rel.png)', { docStyle: 'classic', pageSize: 'A4' }).notices.size).toBe(1);
  });

  it('handles callouts, quotes, rules, page breaks and the contents', () => {
    const { markup } = emit('> [!TIP]\n> Yes\n\n> plain\n\n---\n\n<div class="page-break"></div>\n\n[[toc]]');
    expect(markup).toContain('#callout("tip")[#par[#"Yes"]]');
    expect(markup).toContain('#mdquote[#par[#"plain"]]');
    expect(markup).toContain('#mdrule()');
    expect(markup).toContain('#pagebreak(weak: true)');
    expect(markup).toContain('#mdtoc(3)');
  });

  it('makes each --- a page break in slides', () => {
    expect(emit('---\nmode: slides\n---\n# A\n\n---\n\n# B').markup).toContain('#pagebreak(weak: true)');
  });
});

describe('templates', () => {
  it('fills headers and footers with page counters', () => {
    expect(runningContent('{title} · {page}/{pages}', { title: 'T' }))
      .toBe('#"T"#" · "#counter(page).display()#"/"#str(counter(page).final().first())');
  });
  it('sets the page, metadata and cover', () => {
    const head = preamble({ docStyle: 'academic', pageSize: 'Letter', meta: { title: 'X "y"', author: 'Ana', cover: true }, running: { footer: '{page}', skipFirst: true } });
    expect(head).toContain('#set document(title: "X \\"y\\"", author: "Ana")');
    expect(head).toContain('paper: "us-letter"');
    expect(head).toContain('counter(page).get().first() > 1');
    expect(head).toContain('#page(header: none, footer: none)');
    expect(head).toContain('justify: true');
  });
  it('writes image sizes as a dictionary', () => {
    expect(sizesTable(new Map())).toBe('#let sizes = (:)');
    expect(sizesTable(new Map([['/a.png', { width: 10, baseline: 2 }]]))).toBe('#let sizes = ("/a.png": (w: 10pt, b: 2pt))');
  });
});
