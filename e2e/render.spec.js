import { expect, test } from '@playwright/test';
import { openApp } from './helpers.js';

test('typing re-renders only the edited block', async ({ page }) => {
  await openApp(page, '# Title\n\nFirst paragraph\n\nSecond paragraph\n');
  await page.locator('#preview p').first().evaluate(el => { el.dataset.marker = 'kept'; });
  const editor = page.locator('#editor');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.type(' more');
  await expect(page.locator('#preview p').nth(1)).toHaveText('Second paragraph more');
  await expect(page.locator('#preview p').first()).toHaveAttribute('data-marker', 'kept');
});

test('an indent can be undone', async ({ page }) => {
  await openApp(page, 'line');
  const editor = page.locator('#editor');
  await editor.click();
  await editor.evaluate(el => el.setSelectionRange(0, 0));
  await page.keyboard.press('Tab');
  await expect(editor).toHaveValue('  line');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(editor).toHaveValue('line');
});
