import { renderBlocks } from './markdown.js';
import { footnotesBlock, prepareTokens, setMathEnabled, tokenContext } from './md-extensions.js';
import { splitFrontMatter } from './front-matter.js';
import { escapeHtml } from './escape.js';
import { groupSlides, isSlides } from './slides.js';

function coverBlock(meta, lastLine) {
  const field = (name, cls) => (meta[name] ? `<p class="${cls}">${escapeHtml(meta[name])}</p>` : '');
  const html = `<section class="cover">${field('title', 'cover-title')}${field('subtitle', 'cover-subtitle')}`
    + `${field('author', 'cover-author')}${field('date', 'cover-date')}</section><div class="page-break cover-break"></div>`;
  return { key: `cover\0${html}`, line: 0, endLine: Math.max(0, lastLine), html };
}

/**
 * Everything the preview shows for a source text: front matter, then the Markdown blocks,
 * with a cover page first when `cover: true`, and the footnotes last. With `mode: slides`
 * the blocks are grouped into slides.
 *
 * @returns {{ meta: object, blocks: object[], lineCount: number }}
 */
export function parseDocument(source) {
  const { meta, body, lineOffset } = splitFrontMatter(source);
  setMathEnabled(meta.math !== false);
  const blocks = renderBlocks(body, { lineOffset, prepare: prepareTokens, context: tokenContext });
  const lineCount = source.split('\n').length;
  const slides = isSlides(meta);
  if (meta.cover === true && !slides) blocks.unshift(coverBlock(meta, lineOffset - 1));
  const notes = footnotesBlock();
  if (notes) {
    // In slides, the footnotes get a slide of their own
    if (slides) blocks.push({ key: 'hr\0footnotes', token: { type: 'hr' }, line: lineCount - 1, endLine: lineCount - 1, html: '' });
    blocks.push({ ...notes, line: lineCount - 1, endLine: lineCount - 1 });
  }
  return { meta, blocks: slides ? groupSlides(blocks) : blocks, lineCount, slides };
}
