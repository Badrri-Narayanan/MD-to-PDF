import { expect, test } from '@playwright/test';
import { download, openApp, readPdf, setMarkdown } from './helpers.js';

async function exportText(page) {
  await page.locator('#exportMenuBtn').click();
  return download(page, () => page.locator('#exportTextBtn').click());
}

test('the sample typesets to a PDF with real text, fonts and bookmarks', async ({ page, baseURL }) => {
  const { requests } = await openApp(page);
  await expect(page.locator('figure.diagram.rendered svg').first()).toBeVisible();
  const file = await exportText(page);
  expect(file.name).toBe('Markdown to PDF.pdf');
  const pdf = await readPdf(file.path);
  expect(pdf.text).toContain('Markdown to PDF');
  expect(pdf.text).toContain('What you can do');
  expect(pdf.text).toContain('Footnotes are numbered for you'); // the footnote, at the foot of its page
  expect(pdf.outline.map(o => o.title)).toContain('Markdown to PDF');
  expect(pdf.info.Title).toBe('Document');
  const foreign = requests.filter(url => !url.startsWith(baseURL) && !/^(data|blob):/.test(url));
  expect(foreign).toEqual([]);
});

test('Download PDF remembers the last kind chosen', async ({ page }) => {
  await openApp(page, '# Hello');
  await page.locator('#exportMenuBtn').click();
  await download(page, () => page.locator('#exportImageBtn').click());
  await expect(page.locator('#exportImageBtn')).toHaveAttribute('aria-checked', 'true');
  const file = await download(page, () => page.locator('#downloadBtn').click());
  expect((await readPdf(file.path)).text.trim()).toBe(''); // the image PDF has no text layer
});

test('hostile text cannot break out into Typst markup', async ({ page }) => {
  const nasty = [
    '# Heading with #set page(width: 1cm) and #"quote" and \\ backslash',
    'Text with ] [ #let x = 1 $ * _ ` @label <tag> // comment /* not */ = - + 1. ~ \\\\',
    '- item #pagebreak()', '| a #b | c ] |\n|---|---|\n| #x | [y] |',
    '> [!NOTE]\n> callout with #panic("boom")',
    'Footnote[^n] text.\n\n[^n]: #panic("in a footnote")',
    '```js\nconst s = "#panic()";\n```',
  ].join('\n\n');
  await openApp(page, `---\ntitle: "Hostile \\"title\\" #panic()"\nfooter: "{page} #panic() / {pages}"\n---\n${nasty}`);
  const pdf = await readPdf((await exportText(page)).path);
  const text = pdf.text.replace(/\s+/g, ' ');
  expect(text).toContain('#set page(width: 1cm)');
  expect(text).toContain('#panic("boom")');
  expect(text).toContain('#panic("in a footnote")');
  expect(text).toContain('// comment /* not */');
  expect(text).toContain('#panic() / 1'); // the footer, as text
  expect(pdf.numPages).toBe(1);
});

test('footers, a cover and [[toc]] page numbers come out right', async ({ page }) => {
  const parts = Array.from({ length: 5 }, (_, i) => `## Part ${i + 1}\n\n${'Words go here. '.repeat(160)}`).join('\n\n');
  await openApp(page, `---\ntitle: Report\nauthor: Ana\ncover: true\nfooter: "Page {page} of {pages}"\n---\n[[toc]]\n\n${parts}`);
  const pdf = await readPdf((await exportText(page)).path);
  expect(pdf.pages[0]).toContain('Report');
  expect(pdf.pages[0]).not.toContain('Page 1 of');
  expect(pdf.pages[1]).toContain(`Page 2 of ${pdf.numPages}`);
  expect(pdf.info.Author).toBe('Ana');
  // The contents says which page Part 5 is on; check it's where Part 5 really is
  const contents = pdf.pages[1];
  const listed = Number(/Part 5\s*[. ]*\s*(\d+)/.exec(contents.replace(/\s+/g, ' '))?.[1]);
  const actual = pdf.pages.findLastIndex(text => text.includes('Part 5')) + 1;
  expect(listed).toBe(actual);
});

test('slides typeset one landscape page per slide', async ({ page }) => {
  await openApp(page, '---\nmode: slides\n---\n# One\n\n---\n\n## Two\n\n---\n\n## Three');
  await setMarkdown(page, '---\nmode: slides\n---\n# One\n\n---\n\n## Two\n\n---\n\n## Three');
  const pdf = await readPdf((await exportText(page)).path);
  expect(pdf.numPages).toBe(3);
});
