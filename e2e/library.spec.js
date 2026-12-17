import { expect, test } from '@playwright/test';
import { download, openApp, setMarkdown } from './helpers.js';

const file = (name, text) => ({ name, mimeType: 'text/markdown', buffer: Buffer.from(text) });

test('opening files adds documents instead of replacing the current one', async ({ page }) => {
  await openApp(page, '# My draft\n\nDo not lose this.');
  await page.locator('#fileInput').setInputFiles([file('one.md', '# One'), file('two.md', '# Two')]);
  await expect(page.locator('#preview h1')).toHaveText('Two');
  await expect(page.locator('#fileName')).toHaveValue('two');

  await page.locator('#libraryBtn').click();
  const rows = page.locator('.doc-row .doc-open b');
  await expect(rows).toHaveText(['two', 'one', 'My draft']);
  await rows.filter({ hasText: 'My draft' }).click();
  await expect(page.locator('#editor')).toHaveValue('# My draft\n\nDo not lose this.');
});

test('documents survive a reload', async ({ page }) => {
  await openApp(page, '# Persisted');
  await page.waitForTimeout(600); // autosave
  await page.reload();
  await expect(page.locator('#preview h1')).toHaveText('Persisted');
  await expect(page.locator('#fileName')).toHaveValue('Persisted');
});

test('a deleted document can be brought back', async ({ page }) => {
  await openApp(page, '# Keep');
  await page.locator('#libraryBtn').click();
  await page.locator('#newDocBtn').click();
  await expect(page.locator('#editor')).toHaveValue('');
  await setMarkdown(page, '# Doomed');
  await page.locator('#libraryBtn').click();
  await page.locator('.doc-row', { hasText: 'Doomed' }).hover();
  await page.locator('.doc-row', { hasText: 'Doomed' }).getByLabel('Delete').click();
  await expect(page.locator('#toast')).toContainText('Deleted "Doomed"');
  await expect(page.locator('#preview h1')).toHaveText('Keep');
  await page.locator('.toast-action').click();
  await expect(page.locator('#preview h1')).toHaveText('Doomed');
});

test('an earlier version can be restored and the restore undone', async ({ page }) => {
  await openApp(page, '# Version one');
  await setMarkdown(page, `# Version two\n\n${'x'.repeat(2100)}`); // large change: snapshot of v1
  await page.locator('#libraryBtn').click();
  await page.locator('.doc-row.current').getByLabel('History').click();
  const dialog = page.locator('#historyDialog');
  await expect(dialog).toBeVisible();
  await dialog.locator('.history-list button', { hasText: 'Before a large change' }).click();
  await expect(dialog.locator('.history-preview h1')).toHaveText('Version one');
  await dialog.getByText('Restore this version').click();
  await expect(page.locator('#preview h1')).toHaveText('Version one');
  await page.locator('#editor').focus();
  await page.keyboard.press('ControlOrMeta+z');
  await expect(page.locator('#preview h1')).toHaveText('Version two');
});

test('Save .md downloads the Markdown where files cannot be saved in place', async ({ page }) => {
  await page.addInitScript(() => { delete window.showSaveFilePicker; delete window.showOpenFilePicker; });
  await openApp(page, '# Saved doc\n\nBody');
  await page.locator('#libraryBtn').click();
  const saved = await download(page, () => page.locator('#saveMdBtn').click());
  expect(saved.name).toBe('Saved doc.md');
});

test('the last keystrokes survive closing the tab straight away', async ({ page }) => {
  await openApp(page, '# A');
  await page.locator('#editor').evaluate(el => {
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
    document.execCommand('insertText', false, ' typed');
  });
  await page.reload();
  await expect(page.locator('#preview h1')).toHaveText('A typed');
});
