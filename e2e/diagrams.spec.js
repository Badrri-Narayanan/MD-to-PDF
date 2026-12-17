import { expect, test } from '@playwright/test';
import { download, headerPageCount, openApp, printPdf, readPdf, setMarkdown } from './helpers.js';

const DOC = `# Diagrams

\`\`\`mermaid
flowchart LR
  A[Write Markdown] --> B{Looks right?}
  B -- yes --> C[Export PDF]
  B -- no --> A
\`\`\`

\`\`\`chart
type: bar
title: Sales
| Quarter | 2025 | 2026 |
|---|---|---|
| Q1 | 10 | 14 |
| Q2 | 12 | 18 |
\`\`\`

The energy is $E = mc^2$, and

$$
\\int_0^1 x^2\\,dx = \\frac{1}{3}
$$
`;

test('diagrams, charts and math render, and export to both PDFs', async ({ page }) => {
  await openApp(page, DOC);
  const figures = page.locator('figure.diagram.rendered svg');
  await expect(figures).toHaveCount(2);
  await expect(page.locator('.diagram-legend span')).toHaveText(['2025', '2026']);
  await expect(page.locator('.math-block .katex-display')).toBeVisible();
  await expect(page.locator('span.math .katex')).toBeVisible();

  const printed = await readPdf(await printPdf(page));
  expect(printed.text).toContain('Write Markdown'); // diagram labels stay vector text when printed

  const expected = await headerPageCount(page);
  const file = await download(page, () => page.locator('#downloadBtn').click());
  const image = await readPdf(file.path);
  expect(image.numPages).toBe(expected);
});

test('a syntax error keeps the last drawing and explains the error', async ({ page }) => {
  await openApp(page, '```mermaid\nflowchart LR\n  A --> B\n```');
  await expect(page.locator('figure.diagram.rendered svg')).toBeVisible();
  await setMarkdown(page, '```mermaid\nflowchart LR\n  A -->\n```');
  await expect(page.locator('.diagram-error')).toContainText('line 2');
  await expect(page.locator('figure.diagram.stale svg')).toBeVisible();
});

test('changing the document style redraws diagrams in its colours', async ({ page }) => {
  await openApp(page, '```mermaid\nflowchart LR\n  A --> B\n```');
  const svg = page.locator('figure.diagram svg');
  await expect(svg).toBeVisible();
  const before = await svg.evaluate(el => el.outerHTML);
  await page.locator('#settingsBtn').click();
  await page.locator('label', { hasText: 'GitHub' }).click();
  await expect.poll(() => svg.evaluate(el => el.outerHTML)).not.toBe(before);
});
