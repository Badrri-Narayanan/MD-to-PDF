import DOMPurify from 'dompurify';
import { tableRows, tableToMarkdown } from './paste-table.js';

let turndownPromise = null;

async function converter() {
  turndownPromise ??= import('turndown').then(({ default: TurndownService }) => {
    const td = new TurndownService({
      headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-', emDelimiter: '*', hr: '---',
    });
    td.addRule('strikethrough', { filter: ['del', 's', 'strike'], replacement: content => `~~${content}~~` });
    td.addRule('taskItem', {
      filter: node => node.nodeName === 'INPUT' && node.type === 'checkbox',
      replacement: (_, node) => (node.checked ? '[x] ' : '[ ] '),
    });
    td.addRule('table', {
      filter: 'table',
      replacement: (_, node) => {
        const rows = tableRows(node);
        return rows?.length ? `\n\n${tableToMarkdown(rows)}\n\n` : '';
      },
    });
    // Google Docs wraps everything in <b style="font-weight:normal">
    td.addRule('notBold', {
      filter: node => node.nodeName === 'B' && /font-weight:\s*normal/.test(node.getAttribute('style') || ''),
      replacement: content => content,
    });
    td.addRule('fencedWithLanguage', {
      filter: node => node.nodeName === 'PRE' && node.firstChild?.nodeName === 'CODE',
      replacement: (_, node) => {
        const code = node.firstChild;
        const lang = /language-(\S+)/.exec(code.className || '')?.[1] ?? '';
        const text = code.textContent.replace(/\n$/, '');
        const fence = text.includes('```') ? '~~~' : '```';
        return `\n\n${fence}${lang}\n${text}\n${fence}\n\n`;
      },
    });
    td.remove(['style', 'script', 'meta', 'title']);
    return td;
  });
  return turndownPromise;
}

/** Formatted HTML from the clipboard as Markdown. The HTML is sanitized first. */
export async function htmlToMarkdown(html) {
  const td = await converter();
  const clean = DOMPurify.sanitize(html, { FORBID_TAGS: ['style'], ADD_ATTR: ['checked'] });
  return td.turndown(clean).replace(/\n{3,}/g, '\n\n').trim();
}
