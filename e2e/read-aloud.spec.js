import { expect, test } from '@playwright/test';
import { openApp } from './helpers.js';

/** A fake speech engine that records utterances and reports word boundaries on demand. */
const FAKE_SPEECH = () => {
  const spoken = [];
  window.__spoken = spoken;
  class FakeUtterance { constructor(text) { this.text = text; } }
  window.SpeechSynthesisUtterance = FakeUtterance;
  const synth = {
    speak(u) { spoken.push(u); },
    cancel() {}, pause() {}, resume() {},
    getVoices: () => [{ name: 'Test', lang: 'en-US', voiceURI: 'test', default: true }],
    addEventListener() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
};

test('reads sentence by sentence, highlighting the word being spoken', async ({ page }) => {
  await page.addInitScript(FAKE_SPEECH);
  const long = `${'This is a sentence that goes on for a while. '.repeat(8)}`.trim();
  await openApp(page, `# Title\n\n${long}`);
  await page.locator('#playBtn').click();
  await expect.poll(() => page.evaluate(() => window.__spoken.at(-1)?.text)).toBe('Title');
  await page.evaluate(() => window.__spoken.at(-1).onend());
  await expect.poll(() => page.evaluate(() => window.__spoken.at(-1).text.length)).toBeLessThanOrEqual(220);

  await page.evaluate(() => window.__spoken.at(-1).onboundary({ name: 'word', charIndex: 5, charLength: 2 }));
  const word = await page.evaluate(() => [...CSS.highlights.get('spoken-word')][0].toString());
  expect(word).toBe('is');
});

test('double-clicking a word starts reading from that word', async ({ page }) => {
  await page.addInitScript(FAKE_SPEECH);
  await openApp(page, 'Alpha beta gamma delta.');
  const p = page.locator('#preview p');
  const box = await p.evaluate(el => {
    const range = document.createRange();
    const text = el.firstChild;
    range.setStart(text, 12);
    range.setEnd(text, 13);
    const r = range.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await page.mouse.dblclick(box.x, box.y);
  await expect.poll(() => page.evaluate(() => window.__spoken.at(-1)?.text)).toBe('gamma delta.');
});

test('media keys and the lock screen get controls and the title', async ({ page }) => {
  await page.addInitScript(FAKE_SPEECH);
  await openApp(page, '# Lock screen\n\nText.');
  await page.locator('#playBtn').click();
  await expect.poll(() => page.evaluate(() => navigator.mediaSession.metadata?.title)).toBe('Lock screen');
  expect(await page.evaluate(() => navigator.mediaSession.playbackState)).toBe('playing');
});
