import { describe, expect, it, vi } from 'vitest';
import { parseDocument } from '../src/lib/document.js';
import { blocksToHtml } from '../src/lib/markdown.js';
import { createDiagramHydrator } from '../src/ui/diagrams.js';
import { collectBlocks } from '../src/lib/speech-blocks.js';

function render(md) {
  const div = document.createElement('div');
  div.innerHTML = blocksToHtml(parseDocument(md).blocks);
  return div;
}

describe('math placeholders', () => {
  it('marks inline and display math, keeping the TeX', () => {
    const doc = render('Energy $E = mc^2$ here.\n\n$$\n\\int_0^1 x\\,dx\n$$\n');
    expect(doc.querySelector('span.math').dataset.tex).toBe('E = mc^2');
    expect(doc.querySelector('div.math-block').dataset.tex).toBe('\\int_0^1 x\\,dx');
  });

  it('leaves prices and escaped dollars alone', () => {
    for (const text of ['It costs $5 and $10.', 'Pay \\$x\\$ now', '$ spaced $', 'from $3 to $4']) {
      expect(render(text).querySelector('.math'), text).toBeNull();
    }
  });

  it('survives sanitizing and can be turned off', () => {
    expect(render('$<img src=x onerror=alert(1)>$').querySelector('img')).toBeNull();
    expect(render('---\nmath: false\n---\nA $x$ b').querySelector('.math')).toBeNull();
    expect(render('A $x$ b').querySelector('.math')).not.toBeNull();
  });

  it('is read aloud as "formula"', () => {
    const doc = render('Here $x^2$ is.');
    expect(collectBlocks(doc)[0].text).toBe('Here formula is.');
  });
});

describe('diagram placeholders', () => {
  it('turns mermaid and chart fences into unhighlighted figures', () => {
    const doc = render('```mermaid\nflowchart LR\n A-->B\n```\n\n```chart\n| a | b |\n|-|-|\n| x | 1 |\n```');
    const figures = doc.querySelectorAll('figure.diagram');
    expect([...figures].map(f => f.dataset.kind)).toEqual(['mermaid', 'chart']);
    expect(figures[0].querySelector('code').textContent).toBe('flowchart LR\n A-->B');
    expect(figures[0].querySelector('.hljs')).toBeNull();
  });
});

describe('diagram hydrator', () => {
  const theme = { key: 'classic', palette: ['#111', '#222'], config: {} };
  const figure = (source, kind = 'mermaid', line = '0') => {
    const el = document.createElement('figure');
    el.className = 'diagram';
    el.dataset.kind = kind;
    el.dataset.line = line;
    el.dataset.immediate = '1';
    el.innerHTML = '<pre class="diagram-src"><code></code></pre>';
    el.querySelector('code').textContent = source;
    document.body.append(el);
    return el;
  };

  it('renders once per source and theme, then serves the cache', async () => {
    const render = vi.fn(async src => `<svg><title>${src.length}</title></svg>`);
    const h = createDiagramHydrator({ getTheme: () => theme, render });
    const a = figure('graph A');
    await h.hydrate(a);
    expect(a.querySelector('.diagram-render svg')).not.toBeNull();
    expect(a.classList.contains('rendered')).toBe(true);
    const b = figure('graph A');
    await h.hydrate(b);
    expect(render).toHaveBeenCalledTimes(1);
  });

  it('keeps the last good drawing, dimmed, while the source has an error', async () => {
    const render = vi.fn(async src => {
      if (src.includes('bad')) throw new Error('Error at line 2: nope');
      return '<svg id="good"></svg>';
    });
    const h = createDiagramHydrator({ getTheme: () => theme, render });
    await h.hydrate(figure('ok', 'mermaid', '7'));
    const broken = figure('bad', 'mermaid', '7');
    await h.hydrate(broken);
    expect(broken.querySelector('#good')).not.toBeNull();
    expect(broken.classList.contains('stale')).toBe(true);
    expect(broken.querySelector('.diagram-error').textContent).toContain('At line 2: nope');
  });

  it('skips a figure replaced before its turn', async () => {
    const render = vi.fn(async () => '<svg></svg>');
    const h = createDiagramHydrator({ getTheme: () => theme, render });
    const el = figure('graph B');
    delete el.dataset.immediate;
    const job = h.hydrate(el);
    el.remove();
    await job;
    expect(render).not.toHaveBeenCalled();
  });

  it('shows chart errors and adds a legend for series', async () => {
    const render = vi.fn(async () => '<svg></svg>');
    const h = createDiagramHydrator({ getTheme: () => theme, render });
    const bad = figure('nonsense', 'chart');
    await h.hydrate(bad);
    expect(bad.querySelector('.diagram-error')).not.toBeNull();
    const good = figure('| q | A | B |\n|-|-|-|\n| x | 1 | 2 |', 'chart', '3');
    await h.hydrate(good);
    expect([...good.querySelectorAll('.diagram-legend span')].map(s => s.textContent)).toEqual(['A', 'B']);
  });

  it('describes a diagram for read-aloud', async () => {
    const h = createDiagramHydrator({ getTheme: () => theme, render: async () => '<svg aria-roledescription="flowchart-v2"><title>Build steps</title></svg>' });
    const root = document.createElement('div');
    const el = figure('graph C');
    root.append(el);
    document.body.append(root);
    await h.hydrate(el);
    expect(collectBlocks(root).map(b => b.text)).toEqual(['Diagram, flowchart: Build steps.']);
  });
});

describe('real Mermaid', () => {
  it('renders a flowchart to SVG text', async () => {
    const h = createDiagramHydrator({ getTheme: () => ({ key: 'classic', palette: [], config: { theme: 'neutral' } }) });
    const svg = await h.render('flowchart LR\n  A[Start] --> B[End]', { key: 'classic', config: { theme: 'neutral' } });
    expect(svg).toContain('<svg');
    expect(svg).toContain('Start');
    expect(svg).not.toContain('foreignObject');
  }, 30_000);
});
