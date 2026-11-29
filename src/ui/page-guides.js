import { pageBreaks } from '../lib/page-breaks.js';

const AVOID_SELECTOR = 'pre, table, blockquote, img';
const BREAK_SELECTOR = '.page-break, .html2pdf__page-break';

/**
 * Dashed lines over the preview where the PDF's pages will break, plus the page count.
 * The overlay sits beside the document (not inside it), so it never reaches the PDF.
 */
export function initPageGuides({ preview, overlay, getPage, isFluid, onCount }) {
  let enabled = true;
  let frame = 0;

  function measure() {
    const paddingTop = parseFloat(getComputedStyle(preview).paddingTop);
    return [...preview.children].map(el => ({
      top: el.offsetTop - paddingTop,
      bottom: el.offsetTop - paddingTop + el.offsetHeight,
      avoid: el.matches(AVOID_SELECTOR) || !!el.querySelector('img'),
      forceBreak: el.matches(BREAK_SELECTOR),
    }));
  }

  function draw() {
    frame = 0;
    // Hidden pane (Markdown-only view) or fluid phone layout: nothing meaningful to measure
    if (!preview.offsetParent || isFluid()) {
      overlay.replaceChildren();
      onCount(null);
      return;
    }
    const breaks = pageBreaks(measure(), getPage().contentHeight);
    onCount(breaks.length + 1);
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

  new ResizeObserver(refresh).observe(preview);
  new MutationObserver(refresh).observe(preview, { childList: true, subtree: true });
  refresh();

  return {
    refresh,
    setEnabled(on) {
      enabled = on;
      refresh();
    },
  };
}
