import { chartToMermaid } from '../lib/chart.js';
import { createLru } from '../lib/lru.js';
import { escapeHtml } from '../lib/escape.js';

const DEBOUNCE_MS = 250;

let mermaidPromise = null;
/** Mermaid is large; it loads the first time a document has a diagram. */
export function loadMermaid() {
  mermaidPromise ??= import('mermaid').then(({ default: mermaid }) => {
    // deterministic: lay text out from Mermaid's font tables rather than measuring it, so the
    // same source always gives the same SVG (and the same page breaks)
    mermaid.initialize({ securityLevel: 'strict', deterministic: true });
    return mermaid;
  });
  return mermaidPromise;
}

const hash = text => {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};

/** The Mermaid source for a placeholder: Mermaid as written, or a chart converted to Mermaid. */
export function diagramSource(figure) {
  const text = figure.querySelector('.diagram-src code')?.textContent ?? '';
  if (figure.dataset.kind !== 'chart') return { source: text, series: null };
  const chart = chartToMermaid(text);
  return { source: chart.source, series: chart.type === 'pie' ? null : chart.series };
}

/**
 * Renders diagram placeholders (```mermaid and ```chart) to SVG. Rendered SVG is cached by
 * theme and source, so an unchanged diagram is redrawn instantly; new ones render one at a
 * time after a short pause. While a diagram has a syntax error, its last good drawing stays,
 * dimmed, above the error.
 */
export function createDiagramHydrator({ getTheme, render: renderOverride } = {}) {
  const cache = createLru(100);
  const lastGood = new Map(); // source line -> svg, for showing while the source has errors
  let queue = Promise.resolve();

  async function renderSvg(source, theme) {
    if (renderOverride) return renderOverride(source, theme);
    const mermaid = await loadMermaid();
    const { svg } = await mermaid.render(`mmd-${hash(theme.key + source)}`, source, { config: theme.config });
    return svg;
  }

  function show(figure, svg, { error, series, palette } = {}) {
    let out = figure.querySelector('.diagram-render');
    if (!out) {
      out = document.createElement('div');
      out.className = 'diagram-render';
      figure.append(out);
    }
    out.innerHTML = svg || '';
    figure.classList.toggle('stale', Boolean(error && svg));
    figure.classList.toggle('rendered', Boolean(svg));
    figure.querySelector('.diagram-error')?.remove();
    figure.querySelector('figcaption.diagram-legend')?.remove();
    if (error) {
      const box = document.createElement('div');
      box.className = 'diagram-error';
      box.setAttribute('role', 'note');
      box.innerHTML = `<b>Diagram error</b><pre>${escapeHtml(error)}</pre>`;
      figure.append(box);
    }
    if (series?.length > 1 && svg && !error) {
      const legend = document.createElement('figcaption');
      legend.className = 'diagram-legend';
      legend.innerHTML = series.map((name, i) =>
        `<span><i style="background:${palette[i % palette.length]}"></i>${escapeHtml(name)}</span>`).join('');
      figure.append(legend);
    }
    figure.dispatchEvent(new CustomEvent('diagram-rendered', { bubbles: true }));
  }

  async function hydrateFigure(figure) {
    const theme = getTheme();
    const line = figure.dataset.line;
    let source;
    let series;
    try {
      ({ source, series } = diagramSource(figure));
    } catch (err) {
      show(figure, lastGood.get(line), { error: err.message });
      return;
    }
    const key = `${theme.key}\0${source}`;
    const cached = cache.get(key);
    if (cached !== undefined) {
      if (cached.error) show(figure, lastGood.get(line), { error: cached.error });
      else {
        show(figure, cached.svg, { series, palette: theme.palette });
        if (line !== undefined) lastGood.set(line, cached.svg);
      }
      return;
    }

    if (lastGood.has(line)) show(figure, lastGood.get(line), {}); // keep the old drawing up meanwhile
    figure.classList.add('pending');
    await new Promise(resolve => setTimeout(resolve, figure.dataset.immediate ? 0 : DEBOUNCE_MS));
    if (!figure.isConnected) return; // replaced by a newer edit while waiting

    queue = queue.then(async () => {
      if (!figure.isConnected) return;
      let result;
      try {
        result = { svg: await renderSvg(source, theme) };
      } catch (err) {
        result = { error: (err?.message || String(err)).replace(/^Error at /, 'At ') };
      }
      cache.set(key, result);
      figure.classList.remove('pending');
      if (!figure.isConnected) return;
      if (result.error) show(figure, lastGood.get(line), { error: result.error });
      else {
        if (line !== undefined) lastGood.set(line, result.svg);
        show(figure, result.svg, { series, palette: theme.palette });
      }
    });
    await queue;
  }

  const pending = new Set();
  function hydrate(figure) {
    const job = hydrateFigure(figure).finally(() => pending.delete(job));
    pending.add(job);
    return job;
  }

  return {
    selector: 'figure.diagram',
    hydrate,
    /** Resolves once every diagram being drawn has finished (used before exporting). */
    settled: () => Promise.all([...pending]),
    render: renderSvg,
  };
}
