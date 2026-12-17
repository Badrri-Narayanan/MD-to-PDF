import { expect, test } from '@playwright/test';
import { download, headerPageCount, openApp, printPdf, readPdf, setMarkdown } from './helpers.js';

const LONG = Array.from({ length: 30 }, (_, i) => `## Section ${i + 1}\n\n${'Lorem ipsum dolor sit amet. '.repeat(18)}`).join('\n\n');

test('the sample renders with a page count', async ({ page }) => {
  await openApp(page);
  await expect(page.locator('#preview h1')).toHaveText('Markdown to PDF');
  await expect(page.locator('#pageCount')).toHaveText(/\d+ pages?/);
});

test('the image PDF has as many pages as the header says', async ({ page }) => {
  await openApp(page, `# Long document\n\n${LONG}`);
  const expected = await headerPageCount(page);
  expect(expected).toBeGreaterThan(2);
  const file = await download(page, () => page.locator('#downloadBtn').click());
  const pdf = await readPdf(file.path);
  expect(pdf.numPages).toBe(expected);
});

test('printing produces selectable text', async ({ page }) => {
  await openApp(page);
  const pdf = await readPdf(await printPdf(page));
  expect(pdf.text).toContain('Markdown to PDF');
  expect(pdf.text).not.toContain('Listen to this document'); // app chrome is hidden in print
});

test('nothing is requested from another origin', async ({ page, baseURL }) => {
  const { requests } = await openApp(page);
  await setMarkdown(page, '# Hello\n\nWorld');
  const foreign = requests.filter(url => !url.startsWith(baseURL) && !/^(data|blob):/.test(url));
  expect(foreign).toEqual([]);
});

test('a footer from front matter appears in print and in the image PDF', async ({ page }) => {
  const body = Array.from({ length: 12 }, (_, i) => `## S${i}\n\n${'Words and more words. '.repeat(40)}`).join('\n\n');
  await openApp(page, `---\ntitle: Footer test\nfooter: "Page {page} of {pages}"\n---\n# Doc\n\n${body}`);
  const printed = await readPdf(await printPdf(page));
  expect(printed.numPages).toBeGreaterThan(1);
  expect(printed.pages[1]).toContain(`Page 2 of ${printed.numPages}`);

  const file = await download(page, () => page.locator('#downloadBtn').click());
  const image = await readPdf(file.path);
  expect(image.pages[0]).toContain(`Page 1 of ${image.numPages}`);
  expect(image.info.Title).toBe('Footer test');
});
