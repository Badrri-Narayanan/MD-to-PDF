const escapeCell = text => String(text ?? '').trim().replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');
const isNumeric = text => /^[-+]?[$€£¥]?\s?[\d.,]+%?$/.test(text.trim()) && /\d/.test(text);

/** A Markdown table from rows of cells; the first row is the header. Numeric columns align right. */
export function tableToMarkdown(rows) {
  const width = Math.max(...rows.map(r => r.length));
  const grid = rows.map(r => Array.from({ length: width }, (_, i) => escapeCell(r[i])));
  const [header, ...body] = grid;
  const align = header.map((_, col) => {
    const cells = body.map(r => r[col]).filter(Boolean);
    return cells.length && cells.every(isNumeric) ? '---:' : '---';
  });
  const line = cells => `| ${cells.join(' | ')} |`;
  return [line(header), line(align), ...body.map(line)].join('\n');
}

/** Rows of tab-separated text (as spreadsheets copy it), or null unless it is at least 2×2. */
export function parseTsv(text) {
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n+$/, '').split('\n');
  if (lines.length < 2) return null;
  const rows = lines.map(line => line.split('\t'));
  const width = rows[0].length;
  if (width < 2 || !rows.every(r => r.length === width)) return null;
  return rows;
}

/** Rows of the first table in an element (or HTML string). */
export function tableRows(source) {
  let root = source;
  if (typeof source === 'string') {
    const template = document.createElement('template');
    template.innerHTML = source;
    root = template.content;
  }
  const table = root.matches?.('table') ? root : root.querySelector('table');
  if (!table) return null;
  return [...table.rows].map(row => [...row.cells].map(cell => cell.textContent.replace(/\s+/g, ' ').trim()));
}
