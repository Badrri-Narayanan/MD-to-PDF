import { AVOID_SPLIT, MARGIN_MM, SLIDE_MM, pageMetrics } from './page.js';
import { formatRunning } from './running.js';

/** Width of the printable area in CSS px, so the PDF wraps lines like a real page. */
export function contentWidthPx(pageSize) {
  return pageMetrics(pageSize).contentWidth;
}

export function pdfOptions({ fileName, pageSize }) {
  if (pageSize === 'Slides') {
    // Each slide is exactly one page tall, so pages are cut between slides without help
    return {
      margin: 0,
      filename: `${fileName}.pdf`,
      image: { type: 'jpeg', quality: 0.96 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
      jsPDF: { unit: 'mm', format: [SLIDE_MM.width, SLIDE_MM.height], orientation: 'landscape' },
      pagebreak: { mode: ['legacy'] },
    };
  }
  const { vertical, horizontal } = MARGIN_MM;
  return {
    margin: [vertical, horizontal, vertical, horizontal],
    filename: `${fileName}.pdf`,
    image: { type: 'jpeg', quality: 0.96 },
    html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
    jsPDF: { unit: 'mm', format: pageSize.toLowerCase(), orientation: 'portrait' },
    pagebreak: { mode: ['css', 'legacy'], avoid: [...AVOID_SPLIT, 'tr'] },
  };
}

/** A detached copy of the preview, sized to the page and without on-screen decoration. */
export function createPdfSource(preview, pageSize) {
  const source = document.createElement('div');
  source.className = [...preview.classList].filter(c => c !== 'paper').join(' ');
  source.innerHTML = preview.innerHTML;
  source.querySelectorAll('.speaking').forEach(el => el.classList.remove('speaking'));
  Object.assign(source.style, {
    width: `${contentWidthPx(pageSize)}px`,
    background: '#fff',
    color: '#1f2328',
    padding: '0',
  });
  return source;
}

const RUNNING_FONT_PT = 8.5;
const RUNNING_GREY = 107;

/** Text as a PNG, for header/footer text that jsPDF's built-in fonts can't draw (non-Latin-1). */
function textImage(text) {
  const scale = 4;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = `${RUNNING_FONT_PT * scale * 96 / 72}px "Inter Variable", -apple-system, "Segoe UI", sans-serif`;
  ctx.font = font;
  canvas.width = Math.ceil(ctx.measureText(text).width) + 2;
  canvas.height = Math.ceil(RUNNING_FONT_PT * scale * 96 / 72 * 1.4);
  ctx.font = font;
  ctx.fillStyle = `rgb(${RUNNING_GREY},${RUNNING_GREY + 7},${RUNNING_GREY + 21})`;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 1, canvas.height / 2);
  return { url: canvas.toDataURL('image/png'), widthPx: canvas.width / scale, heightPx: canvas.height / scale };
}

/** Draws the header and footer on every page of a jsPDF document, and sets its metadata. */
export function stampRunning(pdf, { running, vars }) {
  pdf.setProperties({ title: vars.title || '', author: vars.author || '', creator: 'Markdown to PDF' });
  if (!running) return;
  const pages = pdf.internal.getNumberOfPages();
  const width = pdf.internal.pageSize.getWidth();
  const height = pdf.internal.pageSize.getHeight();
  const mmPerPx = 25.4 / 96;
  const draw = (text, y) => {
    if (!text) return;
    if (/[^\x20-\x7e\xa0-\xff]/.test(text)) {
      const img = textImage(text);
      const w = img.widthPx * mmPerPx;
      const h = img.heightPx * mmPerPx;
      pdf.addImage(img.url, 'PNG', (width - w) / 2, y - h / 2, w, h);
    } else {
      pdf.text(text, width / 2, y, { align: 'center', baseline: 'middle' });
    }
  };
  pdf.setFontSize(RUNNING_FONT_PT);
  pdf.setTextColor(RUNNING_GREY, RUNNING_GREY + 7, RUNNING_GREY + 21);
  for (let page = 1; page <= pages; page++) {
    if (running.skipFirst && page === 1) continue;
    pdf.setPage(page);
    const pageVars = { ...vars, page, pages };
    draw(running.header && formatRunning(running.header, pageVars), MARGIN_MM.vertical / 2);
    draw(running.footer && formatRunning(running.footer, pageVars), height - MARGIN_MM.vertical / 2);
  }
}

/**
 * Slides: each slide is drawn to its own canvas and becomes exactly one page. (Slicing one
 * tall drawing into pages, as for documents, can drift by a pixel and add a blank page.)
 */
async function exportSlides(source, { fileName, running, vars }) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  const host = document.createElement('div');
  Object.assign(host.style, { position: 'fixed', left: '-20000px', top: '0' });
  host.append(source);
  document.body.append(host);
  try {
    const pdf = new jsPDF({ unit: 'mm', format: [SLIDE_MM.width, SLIDE_MM.height], orientation: 'landscape' });
    const slides = [...source.querySelectorAll(':scope > .slide')];
    for (const [i, slide] of slides.entries()) {
      const canvas = await html2canvas(slide, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
      if (i > 0) pdf.addPage([SLIDE_MM.width, SLIDE_MM.height], 'landscape');
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.96), 'JPEG', 0, 0, SLIDE_MM.width, SLIDE_MM.height);
    }
    stampRunning(pdf, { running, vars });
    pdf.save(`${fileName}.pdf`);
  } finally {
    host.remove();
  }
}

/**
 * Renders the preview to a PDF and downloads it. The library is loaded on first use.
 * `prepare(source)` may adjust the copy that is rendered (e.g. turn diagrams into images).
 */
export async function exportPdf(preview, { fileName, pageSize, running = null, vars = {}, prepare }) {
  await document.fonts?.ready;
  const source = createPdfSource(preview, pageSize);
  await prepare?.(source);
  if (pageSize === 'Slides') {
    await exportSlides(source, { fileName, running, vars });
    return;
  }
  const { default: html2pdf } = await import('html2pdf.js');
  await html2pdf()
    .set(pdfOptions({ fileName, pageSize }))
    .from(source)
    .toPdf()
    .get('pdf')
    .then(pdf => stampRunning(pdf, { running, vars }))
    .save();
}

/** Opens the print dialog; it uses document.title as the default PDF file name. */
export function printDocument(fileName) {
  const original = document.title;
  document.title = fileName;
  window.print();
  document.title = original;
}
