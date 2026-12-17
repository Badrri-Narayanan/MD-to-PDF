import { lexTokens, walkTokens } from '../markdown.js';
import { prepareTokens, setMathEnabled } from '../md-extensions.js';
import { splitFrontMatter } from '../front-matter.js';
import { runningFromMeta } from '../running.js';
import { isSlides } from '../slides.js';
import { tocDepth } from '../toc.js';
import { svgToPng, displayedSize } from '../svg-raster.js';
import { createEmitter } from './emit.js';
import { BODY, preamble, sizesTable } from './template.js';
import { loadTypst } from './compiler.js';

const PT_PER_PX = 0.75;
const PLACEHOLDER_PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII='), c => c.charCodeAt(0));

const dataUrlBytes = url => Uint8Array.from(atob(url.split(',')[1] ?? ''), c => c.charCodeAt(0));

async function blobToPng(blob) {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext('2d').drawImage(bitmap, 0, 0);
  const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  return { bytes: new Uint8Array(await png.arrayBuffer()), width: bitmap.width, height: bitmap.height };
}

/** An image as PNG or JPEG bytes Typst can read, with its size in CSS px. */
async function imageFile(blob) {
  if (blob.type === 'image/jpeg') {
    const bitmap = await createImageBitmap(blob);
    return { bytes: new Uint8Array(await blob.arrayBuffer()), ext: 'jpg', width: bitmap.width, height: bitmap.height };
  }
  return { ...(await blobToPng(blob)), ext: 'png' };
}

/** A formula drawn by KaTeX at the body text size, as a PNG with its size and baseline. */
async function mathImage(tex, display, bodyPt) {
  const [{ default: katex }, { default: html2canvas }] = await Promise.all([import('katex'), import('html2canvas')]);
  await import('katex/dist/katex.min.css');
  const host = document.createElement('div');
  Object.assign(host.style, { position: 'fixed', left: '-20000px', top: '0', fontSize: `${bodyPt / PT_PER_PX}px`, background: '#fff', color: '#111', padding: '2px' });
  const holder = document.createElement(display ? 'div' : 'span');
  holder.style.display = 'inline-block';
  holder.innerHTML = katex.renderToString(tex, { displayMode: display, throwOnError: false, trust: false, strict: 'ignore', output: 'html' });
  const marker = document.createElement('span'); // sits on the baseline
  marker.style.cssText = 'display:inline-block;width:0;height:0;';
  host.append(holder, marker);
  document.body.append(host);
  try {
    await document.fonts?.ready;
    const box = holder.getBoundingClientRect();
    const baseline = Math.max(0, box.bottom - marker.getBoundingClientRect().top);
    const canvas = await html2canvas(holder, { scale: 3, backgroundColor: '#ffffff', logging: false });
    const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    return { bytes: new Uint8Array(await png.arrayBuffer()), ext: 'png', width: box.width, height: box.height, baseline };
  } finally {
    host.remove();
  }
}

