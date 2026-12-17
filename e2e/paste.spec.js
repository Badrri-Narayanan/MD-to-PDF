import { expect, test } from '@playwright/test';
import { download, headerPageCount, openApp, readPdf } from './helpers.js';

/** Pastes into the editor at its end, as the clipboard would. */
async function paste(page, { html, text, png }) {
  await page.locator('#editor').evaluate(async (el, data) => {
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
    const dt = new DataTransfer();
    if (data.html) dt.setData('text/html', data.html);
    if (data.text) dt.setData('text/plain', data.text);
    if (data.png) {
      const canvas = document.createElement('canvas');
      canvas.width = 120;
      canvas.height = 60;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#7c5cff';
      ctx.fillRect(0, 0, 120, 60);
      const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
      dt.items.add(new File([blob], 'screenshot.png', { type: 'image/png' }));
    }
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, { html, text, png });
}

test('a pasted image is stored in the browser and shown and exported', async ({ page }) => {
  await openApp(page, '# Pictures\n\n');
  await paste(page, { png: true });
  await expect(page.locator('#editor')).toHaveValue(/!\[screenshot\]\(local:[\w-]+\)$/);
  const img = page.locator('#preview img[data-local]');
  await expect(img).toHaveAttribute('src', /^blob:/);
  await expect.poll(() => img.evaluate(el => el.naturalWidth)).toBe(120);

  await page.reload(); // still there after a reload
  await expect(page.locator('#preview img[data-local]')).toHaveAttribute('src', /^blob:/);

  const expected = await headerPageCount(page);
  const file = await download(page, () => page.locator('#downloadBtn').click());
  expect((await readPdf(file.path)).numPages).toBe(expected);
});

test('spreadsheet cells become a Markdown table', async ({ page }) => {
  await openApp(page, '');
  await paste(page, { text: 'Name\tScore\nAna\t9\nBo\t7\n' });
  await expect(page.locator('#editor')).toHaveValue('| Name | Score |\n| --- | ---: |\n| Ana | 9 |\n| Bo | 7 |\n');
  await expect(page.locator('#preview table td')).toHaveCount(4);
});

test('formatted text becomes Markdown, with plain text one click away', async ({ page }) => {
  await openApp(page, '');
  await paste(page, { html: '<p>Hello <strong>world</strong></p>', text: 'Hello world' });
  await expect(page.locator('#editor')).toHaveValue('Hello **world**');
  await page.locator('.toast-action', { hasText: 'Paste as plain text' }).click();
  await expect(page.locator('#editor')).toHaveValue('Hello world');
});

test('a URL pasted over selected text makes a link', async ({ page }) => {
  await openApp(page, 'See the docs here.');
  await page.locator('#editor').evaluate(el => el.setSelectionRange(8, 12));
  await page.locator('#editor').evaluate(el => {
    const dt = new DataTransfer();
    dt.setData('text/plain', 'https://example.com/docs');
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await expect(page.locator('#editor')).toHaveValue('See the [docs](https://example.com/docs) here.');
});
