import { describe, expect, it, vi } from 'vitest';
import { contentWidthPx, createPdfSource, exportPdf, pdfOptions, stampRunning } from '../src/lib/pdf.js';
import { formatRunning, pageCss, runningCssContent, runningFromMeta } from '../src/lib/running.js';

const fakePdf = {
  pages: 2,
  calls: [],
  internal: {
    getNumberOfPages: () => fakePdf.pages,
    pageSize: { getWidth: () => 210, getHeight: () => 297 },
  },
  setProperties: vi.fn(),
  setFontSize: vi.fn(),
  setTextColor: vi.fn(),
  setPage(n) { this.calls.push(['page', n]); },
  text(text) { this.calls.push(['text', text]); },
  addImage() { this.calls.push(['image']); },
};
const worker = {
  set: vi.fn(() => worker),
  from: vi.fn(() => worker),
  toPdf: vi.fn(() => worker),
  get: vi.fn(() => worker),
  then: vi.fn(fn => { fn(fakePdf); return worker; }),
  save: vi.fn(() => Promise.resolve()),
};
vi.mock('html2pdf.js', () => ({ default: () => worker }));

function previewElement() {
  const preview = document.createElement('article');
  preview.className = 'doc paper sans';
  preview.innerHTML = '<h1>Title</h1><p class="speaking">Being read</p>';
  return preview;
}

describe('contentWidthPx', () => {
  it('is the page width minus 15mm margins, in CSS px', () => {
    expect(contentWidthPx('A4')).toBeCloseTo(680.3, 1);
    expect(contentWidthPx('Letter')).toBeCloseTo(702.6, 1);
  });

  it('rejects unknown page sizes', () => {
    expect(() => contentWidthPx('A3')).toThrow('Unknown page size: A3');
  });
});

describe('pdfOptions', () => {
  it('sets the file name and page format', () => {
    const options = pdfOptions({ fileName: 'report', pageSize: 'Letter' });
    expect(options.filename).toBe('report.pdf');
    expect(options.jsPDF).toMatchObject({ unit: 'mm', format: 'letter' });
  });
});

describe('createPdfSource', () => {
  it('copies the content without on-screen decoration', () => {
    const preview = previewElement();
    const source = createPdfSource(preview, 'A4');
    expect(source.className).toBe('doc sans');
    expect(source.querySelector('h1').textContent).toBe('Title');
    expect(source.querySelector('.speaking')).toBeNull();
    expect(source.style.width).toBe(`${contentWidthPx('A4')}px`);
  });

  it('leaves the preview untouched', () => {
    const preview = previewElement();
    createPdfSource(preview, 'A4');
    expect(preview.querySelector('.speaking')).not.toBeNull();
  });
});

describe('exportPdf', () => {
  it('renders the preview with html2pdf and saves it', async () => {
    await exportPdf(previewElement(), { fileName: 'notes', pageSize: 'A4' });
    expect(worker.set).toHaveBeenCalledWith(expect.objectContaining({ filename: 'notes.pdf' }));
    expect(worker.from.mock.calls[0][0].querySelector('h1').textContent).toBe('Title');
    expect(worker.save).toHaveBeenCalled();
  });
});

describe('running header and footer', () => {
  it('fills templates', () => {
    expect(formatRunning('{title} · {page}/{pages}', { title: 'T', page: 2, pages: 5 })).toBe('T · 2/5');
  });

  it('turns templates into CSS content with page counters', () => {
    expect(runningCssContent('Page {page} of {pages}', {})).toBe('"Page " counter(page) " of " counter(pages)');
    expect(runningCssContent('{title}', { title: 'Say "hi"' })).toBe('"Say \\"hi\\""');
  });

  it('builds the @page rule, skipping the cover page', () => {
    const running = runningFromMeta({ footer: '{page}', cover: true });
    const css = pageCss('A4', running, {});
    expect(css).toContain('@bottom-center { content: counter(page);');
    expect(css).toContain('@page :first');
    expect(pageCss('Letter', null, {})).toBe('@page { size: Letter; }');
  });

  it('is off unless the front matter sets one', () => {
    expect(runningFromMeta({ title: 'x' })).toBeNull();
  });

  it('stamps every page of the PDF except a cover', () => {
    fakePdf.calls = [];
    fakePdf.pages = 3;
    stampRunning(fakePdf, { running: { footer: '{page} / {pages}', skipFirst: true }, vars: { title: 'Doc' } });
    expect(fakePdf.calls.filter(c => c[0] === 'text').map(c => c[1])).toEqual(['2 / 3', '3 / 3']);
    expect(fakePdf.setProperties).toHaveBeenCalledWith(expect.objectContaining({ title: 'Doc' }));
  });
});
