import { expect, test } from '@playwright/test';
import { download, openApp, printPdf, readPdf } from './helpers.js';

const DECK = `---
mode: slides
---
# My talk

---

## Why

- Point one
- Point two

\`\`\`
--- inside code is not a separator
\`\`\`

---

## The end

Thanks.
`;

test('mode: slides makes one landscape page per slide', async ({ page }) => {
  await openApp(page, DECK);
  await expect(page.locator('#preview .slide')).toHaveCount(3);
  await expect(page.locator('#preview .slide').first()).toHaveClass(/title-slide/);
  await expect(page.locator('#pageCount')).toHaveText('3 slides');
  await expect(page.locator('#presentBtn')).toBeVisible();
  await expect(page.locator('#preview pre')).toContainText('--- inside code');

  const printed = await readPdf(await printPdf(page));
  expect(printed.numPages).toBe(3);
  expect(printed.pages[1]).toContain('Point one');

  const file = await download(page, () => page.locator('#downloadBtn').click());
  const image = await readPdf(file.path);
  expect(image.numPages).toBe(3);
});

test('the presenter moves through slides with the keyboard', async ({ page }) => {
  await openApp(page, DECK);
  await page.locator('#presentBtn').click();
  const presenter = page.locator('#presenter');
  await expect(presenter).toBeVisible();
  await expect(presenter.locator('.presenter-stage h1')).toHaveText('My talk');
  await page.keyboard.press('ArrowRight');
  await expect(presenter.locator('.presenter-stage h2')).toHaveText('Why');
  await page.keyboard.press('End');
  await expect(presenter.locator('.presenter-count')).toHaveText('3 / 3');
  await page.keyboard.press('Escape');
  await expect(presenter).toBeHidden();
});

test('overfull slides shrink to fit', async ({ page }) => {
  const items = Array.from({ length: 16 }, (_, i) => `- Item ${i + 1}`).join('\n');
  await openApp(page, `---\nmode: slides\n---\n## Crowded\n\n${items}`);
  const transform = await page.locator('.slide-content').evaluate(el => el.style.transform);
  expect(transform).toMatch(/scale\(0\.\d+\)/);
});

test('Present only appears for slides', async ({ page }) => {
  await openApp(page, '# Not slides');
  await expect(page.locator('#presentBtn')).toBeHidden();
});
