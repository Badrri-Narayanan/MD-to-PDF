import { Marked } from 'marked';
import DOMPurify from 'dompurify';
import hljs from 'highlight.js/lib/common';

const marked = new Marked({ gfm: true, breaks: false });

/**
 * Renders each top-level block on its own and stamps its first element with
 * data-line (the 0-based editor line it starts on), so the preview can be mapped
 * back to the source for scroll sync and click-to-source.
 */
function renderWithLines(source) {
  const tokens = marked.lexer(source);
  const scratch = document.createElement('template');
  let line = 0;
  let html = '';
  for (const token of tokens) {
    const blank = token.raw.match(/^\n*/)[0].length; // leading blank lines inside the token
    // parser() resolves reference links from the token list's `links`, so carry them over
    scratch.innerHTML = marked.parser(Object.assign([token], { links: tokens.links }));
    scratch.content.firstElementChild?.setAttribute('data-line', String(line + blank));
    html += scratch.innerHTML;
    line += (token.raw.match(/\n/g) || []).length;
  }
  return html;
}

/** Converts Markdown to sanitized, syntax-highlighted HTML. */
export function renderMarkdown(source) {
  const template = document.createElement('template');
  template.innerHTML = DOMPurify.sanitize(renderWithLines(source));
  const content = template.content;
  content.querySelectorAll('pre code').forEach(el => hljs.highlightElement(el));
  content.querySelectorAll('a[href^="http"]').forEach(a => {
    a.target = '_blank';
    a.rel = 'noopener';
  });
  return template.innerHTML;
}
