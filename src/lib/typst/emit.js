/*
 * Markdown tokens (from marked, with this app's extensions) → Typst markup.
 *
 * Every piece of document text is emitted as a Typst string literal (#"…"), so no character
 * in the document can be read as Typst markup; only the structure around it is markup.
 * Images, diagrams and formulas become requests for files that the exporter fills in.
 */

/** A Typst string literal. */
export const str = text => `"${String(text).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, '\\n')}"`;

// An emoji, with any variation selector, skin tone or zero-width-joined parts
const EMOJI = /\p{Extended_Pictographic}(?:\uFE0F|[\u{1F3FB}-\u{1F3FF}])?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|[\u{1F3FB}-\u{1F3FF}])?)*|[\u{1F1E6}-\u{1F1FF}]{2}/gu;

/** Document text as a Typst string literal. Newlines inside a paragraph are soft breaks. */
const plain = value => (value ? `#${str(String(value).replace(/[ \t]*\r?\n[ \t]*/g, ' '))}` : '');

const ALIGN = { left: 'left', center: 'center', right: 'right' };

export function createEmitter({ footnoteDefs = new Map(), tocDepth = 3, slides = false } = {}) {
  const requests = []; // { path, kind: 'image'|'diagram'|'math'|'emoji', ... }
  const notices = new Set();
  const footnotesSeen = new Set();

  function request(kind, data, ext) {
    const path = `/assets/${requests.length}.${ext}`;
    requests.push({ path, kind, ...data });
    return path;
  }

  /**
   * Document text as Typst content. The PDF has no emoji font, so each emoji becomes a small
   * image drawn with the browser's own emoji font.
   */
  function text(value) {
    if (!value) return '';
    const source = String(value);
    let out = '';
    let last = 0;
    for (const match of source.matchAll(EMOJI)) {
      out += plain(source.slice(last, match.index));
      out += `#mathinline(${str(request('emoji', { char: match[0] }, 'png'))})`;
      last = match.index + match[0].length;
    }
    return out + plain(source.slice(last));
  }

  function inline(tokens = []) {
    return tokens.map(inlineToken).join('');
  }

  function inlineToken(t) {
    switch (t.type) {
      case 'text':
        return t.tokens ? inline(t.tokens) : text(decodeEntities(t.text));
      case 'escape':
        return text(t.text);
      case 'strong':
        return `#strong[${inline(t.tokens)}]`;
      case 'em':
        return `#emph[${inline(t.tokens)}]`;
      case 'del':
        return `#strike[${inline(t.tokens)}]`;
      case 'codespan':
        return `#raw(${str(decodeEntities(t.text))})`;
      case 'br':
        return '#linebreak()';
      case 'link': {
        const href = t.href || '';
        const body = inline(t.tokens) || text(href);
        if (href.startsWith('#')) return body; // in-document anchors don't map to Typst labels
        if (!/^(https?:|mailto:)/i.test(href)) return body;
        return `#link(${str(href)})[${body}]`;
      }
      case 'image':
        return imageMarkup(t.href, t.text, true);
      case 'checkbox':
        return checkbox(t.checked);
      case 'footnoteRef':
        return footnote(t.id);
      case 'mathInline':
        return `#mathinline(${str(request('math', { tex: t.text, display: false }, 'png'))})`;
      case 'html':
        if (/^<br\s*\/?>$/i.test(t.text.trim())) return '#linebreak()';
        return ''; // other inline HTML has no Typst equivalent
      default:
        return t.tokens ? inline(t.tokens) : text(t.text ?? '');
    }
  }

  function footnote(id) {
    const def = footnoteDefs.get(id);
    if (!def) return text(`[^${id}]`);
    const label = `fn-${id.replace(/[^\w-]/g, '_')}`;
    if (footnotesSeen.has(id)) return `#footnote(<${label}>)`;
    footnotesSeen.add(id);
    const body = def.tokens.map(t => (t.type === 'paragraph' ? inline(t.tokens) : block(t))).join(' #parbreak() ');
    return `#footnote[${body}] <${label}>`;
  }

  const checkbox = checked => `#box(baseline: 12%, rect(width: .75em, height: .75em, radius: 1.5pt, stroke: .6pt + luma(90), fill: ${checked ? 'luma(70)' : 'none'})) `;

  function imageMarkup(href, alt, isInline) {
    if (!href) return '';
    let path;
    if (href.startsWith('local:')) path = request('image', { source: 'local', id: href.slice(6), alt }, 'img');
    else if (href.startsWith('data:image/')) path = request('image', { source: 'data', url: href, alt }, 'img');
    else if (/^https?:/i.test(href)) path = request('image', { source: 'remote', url: href, alt }, 'img');
    else {
      notices.add(`Images with relative paths (like ${href}) can't be included`);
      return alt ? `#emph[${text(`[${alt}]`)}]` : '';
    }
    return isInline ? `#box(mdimage(${str(path)}))` : `#mdimage(${str(path)})`;
  }

  function listItems(item) {
    let prefix = '';
    const parts = [];
    for (const t of item.tokens) {
      if (t.type === 'checkbox') {
        prefix = checkbox(t.checked); // marked 18 gives task boxes their own token
        continue;
      }
      if (t.type === 'text') {
        if (t.tokens?.some(x => x.type === 'checkbox')) prefix = ' ';
        parts.push(inline(t.tokens ?? [{ type: 'text', text: t.text }]));
      } else {
        parts.push(block(t));
      }
    }
    if (item.task && !prefix) prefix = checkbox(item.checked);
    return `[${prefix.trim() ? prefix : ''}${parts.join('\n\n')}]`;
  }

  function block(t) {
    switch (t.type) {
      case 'space':
      case 'def':
      case 'footnoteDef':
        return '';
      case 'heading':
        return `#heading(level: ${t.depth})[${inline(t.tokens)}]`;
      case 'paragraph': {
        // A paragraph that is only an image becomes a block image
        if (t.tokens.length === 1 && t.tokens[0].type === 'image') return imageMarkup(t.tokens[0].href, t.tokens[0].text, false);
        return `#par[${inline(t.tokens)}]`;
      }
      case 'text':
        return t.tokens ? inline(t.tokens) : text(t.text);
      case 'list': {
        const fn = t.ordered ? 'enum' : 'list';
        const start = t.ordered && t.start !== '' && t.start !== 1 ? `start: ${Number(t.start)}, ` : '';
        return `#${fn}(${start}tight: ${!t.loose}, ${t.items.map(listItems).join(', ')})`;
      }
      case 'blockquote':
        return `#mdquote[${blocks(t.tokens)}]`;
      case 'callout':
        return `#callout(${str(t.kind)})[${blocks(t.tokens)}]`;
      case 'code': {
        const lang = (t.lang || '').trim().split(/\s+/)[0].toLowerCase();
        if (lang === 'mermaid' || lang === 'chart') {
          return `#mdfigure(${str(request('diagram', { source: t.text, lang }, 'png'))})`;
        }
        const langArg = lang ? `lang: ${str(lang)}, ` : '';
        return `#raw(block: true, ${langArg}${str(t.text)})`;
      }
      case 'table': {
        const columns = t.header.length;
        const align = t.align.map(a => ALIGN[a] ?? 'auto').join(', ');
        const cell = c => `[${inline(c.tokens)}]`;
        const header = `table.header(${t.header.map(cell).join(', ')})`;
        const rows = t.rows.flatMap(r => r.map(cell)).join(', ');
        return `#mdtable(columns: ${columns}, align: (${align}${columns === 1 ? ',' : ''}), ${header}${rows ? `, ${rows}` : ''})`;
      }
      case 'hr':
        return slides ? '#pagebreak(weak: true)' : '#mdrule()';
      case 'html':
        if (/class\s*=\s*["']?(page-break|html2pdf__page-break)/.test(t.text)) return '#pagebreak(weak: true)';
        if (t.text.trim().startsWith('<!--')) return '';
        notices.add('Raw HTML blocks were left out');
        return '';
      case 'toc':
        return `#mdtoc(${tocDepth})`;
      case 'mathBlock':
        return `#mdmath(${str(request('math', { tex: t.text, display: true }, 'png'))})`;
      default:
        return t.tokens ? blocks(t.tokens) : '';
    }
  }

  function blocks(tokens) {
    return tokens.map(block).filter(Boolean).join('\n\n');
  }

  return { blocks, requests, notices };
}

const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
// marked escapes these in text tokens; the PDF wants the characters themselves
function decodeEntities(value) {
  return String(value).replace(/&(amp|lt|gt|quot|#39);/g, m => ENTITIES[m]);
}