/** An emoji drawn with the browser's emoji font, as a PNG with its size and baseline. */
async function emojiImage(char, bodyPt) {
  const scale = 4;
  const px = bodyPt / PT_PER_PX;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = `${px * scale}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  ctx.font = font;
  const m = ctx.measureText(char);
  const ascent = Math.ceil(m.actualBoundingBoxAscent || px * scale * 0.8);
  const descent = Math.ceil(m.actualBoundingBoxDescent || px * scale * 0.2);
  canvas.width = Math.max(1, Math.ceil(m.width));
  canvas.height = Math.max(1, ascent + descent);
  ctx.font = font;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(char, 0, ascent);
  const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  return { bytes: new Uint8Array(await png.arrayBuffer()), ext: 'png', width: canvas.width / scale, height: canvas.height / scale, baseline: descent / scale };
}

/** A diagram as drawn in the preview, as a PNG at 3× its displayed size. */
async function diagramImage(source, preview, zoom) {
  const figure = [...preview.querySelectorAll('figure.diagram')]
    .find(f => f.querySelector('.diagram-src code')?.textContent === source);
  const svg = figure?.querySelector('.diagram-render svg');
  if (!svg) return null;
  const size = displayedSize(svg, zoom);
  const bytes = dataUrlBytes(await svgToPng(svg, { ...size, scale: 3 }));
  return { bytes, ext: 'png', ...size };
}

/** Typst source for a Markdown document (exported for tests and debugging). */
export function typstSource(source, { docStyle, pageSize }) {
  const { meta, body } = splitFrontMatter(source);
  setMathEnabled(meta.math !== false);
  const tokens = lexTokens(body, prepareTokens);
  const footnoteDefs = new Map();
  walkTokens(tokens, t => { if (t.type === 'footnoteDef' && !footnoteDefs.has(t.id)) footnoteDefs.set(t.id, t); });
  const slides = isSlides(meta);
  const emitter = createEmitter({ footnoteDefs, tocDepth: tocDepth(meta), slides });
  const markup = emitter.blocks(tokens);
  const head = preamble({ docStyle, pageSize, meta, running: runningFromMeta(meta), slides });
  return { head, markup, requests: emitter.requests, notices: emitter.notices, meta };
}

/**
 * Typesets a document with Typst and returns the PDF bytes. The text is real text with
 * embedded fonts, headings become PDF bookmarks, and [[toc]] gets exact page numbers.
 * Line and page breaks differ from the preview, which a browser lays out.
 *
 * @returns {Promise<{ bytes: Uint8Array, notices: string[] }>}
 */
export async function exportTypstPdf({ source, docStyle, pageSize, preview, zoom = 1, getAsset, onProgress = () => {} }) {
  const typstReady = loadTypst(onProgress);
  const { head, markup, requests, notices } = typstSource(source, { docStyle, pageSize });
  const bodyPt = (BODY[docStyle] ?? BODY.classic).pt;

  onProgress(requests.length ? 'Preparing images…' : 'Typesetting…');
  const files = new Map();
  const sizes = new Map();
  let main = markup;
  for (const req of requests) {
    let file;
    try {
      if (req.kind === 'math') file = await mathImage(req.tex, req.display, bodyPt);
      else if (req.kind === 'emoji') file = await emojiImage(req.char, bodyPt);
      else if (req.kind === 'diagram') file = await diagramImage(req.source, preview, zoom);
      else if (req.source === 'local') {
        const blob = await getAsset(req.id);
        file = blob ? await imageFile(blob) : null;
      } else if (req.source === 'data') {
        file = await imageFile(await (await fetch(req.url)).blob());
      } else {
        const response = await fetch(req.url, { mode: 'cors' });
        if (!response.ok) throw new Error(String(response.status));
        file = await imageFile(await response.blob());
      }
    } catch (err) {
      console.warn('Could not include an image in the PDF', req.kind, err);
      file = null;
    }
    if (!file) {
      notices.add(req.kind === 'image' && req.source === 'remote'
        ? 'Some web images could not be fetched (the site may not allow it) and were left blank'
        : 'Some images could not be included');
      file = { bytes: PLACEHOLDER_PNG, ext: 'png', width: 1, height: 1 };
    }
    const path = req.path.replace(/\.(img|png)$/, `.${file.ext}`);
    if (path !== req.path) main = main.split(`"${req.path}"`).join(`"${path}"`);
    files.set(path, file.bytes);
    sizes.set(path, { width: file.width * PT_PER_PX, baseline: (file.baseline ?? 0) * PT_PER_PX });
  }

  const typst = await typstReady;
  onProgress('Typesetting…');
  try {
    for (const [path, bytes] of files) await typst.mapShadow(path, bytes);
    // sizes first: the helpers in the preamble look it up when they are defined
    const bytes = await typst.pdf({ mainContent: `${sizesTable(sizes)}\n${head}\n\n${main}\n` });
    if (!bytes) throw new Error('The typesetter produced no PDF');
    return { bytes, notices: [...notices] };
  } finally {
    await typst.resetShadow().catch(() => {});
  }
}
