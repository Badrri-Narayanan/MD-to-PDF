const OPTION = /^\s*(type|title|x|y)\s*:\s*(.*?)\s*$/i;
const TYPES = ['bar', 'line', 'pie'];

// Mermaid has no escape for quotes inside a quoted label
/** A round number at or above `value`, for the top of an axis: 18 → 20, 230 → 250. */
export function niceCeil(value) {
  if (value <= 0) return 0;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find(f => f * magnitude >= value) * magnitude;
  return Number(step.toPrecision(12));
}

const label = text => `"${String(text).replace(/"/g, "'").replace(/[\r\n]+/g, ' ')}"`;

function splitRow(line) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '')
    .split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, '|'));
}

function parseNumber(cell, row, column) {
  const value = Number(cell.replace(/[,\s%$€£¥]/g, ''));
  if (cell === '' || !Number.isFinite(value)) {
    throw new Error(`"${cell}" in row "${row}", column "${column}" is not a number`);
  }
  return value;
}

/**
 * Turns a `chart` code block into Mermaid source. The block holds optional `type:` (bar,
 * line or pie), `title:`, `x:` and `y:` lines, then a Markdown table whose first column
 * holds the categories and whose other columns are the series. In a bar chart the first
 * series is drawn as bars and any others as lines.
 *
 * @returns {{ source: string, type: string, series: string[] }}
 * @throws {Error} with a message for the reader when the block can't be charted
 */
export function chartToMermaid(text) {
  const options = {};
  const rows = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    if (line.trim().startsWith('|')) {
      rows.push(splitRow(line));
      continue;
    }
    const option = OPTION.exec(line);
    if (!option) throw new Error(`Expected "type:", "title:", "x:", "y:" or a table row, got "${line.trim()}"`);
    options[option[1].toLowerCase()] = option[2];
  }

  const type = (options.type || 'bar').toLowerCase();
  if (!TYPES.includes(type)) throw new Error(`Unknown chart type "${options.type}"; use bar, line or pie`);
  if (rows.length < 3 || !rows[1].every(cell => /^:?-+:?$/.test(cell))) {
    throw new Error('Add a Markdown table: a header row, a |---| row, then one row per category');
  }
  const [header, , ...data] = rows;
  if (header.length < 2) throw new Error('The table needs a category column and at least one number column');

  const categories = data.map(row => row[0] ?? '');
  const series = header.slice(1).map((name, i) => ({
    name: name || `Series ${i + 1}`,
    values: data.map(row => parseNumber(row[i + 1] ?? '', row[0], name)),
  }));

  if (type === 'pie') {
    const [first] = series;
    if (first.values.some(v => v < 0)) throw new Error('A pie chart can\'t show negative numbers');
    const title = options.title ? ` title ${options.title.replace(/[\r\n]+/g, ' ')}` : '';
    const slices = categories.map((c, i) => `  ${label(c)} : ${first.values[i]}`);
    return { source: [`pie${title}`, ...slices].join('\n'), type, series: [first.name] };
  }

  const lines = ['xychart'];
  if (options.title) lines.push(`  title ${label(options.title)}`);
  lines.push(`  x-axis ${options.x ? `${label(options.x)} ` : ''}[${categories.map(label).join(', ')}]`);
  const all = series.flatMap(s => s.values);
  // Bars must start at zero, or their lengths exaggerate the differences
  const range = type === 'bar' && Math.min(...all) >= 0 ? ` 0 --> ${niceCeil(Math.max(...all)) || 1}` : '';
  if (options.y || range) lines.push(`  y-axis${options.y ? ` ${label(options.y)}` : ''}${range}`);
  // Mermaid draws bar series on top of each other, so only the first series is bars and any
  // others are lines
  series.forEach((s, i) => lines.push(`  ${type === 'bar' && i > 0 ? 'line' : type} [${s.values.join(', ')}]`));
  return { source: lines.join('\n'), type, series: series.map(s => s.name) };
}
