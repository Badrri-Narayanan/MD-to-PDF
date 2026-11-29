/**
 * Where the PDF's pages will break, as offsets from the top of the content, approximating
 * html2pdf: content is sliced every `pageHeight`, except that a block marked `avoid` that
 * would straddle a break (and fits on one page) moves whole to the next page, and a
 * `forceBreak` block (a .page-break) starts a new page after it.
 *
 * @param {{top: number, bottom: number, avoid: boolean, forceBreak: boolean}[]} blocks in document order
 */
export function pageBreaks(blocks, pageHeight) {
  const breaks = [];
  const contentEnd = Math.max(0, ...blocks.map(b => b.bottom));
  let pageStart = 0;
  for (const block of blocks) {
    while (block.bottom > pageStart + pageHeight) {
      const fitsOnOnePage = block.bottom - block.top <= pageHeight;
      pageStart = block.avoid && fitsOnOnePage && block.top > pageStart ? block.top : pageStart + pageHeight;
      breaks.push(pageStart);
    }
    if (block.forceBreak && block.bottom < contentEnd) {
      pageStart = block.bottom;
      breaks.push(pageStart);
    }
  }
  return breaks;
}
