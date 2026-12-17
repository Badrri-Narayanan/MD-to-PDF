import { Lexer, Marked } from 'marked';
import DOMPurify from 'dompurify';
import hljs from 'highlight.js/lib/common';
import { createLru } from './lru.js';

const marked = new Marked({ gfm: true, breaks: false });
const cache = createLru(2000);

/** The token list for a source text (for exporters that work from tokens, not HTML). */
export function lexTokens(source, prepare) {
  const tokens = marked.lexer(source);
  prepare?.(tokens);
  return tokens;
}

/** Calls `fn` on every token in `tokens`, including nested ones. */
export const walkTokens = (tokens, fn) => marked.walkTokens(tokens, fn);

/** Lexes Markdown nested inside a token, resolving reference links defined in the document. */
export function lexNested(text, links) {
  const lexer = new Lexer(marked.defaults);
  if (links) lexer.tokens.links = links;
  return lexer.lex(text);
}

/** Renders tokens produced by lexNested, sanitized. */
export function renderTokens(tokens) {
  return DOMPurify.sanitize(marked.parser(tokens));
}

/** Adds marked extensions (tokenizers, renderers). Clears the render cache. */
export function useMarkdownExtension(extension) {
  marked.use(extension);
  cache.clear();
}

// Code blocks that a hydrator turns into something else are left unhighlighted.
const HIGHLIGHT_SELECTOR = 'pre code:not(.no-highlight)';

/** Sanitized, highlighted HTML for one top-level token. */
function renderToken(token, links) {
  const template = document.createElement('template');
  // parser() resolves reference links from the token list's `links`, so carry them over
  template.innerHTML = DOMPurify.sanitize(marked.parser(Object.assign([token], { links })));
  const content = template.content;
  content.querySelectorAll(HIGHLIGHT_SELECTOR).forEach(el => hljs.highlightElement(el));
  content.querySelectorAll('a[href^="http"]').forEach(a => {
    a.target = '_blank';
    a.rel = 'noopener';
  });
  return template.innerHTML;
}

const countLines = text => (text.match(/\n/g) || []).length;

/**
 * Splits Markdown into top-level blocks, each with its rendered HTML and the 0-based editor
 * lines it spans. A block's HTML is cached by its source (plus anything outside it that
 * changes its output), so re-rendering after an edit only renders the blocks that changed.
 *
 * `context(token)` may return a string that changes when something outside the token
 * changes how it renders (for example the numbering of footnotes it references).
 * `lineOffset` is added to every line, for source that started further down the editor.
 *
 * @returns {{ key: string, line: number, endLine: number, html: string, token: object }[]}
 */
export function renderBlocks(source, { lineOffset = 0, context, prepare } = {}) {
  const tokens = marked.lexer(source);
  prepare?.(tokens);
  const linkSignature = JSON.stringify(tokens.links ?? {});
  const blocks = [];
  let line = lineOffset;
  for (const token of tokens) {
    const blank = token.raw.match(/^\n*/)[0].length; // leading blank lines inside the token
    const start = line + blank;
    const end = start + countLines(token.raw.slice(blank).replace(/\n+$/, ''));
    line += countLines(token.raw);
    if (token.type === 'space' || token.type === 'def') continue;

    const key = [token.raw, token.raw.includes('[') ? linkSignature : '', context?.(token) ?? ''].join('\0');
    let html = cache.get(key);
    if (html === undefined) html = cache.set(key, renderToken(token, tokens.links));
    if (!html) continue;
    blocks.push({ key, line: start, endLine: end, html, token });
  }
  return blocks;
}

/** Stamps the first element of each block's HTML with its source lines. */
export function stampLines(first, { line, endLine }) {
  if (first.dataset.line !== String(line)) first.dataset.line = String(line);
  if (first.dataset.lineEnd !== String(endLine)) first.dataset.lineEnd = String(endLine);
}

/** Joins blocks into one HTML string, each block's first element tagged with its source lines. */
export function blocksToHtml(blocks) {
  const template = document.createElement('template');
  for (const block of blocks) {
    const part = document.createElement('template');
    part.innerHTML = block.html;
    const first = part.content.firstElementChild;
    if (first) stampLines(first, block);
    template.content.append(part.content);
  }
  return template.innerHTML;
}

/** Converts Markdown (no front matter or extensions) to sanitized, highlighted HTML. */
export function renderMarkdown(source) {
  return blocksToHtml(renderBlocks(source));
}
