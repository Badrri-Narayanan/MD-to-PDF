import { lexNested, renderTokens, useMarkdownExtension, walkTokens } from './markdown.js';
import { escapeHtml } from './escape.js';

/*
 * Markdown syntax beyond GFM. Extensions render inert placeholders where something must be
 * filled in after sanitizing (the table of contents); everything else renders to plain HTML.
 */

// ---- Callouts: GitHub's > [!NOTE] blockquotes ----------------------------------------------

const CALLOUT = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*(?:\n|$)/i;
const CALLOUT_TITLES = { note: 'Note', tip: 'Tip', important: 'Important', warning: 'Warning', caution: 'Caution' };

function markCallouts(tokens) {
  for (const token of tokens) {
    if (token.type !== 'blockquote') continue;
    const match = CALLOUT.exec(token.text);
    if (!match) continue;
    token.type = 'callout';
    token.kind = match[1].toLowerCase();
    token.tokens = lexNested(token.text.slice(match[0].length), tokens.links);
  }
}

// ---- Footnotes: [^id] references and [^id]: definitions ------------------------------------

const footnotes = { numbers: new Map(), defs: new Map() };

/** Numbers footnotes in order of first reference; unreferenced definitions are dropped. */
function numberFootnotes(tokens) {
  footnotes.numbers = new Map();
  footnotes.defs = new Map();
  walkTokens(tokens, token => {
    if (token.type === 'footnoteDef' && !footnotes.defs.has(token.id)) footnotes.defs.set(token.id, token);
  });
  walkTokens(tokens, token => {
    if (token.type === 'footnoteRef' && footnotes.defs.has(token.id) && !footnotes.numbers.has(token.id)) {
      footnotes.numbers.set(token.id, footnotes.numbers.size + 1);
    }
  });
}

/** What a block's HTML depends on outside itself: the numbers of the footnotes it cites. */
function footnoteContext(token) {
  if (!token.raw.includes('[^')) return '';
  const ids = [];
  walkTokens([token], t => { if (t.type === 'footnoteRef') ids.push(`${t.id}=${footnotes.numbers.get(t.id) ?? '-'}`); });
  return ids.join(',');
}

/** The footnotes list at the end of the document, or null when nothing is cited. */
export function footnotesBlock() {
  if (!footnotes.numbers.size) return null;
  const ordered = [...footnotes.numbers].sort((a, b) => a[1] - b[1]);
  const items = ordered.map(([id, n]) => {
    const def = footnotes.defs.get(id);
    const body = renderTokens(def.tokens);
    const back = `<a href="#fnref-${n}" class="fn-back" aria-label="Back to reference ${n}">↩</a>`;
    // Put the back link inside the last paragraph so it doesn't sit on a line of its own
    const html = /<\/p>\s*$/.test(body) ? body.replace(/<\/p>\s*$/, ` ${back}</p>`) : `${body} ${back}`;
    return `<li id="fn-${n}">${html}</li>`;
  });
  const html = `<section class="footnotes" aria-label="Footnotes"><ol>${items.join('')}</ol></section>`;
  return { key: `footnotes\0${html}`, html };
}

// ---- Math: $inline$ and $$display$$ (KaTeX fills them in after sanitizing) -----------------

let mathEnabled = true;

/** Front matter `math: false` turns dollar signs back into plain text. */
export function setMathEnabled(on) {
  mathEnabled = on;
}

// The opening $ is followed by a non-space and the closing $ preceded by one and not followed
// by a digit, so "$5 and $10" stays text.
const INLINE_MATH = /^\$(?!\s)((?:\\.|[^\\$\n])+?)(?<!\s)\$(?!\d)/;
const BLOCK_MATH = /^ {0,3}\$\$[ \t]*\n?([\s\S]+?)\n?[ \t]*\$\$[ \t]*(?:\n+|$)/;

const mathPlaceholder = (tex, display) => {
  const tag = display ? 'div' : 'span';
  const cls = display ? 'math math-block' : 'math';
  return `<${tag} class="${cls}" data-tex="${escapeHtml(tex)}">${escapeHtml(display ? `$$${tex}$$` : `$${tex}$`)}</${tag}>`;
};

// ---- Diagrams: ```mermaid and ```chart fences ----------------------------------------------

const DIAGRAM_LANGS = ['mermaid', 'chart'];

