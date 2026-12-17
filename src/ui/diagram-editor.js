import { chartToMermaid } from '../lib/chart.js';
import { DIAGRAM_TEMPLATES } from '../lib/diagram-templates.js';
import { fenceBodyRange } from '../lib/source-range.js';
import { escapeHtml } from '../lib/escape.js';
import { displayedSize, svgToPng } from '../lib/svg-raster.js';
import { insertText } from './editor.js';
import { downloadBlob } from './file-access.js';

const DEBOUNCE_MS = 250;

/**
 * A larger editor for one diagram: its source beside a live drawing, templates, and SVG/PNG
 * export. Apply writes the source back into the document as one undoable edit.
 */
export function initDiagramEditor({ dialog, editButton, insertButton, container, preview, editor, getTheme, render, onApplied, toast, getFileName }) {
  const source = dialog.querySelector('.diagram-source');
  const out = dialog.querySelector('.diagram-live');
  const status = dialog.querySelector('.diagram-status');
  const templates = dialog.querySelector('.diagram-templates');
  const title = dialog.querySelector('.diagram-dialog-title');

  templates.append(...DIAGRAM_TEMPLATES.map((t, i) => new Option(t.name, String(i))));

  let target = null; // { range } when editing a diagram, { at } when inserting one
  let kind = 'mermaid';
  let original = '';
  let timer = 0;
  let renderToken = 0;
  let lastSvg = '';

  async function draw() {
    const token = ++renderToken;
    let mermaidSource = source.value;
    try {
      if (kind === 'chart') mermaidSource = chartToMermaid(source.value).source;
      const svg = await render(mermaidSource, getTheme());
      if (token !== renderToken) return;
      lastSvg = svg;
      out.innerHTML = svg;
      out.classList.remove('stale');
      status.textContent = '';
      status.classList.remove('error');
    } catch (err) {
      if (token !== renderToken) return;
      out.classList.add('stale');
      status.innerHTML = `<b>Error</b> ${escapeHtml(err?.message || String(err))}`;
      status.classList.add('error');
    }
  }

  function scheduleDraw() {
    clearTimeout(timer);
    timer = setTimeout(draw, DEBOUNCE_MS);
  }

  function open({ body, diagramKind, heading }) {
    kind = diagramKind;
    original = body;
    source.value = body;
    title.textContent = heading;
    templates.value = '';
    out.innerHTML = '';
    lastSvg = '';
    status.textContent = '';
    dialog.showModal();
    source.focus();
    draw();
  }

  /** Opens the editor for a diagram in the preview. */
  function editFigure(figure) {
    const line = Number(figure.dataset.line);
    const endLine = Number(figure.dataset.lineEnd);
    const range = fenceBodyRange(editor.value, line, endLine);
    if (!range) return;
    target = { range };
    open({ body: range.text, diagramKind: figure.dataset.kind, heading: figure.dataset.kind === 'chart' ? 'Edit chart' : 'Edit diagram' });
  }

  /** Opens the editor with a template, to insert a new diagram at the cursor. */
  function insertNew() {
    target = { at: editor.selectionEnd };
    const first = DIAGRAM_TEMPLATES[0];
    open({ body: first.source, diagramKind: first.kind, heading: 'Insert diagram' });
    templates.value = '0';
  }

  function apply() {
    const body = source.value.replace(/\n+$/, '');
    // Close first: the editor is inert behind a modal dialog, and an edit made there could
    // not be undone
    dialog.close('applied');
    if (target?.range) {
      if (body !== original) {
        insertText(editor, target.range.replacement(body), { start: target.range.start, end: target.range.end });
      }
    } else if (target) {
      const before = editor.value.slice(0, target.at);
      const lead = !before || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
      insertText(editor, `${lead}\`\`\`${kind}\n${body}\n\`\`\`\n\n`, { start: target.at, end: target.at });
    }
    onApplied();
  }

  function cancel() {
    if (source.value !== original && !confirm('Discard your changes to this diagram?')) return;
    dialog.close('cancelled');
  }

  async function pngBlob() {
    const svg = out.querySelector('svg');
    if (!svg) throw new Error('Nothing drawn yet');
    const size = displayedSize(svg);
    const url = await svgToPng(svg, { ...size, scale: 3 });
    return (await fetch(url)).blob();
  }

  source.addEventListener('input', scheduleDraw);
  source.addEventListener('keydown', e => {
    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      source.setRangeText('  ', source.selectionStart, source.selectionEnd, 'end');
      scheduleDraw();
    }
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      apply();
    }
  });
  templates.addEventListener('change', () => {
    const t = DIAGRAM_TEMPLATES[Number(templates.value)];
    if (!t) return;
    if (source.value.trim() && source.value !== original && !confirm('Replace the source with this template?')) {
      templates.value = '';
      return;
    }
    kind = t.kind;
    source.value = t.source;
    draw();
  });
  dialog.addEventListener('cancel', e => {
    e.preventDefault();
    cancel();
  });
  dialog.querySelector('[data-action="apply"]').addEventListener('click', apply);
  dialog.querySelector('[data-action="cancel"]').addEventListener('click', cancel);
  dialog.querySelector('[data-action="svg"]').addEventListener('click', () => {
    if (!lastSvg) return;
    downloadBlob(new Blob([lastSvg], { type: 'image/svg+xml' }), `${getFileName()}-diagram.svg`);
  });
  dialog.querySelector('[data-action="png"]').addEventListener('click', async () => {
    try {
      downloadBlob(await pngBlob(), `${getFileName()}-diagram.png`);
    } catch (err) {
      toast(err.message);
    }
  });
  dialog.querySelector('[data-action="copy"]').addEventListener('click', async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob() })]);
      toast('Copied the diagram as an image');
    } catch {
      toast('This browser could not copy the image; use Export PNG instead');
    }
  });

  // An "Edit" chip beside the diagram under the pointer. It lives outside the document, so it
  // never reaches the PDF; a plain click on the diagram keeps selecting its source line.
  let hovered = null;
  function place(figure) {
    if (!figure.dataset.line) return;
    const box = figure.getBoundingClientRect();
    const host = container.getBoundingClientRect();
    editButton.style.top = `${box.top - host.top + container.scrollTop + 6}px`;
    editButton.style.left = `${box.right - host.left + container.scrollLeft - editButton.offsetWidth - 6}px`;
    editButton.hidden = false;
    hovered = figure;
  }
  preview.addEventListener('mouseover', e => {
    const figure = e.target.closest('figure.diagram');
    if (figure && figure !== hovered) place(figure);
  });
  preview.addEventListener('dblclick', e => {
    const figure = e.target.closest('figure.diagram');
    if (figure?.dataset.line) {
      e.stopPropagation();
      editFigure(figure);
    }
  }, true);
  container.addEventListener('mouseleave', () => {
    editButton.hidden = true;
    hovered = null;
  });
  new MutationObserver(() => {
    if (hovered && !hovered.isConnected) {
      editButton.hidden = true;
      hovered = null;
    }
  }).observe(preview, { childList: true });
  editButton.addEventListener('click', () => { if (hovered) editFigure(hovered); });
  // Keyboard: diagrams can be focused, and Enter opens the editor
  preview.addEventListener('keydown', e => {
    const figure = e.target.closest?.('figure.diagram');
    if (e.key !== 'Enter' || !figure || e.target !== figure || !figure.dataset.line) return;
    e.preventDefault();
    editFigure(figure);
  });
  const makeFocusable = () => preview.querySelectorAll('figure.diagram[data-line]:not([tabindex])').forEach(figure => {
    figure.tabIndex = 0;
    figure.title = 'Press Enter or double-click to edit this diagram';
  });
  new MutationObserver(makeFocusable).observe(preview, { childList: true });
  makeFocusable();
  insertButton.addEventListener('click', insertNew);

  return { editFigure, insertNew };
}
