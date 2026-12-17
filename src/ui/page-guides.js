import { pageBreaks } from '../lib/page-breaks.js';
import { AVOID_SPLIT, PAGE_BREAK_SELECTOR } from '../lib/page.js';
import { offsetWithin } from './doc-links.js';

const AVOID_SELECTOR = AVOID_SPLIT.join(', ');
// Changes that can't move a page break: filling in page numbers, the read-aloud highlight
const IGNORED_MUTATIONS = '.toc-page';

/**
 * Dashed lines over the preview where the PDF's pages will break, plus the page count.
 * The overlay sits beside the document (not inside it), so it never reaches the PDF.
 * `onBreaks` receives the break offsets (or null when pages aren't shown) after each pass.
 */
export function initPageGuides({ preview, overlay, getPage, isFluid, isSlides = () => false, onCount, onBreaks = () => {} }) {
  let enabled = true;
  let frame = 0;

  function measure(pageHeight) {
    const blocks = [];
    for (const el of preview.children) {
      const top = offsetWithin(el, preview);
      const avoid = el.matches(AVOID_SELECTOR) || !!el.querySelector('img');
      // A table taller than a page breaks between rows, like the PDF export
      if (el.tagName === 'TABLE' && el.offsetHeight > pageHeight) {
        for (const row of el.rows) {
          const rowTop = offsetWithin(row, preview);
          blocks.push({ top: rowTop, bottom: rowTop + row.offsetHeight, avoid: true, forceBreak: false });
        }
        continue;
      }
      blocks.push({ top, bottom: top + el.offsetHeight, avoid, forceBreak: el.matches(PAGE_BREAK_SELECTOR) });
    }
    return blocks;
  }

  function draw() {
    frame = 0;
    // Hidden pane (Markdown-only view) or fluid phone layout: nothing meaningful to measure
    if (isSlides()) {
      overlay.replaceChildren();
      onCount(null);
      onBreaks(null);
      return;
    }
    if (!preview.offsetParent || isFluid()) {
      overlay.replaceChildren();
      onCount(null);
      onBreaks(null);
      return;
    }
    const pageHeight = getPage().contentHeight;
    const breaks = pageBreaks(measure(pageHeight), pageHeight);
    onCount(breaks.length + 1);
    onBreaks(breaks);
    if (!enabled) {
      overlay.replaceChildren();
      return;
    }
    const offset = preview.offsetTop + parseFloat(getComputedStyle(preview).paddingTop);
    overlay.replaceChildren(...breaks.map((y, i) => {
      const guide = document.createElement('div');
      guide.className = 'page-guide';
      guide.style.top = `${offset + y}px`;
      guide.dataset.page = `Page ${i + 2}`;
      return guide;
    }));
  }

  const refresh = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };

  const relevant = record => {
    const target = record.target.nodeType === Node.ELEMENT_NODE ? record.target : record.target.parentElement;
    return !target?.closest(IGNORED_MUTATIONS);
  };

  new ResizeObserver(refresh).observe(preview);
  new MutationObserver(records => { if (records.some(relevant)) refresh(); })
    .observe(preview, { childList: true, subtree: true, characterData: true });
  refresh();

  return {
    refresh,
    setEnabled(on) {
      enabled = on;
      refresh();
    },
  };
}
