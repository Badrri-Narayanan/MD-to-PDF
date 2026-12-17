import { expect, test } from '@playwright/test';
import { openApp } from './helpers.js';

test('a diagram can be edited in the pop-out editor and the edit undone', async ({ page }) => {
  await openApp(page, '# Doc\n\n```mermaid\nflowchart LR\n  A[Old label] --> B\n```\n\nAfter.');
  const figure = page.locator('figure.diagram.rendered');
  await expect(figure.locator('svg')).toContainText('Old label');
  await figure.hover();
  await page.locator('#diagramEditBtn').click();

  const dialog = page.locator('#diagramDialog');
  await expect(dialog.locator('.diagram-source')).toHaveValue('flowchart LR\n  A[Old label] --> B');
  await dialog.locator('.diagram-source').fill('flowchart LR\n  A[New label] --> B');
  await expect(dialog.locator('.diagram-live svg')).toContainText('New label');
  await dialog.getByRole('button', { name: 'Apply' }).click();

  await expect(page.locator('#editor')).toHaveValue('# Doc\n\n```mermaid\nflowchart LR\n  A[New label] --> B\n```\n\nAfter.');
  await expect(page.locator('figure.diagram svg')).toContainText('New label');
  await page.locator('#editor').focus();
  await page.keyboard.press('ControlOrMeta+z');
  await expect(page.locator('figure.diagram svg')).toContainText('Old label');
});

test('Insert diagram adds a chart from a template at the cursor', async ({ page }) => {
  await openApp(page, 'First paragraph.');
  await page.locator('#editor').evaluate(el => el.setSelectionRange(el.value.length, el.value.length));
  await page.locator('#insertDiagramBtn').click();
  const dialog = page.locator('#diagramDialog');
  await dialog.locator('.diagram-templates').selectOption({ label: 'Bar chart (from a table)' });
  await expect(dialog.locator('.diagram-live svg')).toBeVisible();
  await dialog.getByRole('button', { name: 'Apply' }).click();
  await expect(page.locator('#editor')).toHaveValue(/^First paragraph\.\n\n```chart\ntype: bar/);
  await expect(page.locator('figure.diagram[data-kind="chart"] svg')).toBeVisible();
});

test('errors show in the editor while typing', async ({ page }) => {
  await openApp(page, '```mermaid\nflowchart LR\n  A --> B\n```');
  await page.locator('figure.diagram.rendered').dblclick();
  const dialog = page.locator('#diagramDialog');
  await dialog.locator('.diagram-source').fill('flowchart LR\n  A -->');
  await expect(dialog.locator('.diagram-status.error')).toContainText('line 2');
});
