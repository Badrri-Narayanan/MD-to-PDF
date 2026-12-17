import { readFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

/** Opens the app and, when given, replaces the first document's text. */
export async function openApp(page, markdown) {
  const requests = [];
  page.on('request', req => requests.push(req.url()));
  await page.goto('/'); // every test runs in a fresh browser profile, so the library starts empty
  await expect(page.locator('#preview h1').first()).toBeVisible();
  if (markdown !== undefined) await setMarkdown(page, markdown);
  return { requests };
}

/** Replaces the editor's text the way typing would, and waits for the preview to catch up. */
export async function setMarkdown(page, markdown) {
  await page.locator('#editor').evaluate((el, text) => {
    el.value = text;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, markdown);
  await page.waitForTimeout(400);
}

/** Page count and text of a PDF. */
export async function readPdf(source) {
  const data = typeof source === 'string' ? await readFile(source) : source;
  const doc = await getDocument({ data: new Uint8Array(data), useSystemFonts: true }).promise;
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const content = await (await doc.getPage(i)).getTextContent();
    pages.push(content.items.map(item => item.str).join(' '));
  }
  const outline = await doc.getOutline();
  const meta = await doc.getMetadata();
  return { numPages: doc.numPages, pages, text: pages.join('\n'), outline: outline ?? [], info: meta.info };
}

/** Clicks something that downloads a file and returns its path and name. */
export async function download(page, trigger) {
  const [file] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), trigger()]);
  return { path: await file.path(), name: file.suggestedFilename() };
}

/** The app's printed output, as the print dialog's "Save as PDF" would produce it. */
export async function printPdf(page) {
  await page.emulateMedia({ media: 'print' });
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  await page.emulateMedia({ media: 'screen' });
  return pdf;
}

export function headerPageCount(page) {
  return page.locator('#pageCount').textContent().then(t => Number.parseInt(t, 10));
}

/** Downloads the PDF that matches the preview page for page (the image PDF). */
export async function downloadImagePdf(page) {
  await page.locator('#exportMenuBtn').click();
  return download(page, () => page.locator('#exportImageBtn').click());
}
