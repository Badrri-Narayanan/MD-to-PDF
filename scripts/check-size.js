// Fails when the JavaScript loaded on first visit grows past the budget. Heavy libraries
// (PDF export, diagrams, math, Typst) must stay in lazily imported chunks.
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

// Initial JS was 83.5 KB gzip when the site became code-split; this leaves room for app code.
const BUDGET_GZIP_BYTES = 140 * 1024;
const DIST = 'dist';

const html = await readFile(join(DIST, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<(?:script[^>]*src|link[^>]*rel="modulepreload"[^>]*href)="\.?\/?([^"]+\.js)"/g)].map(m => m[1]);
if (!scripts.length) throw new Error('No scripts found in dist/index.html; run `npm run build` first.');

let total = 0;
for (const file of new Set(scripts)) {
  const size = gzipSync(await readFile(join(DIST, file))).length;
  total += size;
  console.log(`${(size / 1024).toFixed(1).padStart(8)} KB  ${file}`);
}
console.log(`${(total / 1024).toFixed(1).padStart(8)} KB  initial JS (gzip), budget ${BUDGET_GZIP_BYTES / 1024} KB`);
if (total > BUDGET_GZIP_BYTES) {
  console.error('Initial JavaScript is over budget. Move the new dependency behind a dynamic import().');
  process.exit(1);
}
