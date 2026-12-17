const TOKEN = /\{(title|author|date|page|pages)\}/g;

/** Fills a header/footer template such as "{title} · {page} / {pages}". */
export function formatRunning(template, vars) {
  return String(template).replace(TOKEN, (_, name) => String(vars[name] ?? ''));
}

const cssString = text => `"${String(text).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\A ')}"`;

/** The CSS `content` value for a template: text with page counters where {page}/{pages} are. */
export function runningCssContent(template, vars) {
  const parts = [];
  let last = 0;
  for (const match of String(template).matchAll(TOKEN)) {
    const text = formatRunning(String(template).slice(last, match.index), vars);
    if (text) parts.push(cssString(text));
    const name = match[1];
    if (name === 'page') parts.push('counter(page)');
    else if (name === 'pages') parts.push('counter(pages)');
    else if (vars[name]) parts.push(cssString(vars[name]));
    last = match.index + match[0].length;
  }
  const rest = formatRunning(String(template).slice(last), vars);
  if (rest) parts.push(cssString(rest));
  return parts.length ? parts.join(' ') : '""';
}

/** Header and footer templates from front matter; null when the document has none. */
export function runningFromMeta(meta) {
  const pick = value => (typeof value === 'string' && value.trim() ? value : null);
  const header = pick(meta.header);
  const footer = pick(meta.footer);
  if (!header && !footer) return null;
  return { header, footer, skipFirst: meta.cover === true };
}

const BOX_STYLE = 'font: 8.5pt "Inter Variable", -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; color: #6b7280;';

/**
 * The print stylesheet's @page rule: page size, and margin boxes for the header and
 * footer. Margin boxes need a recent Chromium; other browsers print without them.
 */
export function pageCss(pageSize, running, vars) {
  if (pageSize === 'Slides') return '@page { size: 338.6667mm 190.5mm; margin: 0; }';
  if (!running) return `@page { size: ${pageSize}; }`;
  const box = (where, template) => (template ? `@${where} { content: ${runningCssContent(template, vars)}; ${BOX_STYLE} }` : '');
  const first = running.skipFirst ? '@page :first { @top-center { content: none; } @bottom-center { content: none; } }' : '';
  return `@page { size: ${pageSize}; ${box('top-center', running.header)} ${box('bottom-center', running.footer)} } ${first}`;
}
