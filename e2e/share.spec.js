import { expect, test } from '@playwright/test';
import { openApp } from './helpers.js';

test('a share link opens the document as a new one in another browser', async ({ page, browser, baseURL }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL });
  await openApp(page, '# Shared notes\n\nHello from another browser 👋');
  await page.waitForTimeout(500);
  await page.locator('#libraryBtn').click();
  await page.locator('#shareBtn').click();
  await expect(page.locator('#toast')).toContainText('Link copied');
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toMatch(/#d=[\w-]+$/);

  const other = await browser.newContext(); // a fresh profile: nothing stored yet
  const recipient = await other.newPage();
  await recipient.goto(link);
  await expect(recipient.locator('#preview h1')).toHaveText('Shared notes');
  await expect(recipient.locator('#preview p')).toHaveText('Hello from another browser 👋');
  expect(new URL(recipient.url()).hash).toBe('');

  // The sample is still there too: opening a link never overwrites
  await recipient.locator('#libraryBtn').click();
  await expect(recipient.locator('.doc-row')).toHaveCount(2);

  // Opening the same link again doesn't make a duplicate
  await recipient.goto(link);
  await expect(recipient.locator('#preview h1')).toHaveText('Shared notes');
  await recipient.locator('#libraryBtn').click();
  await expect(recipient.locator('.doc-row')).toHaveCount(2);
  await other.close();
});

test('a damaged link explains itself', async ({ page }) => {
  await page.goto('/#d=@@@');
  await expect(page.locator('#toast')).toContainText('damaged');
  await expect(page.locator('#preview h1')).toHaveText('Markdown to PDF');
});
