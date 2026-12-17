import { expect, test } from '@playwright/test';
import { openApp, printPdf, readPdf } from './helpers.js';

const para = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. '.repeat(14);
const sections = Array.from({ length: 6 }, (_, i) => `## Part ${i + 1}\n\n${para}\n\n${para}`).join('\n\n');

test('[[toc]] lists headings with the page each one is on', async ({ page }) => {
  await openApp(page, `# Report\n\n[[toc]]\n\n${sections}`);
  const pages = page.locator('.toc-item .toc-page');
  await expect(pages).toHaveCount(7);
  await expect(pages.first()).toHaveText('1');
  const numbers = (await pages.allTextContents()).map(Number);
  expect(numbers.at(-1)).toBeGreaterThan(1);
  expect([...numbers].sort((a, b) => a - b)).toEqual(numbers);

  // The printed PDF puts each heading on the page the contents says
  const pdf = await readPdf(await printPdf(page));
  for (const [i, expected] of numbers.entries()) {
    if (i === 0) continue; // "Report" is on page 1 with the contents itself
    // The contents on page 1 also says "Part n"; the heading itself is its last occurrence
    const onPage = pdf.pages.findLastIndex(text => text.includes(`Part ${i}`)) + 1;
    expect(onPage, `Part ${i}`).toBe(expected);
  }
});

test('front matter chooses the style and page size for this document only', async ({ page }) => {
  await openApp(page, '---\nstyle: academic\npage: letter\n---\n# Paper\n\nText');
  await expect(page.locator('#preview')).toHaveClass(/style-academic/);
  await page.locator('#settingsBtn').click();
  const styleGroup = page.locator('fieldset', { has: page.locator('input[name="docStyle"]') });
  await expect(styleGroup).toHaveClass(/overridden/);
  await expect(styleGroup.locator('.badge')).toBeVisible();
  await expect(page.locator('input[name="page"][value="Letter"]')).toBeChecked();

  // Another document without front matter goes back to the saved settings
  await page.locator('#editor').fill('# Plain');
  await expect(page.locator('#preview')).toHaveClass(/style-classic/);
  await expect(styleGroup).not.toHaveClass(/overridden/);
});

test('footnote links jump to the note and back', async ({ page }) => {
  await openApp(page, `Claim[^1].\n\n${para}\n\n${para}\n\n[^1]: The source.`);
  await page.locator('.fn-ref a').click();
  await expect(page.locator('#fn-1')).toBeInViewport();
  await page.locator('.fn-back').click();
  await expect(page.locator('#fnref-1')).toBeInViewport();
});
