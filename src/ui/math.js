import { createLru } from '../lib/lru.js';

let katexPromise = null;
/** KaTeX and its stylesheet load the first time a document has a formula. */
function loadKatex() {
  katexPromise ??= Promise.all([import('katex'), import('katex/dist/katex.min.css')]).then(([m]) => m.default);
  return katexPromise;
}

/** Typesets math placeholders ($…$ and $$…$$) with KaTeX. Bad TeX shows in red, not an error. */
export function createMathHydrator() {
  const cache = createLru(500);
  const pending = new Set();

  async function typeset(el) {
    const tex = el.dataset.tex;
    const display = el.classList.contains('math-block');
    const key = `${display ? 'D' : 'I'}${tex}`;
    let html = cache.get(key);
    if (html === undefined) {
      const katex = await loadKatex();
      html = cache.set(key, katex.renderToString(tex, {
        displayMode: display, throwOnError: false, trust: false, strict: 'ignore', output: 'htmlAndMathml',
      }));
    }
    if (!el.isConnected && !el.closest('template')) return;
    el.innerHTML = html;
    el.classList.add('rendered');
    el.dispatchEvent(new CustomEvent('math-rendered', { bubbles: true }));
  }

  return {
    selector: '.math[data-tex]',
    hydrate(el) {
      const job = typeset(el).finally(() => pending.delete(job));
      pending.add(job);
      return job;
    },
    settled: () => Promise.all([...pending]),
  };
}
