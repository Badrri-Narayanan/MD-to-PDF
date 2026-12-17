import 'fake-indexeddb/auto';
import { Blob as NodeBlob } from 'node:buffer';
import { describe, expect, it } from 'vitest';
import { classifyPaste } from '../src/lib/paste.js';
import { parseTsv, tableRows, tableToMarkdown } from '../src/lib/paste-table.js';
import { htmlToMarkdown } from '../src/lib/html-to-md.js';
import { openDb } from '../src/lib/db.js';
import { collectGarbage, embedLocalImages, referencedIds, saveImage, setAssetDb } from '../src/lib/assets.js';
import { parseDocument } from '../src/lib/document.js';
import { blocksToHtml } from '../src/lib/markdown.js';

describe('classifyPaste', () => {
  it('makes a link from a URL pasted over a selection', () => {
    expect(classifyPaste({ text: 'https://example.com', hasSelection: true })).toBe('link');
    expect(classifyPaste({ text: 'https://example.com' })).toBe('plain');
  });
  it('recognises images, tables and formatted text', () => {
    expect(classifyPaste({ hasImage: true })).toBe('image');
    expect(classifyPaste({ hasImage: true, html: '<img src="x">', text: '' })).toBe('image');
    expect(classifyPaste({ html: '<table><tr><td>a</td></tr></table>', text: 'a' })).toBe('table');
    expect(classifyPaste({ text: 'a\tb\n1\t2' })).toBe('table');
    expect(classifyPaste({ html: '<p>Some <strong>bold</strong></p>', text: 'Some bold' })).toBe('rich');
  });
  it('leaves plain text and code-editor copies alone', () => {
    expect(classifyPaste({ html: '<span>just text</span>', text: 'just text' })).toBe('plain');
    expect(classifyPaste({ types: ['vscode-editor-data'], html: '<b>x</b>', text: 'x' })).toBe('plain');
  });
});

describe('tables', () => {
  it('converts rows to a Markdown table, right-aligning numbers and escaping pipes', () => {
    expect(tableToMarkdown([['Item', 'Price'], ['A|B', '1,200'], ['C', '$3.50']])).toBe(
      '| Item | Price |\n| --- | ---: |\n| A\\|B | 1,200 |\n| C | $3.50 |',
    );
  });
  it('pads ragged rows', () => {
    expect(tableToMarkdown([['a', 'b'], ['x']])).toBe('| a | b |\n| --- | --- |\n| x |  |');
  });
  it('reads spreadsheet text and HTML tables', () => {
    expect(parseTsv('a\tb\r\n1\t2\n')).toEqual([['a', 'b'], ['1', '2']]);
    expect(parseTsv('a\tb\n1')).toBeNull();
    expect(parseTsv('single line\twith tab')).toBeNull();
    expect(tableRows('<table><tr><th>H</th></tr><tr><td> x  y </td></tr></table>')).toEqual([['H'], ['x y']]);
  });
});

describe('htmlToMarkdown', () => {
  it('converts formatting, lists, links and code', async () => {
    const md = await htmlToMarkdown('<h2>Title</h2><p>A <b>bold</b> <a href="https://x.dev">link</a> and <del>gone</del></p><ul><li>one</li><li>two</li></ul><pre><code class="language-js">let a = 1;</code></pre>');
    expect(md).toBe('## Title\n\nA **bold** [link](https://x.dev) and ~~gone~~\n\n-   one\n-   two\n\n```js\nlet a = 1;\n```');
  });
  it('converts tables and drops scripts', async () => {
    const md = await htmlToMarkdown('<script>alert(1)</script><table><tr><th>a</th><th>b</th></tr><tr><td>1</td><td>2</td></tr></table>');
    expect(md).toBe('| a | b |\n| ---: | ---: |\n| 1 | 2 |');
  });
  it('ignores the non-bold wrapper Google Docs adds', async () => {
    expect(await htmlToMarkdown('<b style="font-weight:normal" id="docs-internal-guid-1"><p>Plain</p></b>')).toBe('Plain');
  });
});

describe('local images', () => {
  it('stores pasted images, embeds them on save, and collects unused ones', async () => {
    setAssetDb(await openDb('assets-test'));
    // Node's Blob: jsdom's doesn't survive fake-indexeddb's structured clone
    const blob = new NodeBlob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' });
    const keep = await saveImage(blob, 'keep.png');
    const drop = await saveImage(blob, 'drop.png');
    const text = `![a](local:${keep})`;
    expect(referencedIds(text)).toEqual(new Set([keep]));
    expect(await embedLocalImages(text)).toMatch(/^!\[a\]\(data:image\/png;base64,/);
    expect(await collectGarbage([text])).toBe(1);
    expect(await embedLocalImages(`![b](local:${drop})`)).toBe(`![b](local:${drop})`);
  });

  it('renders local: images without a src until hydrated', () => {
    const div = document.createElement('div');
    div.innerHTML = blocksToHtml(parseDocument('![cat](local:abc-123)').blocks);
    const img = div.querySelector('img');
    expect(img.dataset.local).toBe('abc-123');
    expect(img.getAttribute('src')).toBeNull();
    expect(img.alt).toBe('cat');
  });
});
