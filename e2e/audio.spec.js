import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { download, openApp } from './helpers.js';

// Headless Chromium has no GPU, and the real voice is a 163 MB download, so the test stands in
// a WebGPU adapter and a worker that answers with a short tone per sentence.
const FAKE_VOICE = () => {
  Object.defineProperty(navigator, 'gpu', { value: { requestAdapter: async () => ({}) }, configurable: true });
  const RealWorker = window.Worker;
  window.__spoken = [];
  window.Worker = class {
    constructor(url, options) {
      if (!String(url).includes('tts')) return new RealWorker(url, options);
      this.listeners = [];
    }
    addEventListener(_, fn) { this.listeners.push(fn); }
    removeEventListener(_, fn) { this.listeners = this.listeners.filter(l => l !== fn); }
    terminate() {}
    postMessage(msg) {
      const reply = data => setTimeout(() => this.listeners.slice().forEach(fn => fn({ data })), 5);
      if (msg.type === 'load') {
        reply({ type: 'progress', loaded: 50, total: 100 });
        reply({ type: 'ready' });
      } else {
        window.__spoken.push(msg.text);
        reply({ type: 'audio', id: msg.id, samples: new Float32Array(2400).fill(0.1), rate: 24000 });
      }
    }
  };
};

test('audio export reads the document into a WAV file', async ({ page }) => {
  await page.addInitScript(FAKE_VOICE);
  await openApp(page, '# Title\n\nFirst sentence. Second sentence.');
  await page.locator('#exportMenuBtn').click();
  await expect(page.locator('#exportAudioBtn')).toBeVisible();
  await page.locator('#exportAudioBtn').click();
  const dialog = page.locator('#audioDialog');
  await expect(dialog).toContainText('163 MB');
  await expect(dialog.locator('.audio-estimate')).toContainText('of audio');
  const file = await download(page, () => dialog.getByRole('button', { name: /save audio/ }).click());
  expect(file.name).toBe('Title.wav');
  const wav = await readFile(file.path);
  expect(wav.subarray(0, 4).toString()).toBe('RIFF');
  expect(wav.readUInt32LE(24)).toBe(24000);
  // The heading and the paragraph (both sentences fit one piece): 2 tones of 2400 samples,
  // plus the pauses after them (600 ms after a heading, 250 ms after a paragraph)
  expect(wav.readUInt32LE(40) / 2).toBe(2 * 2400 + Math.round(0.6 * 24000) + Math.round(0.25 * 24000));
  expect(await page.evaluate(() => window.__spoken)).toEqual(['Title', 'First sentence. Second sentence.']);
});

test('audio export is hidden without WebGPU', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined, configurable: true }));
  await openApp(page);
  await page.locator('#exportMenuBtn').click();
  await expect(page.locator('#exportAudioBtn')).toBeHidden();
});