function diagramPlaceholder(kind, source) {
  return `<figure class="diagram" data-kind="${kind}"><pre class="diagram-src"><code class="no-highlight">${escapeHtml(source)}</code></pre></figure>\n`;
}

// ---- Extensions -----------------------------------------------------------------------------

useMarkdownExtension({
  renderer: {
    // Images pasted into the editor are stored in the browser and referenced as local:<id>;
    // a hydrator gives them a URL
    image({ href, text }) {
      if (!href?.startsWith('local:')) return false;
      return `<img data-local="${escapeHtml(href.slice(6))}" alt="${escapeHtml(text)}">`;
    },
    code(token) {
      const lang = (token.lang || '').trim().split(/\s+/)[0].toLowerCase();
      return DIAGRAM_LANGS.includes(lang) ? diagramPlaceholder(lang, token.text) : false;
    },
  },
  extensions: [
    {
      name: 'mathBlock',
      level: 'block',
      start: src => (mathEnabled ? src.match(/^ {0,3}\$\$/m)?.index : undefined),
      tokenizer(src) {
        if (!mathEnabled) return undefined;
        const match = BLOCK_MATH.exec(src);
        if (!match) return undefined;
        return { type: 'mathBlock', raw: match[0], text: match[1].trim() };
      },
      renderer: token => `${mathPlaceholder(token.text, true)}\n`,
    },
    {
      name: 'mathInline',
      level: 'inline',
      start: src => (mathEnabled ? src.match(/\$(?!\s)/)?.index : undefined),
      tokenizer(src) {
        if (!mathEnabled) return undefined;
        const match = INLINE_MATH.exec(src);
        if (!match) return undefined;
        return { type: 'mathInline', raw: match[0], text: match[1] };
      },
      renderer: token => mathPlaceholder(token.text, false),
    },
    {
      name: 'callout',
      renderer(token) {
        const title = CALLOUT_TITLES[token.kind];
        return `<div class="callout callout-${token.kind}"><p class="callout-title">${title}</p>${this.parser.parse(token.tokens)}</div>\n`;
      },
    },
    {
      name: 'footnoteDef',
      level: 'block',
      start: src => src.match(/^ {0,3}\[\^[^\]\s]+\]:/m)?.index,
      tokenizer(src) {
        const match = /^ {0,3}\[\^([^\]\s]+)\]:[ \t]*([^\n]*(?:\n(?:[ \t]*\n)*(?: {4}|\t)[^\n]*)*)(?:\n|$)/.exec(src);
        if (!match) return undefined;
        const text = match[2].replace(/^(?: {4}|\t)/gm, '');
        return { type: 'footnoteDef', raw: match[0], id: match[1], text, tokens: this.lexer.blockTokens(text, []) };
      },
      renderer: () => '',
    },
    {
      name: 'footnoteRef',
      level: 'inline',
      start: src => src.match(/\[\^/)?.index,
      tokenizer(src) {
        const match = /^\[\^([^\]\s]+)\](?!:)/.exec(src);
        if (!match) return undefined;
        return { type: 'footnoteRef', raw: match[0], id: match[1] };
      },
      renderer(token) {
        const n = footnotes.numbers.get(token.id);
        if (!n) return escapeHtml(token.raw);
        return `<sup class="fn-ref"><a href="#fn-${n}" data-fn="${n}">${n}</a></sup>`;
      },
    },
    {
      name: 'toc',
      level: 'block',
      start: src => src.match(/^\[\[toc\]\]/im)?.index,
      tokenizer(src) {
        const match = /^\[\[toc\]\][ \t]*(?:\n+|$)/i.exec(src);
        if (!match) return undefined;
        return { type: 'toc', raw: match[0] };
      },
      renderer: () => '<nav class="toc" data-toc aria-label="Contents"><p class="toc-title">Contents</p><ol class="toc-list"></ol></nav>\n',
    },
  ],
});

/** Runs before rendering: needs the whole token list (numbering, nested lexing). */
export function prepareTokens(tokens) {
  markCallouts(tokens);
  numberFootnotes(tokens);
}

/** Extra cache key for a block, from outside the block. */
export function tokenContext(token) {
  const math = !mathEnabled && token.raw.includes('$') ? 'nomath' : '';
  return footnoteContext(token) + math;
}
