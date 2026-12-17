const PAGE_MM = { A4: { width: 210, height: 297 }, Letter: { width: 215.9, height: 279.4 } };
export const MARGIN_MM = { vertical: 16, horizontal: 15 };
const CSS_PX_PER_MM = 96 / 25.4;

/** Blocks kept whole on one page when they fit (page guides and PDF export use the same list). */
export const AVOID_SPLIT = ['pre', 'table', 'blockquote', 'img', '.callout', '.cover', 'figure.diagram', '.math-block', '.toc'];
/** Elements after which a new page starts. */
export const PAGE_BREAK_SELECTOR = '.page-break, .html2pdf__page-break';

const px = mm => mm * CSS_PX_PER_MM;

/** Page and printable-area sizes in CSS px, matching the PDF's page format and margins. */
export function pageMetrics(pageSize) {
  const page = PAGE_MM[pageSize];
  if (!page) throw new Error(`Unknown page size: ${pageSize}`);
  return {
    width: px(page.width),
    height: px(page.height),
    marginX: px(MARGIN_MM.horizontal),
    marginY: px(MARGIN_MM.vertical),
    contentWidth: px(page.width - 2 * MARGIN_MM.horizontal),
    contentHeight: px(page.height - 2 * MARGIN_MM.vertical),
  };
}
