const INDENT = '  ';

/**
 * Indents (or outdents) the lines a selection touches. With a collapsed selection, indent
 * inserts two spaces at the caret. Returns the range of `value` to replace, its replacement,
 * and where the selection should be afterwards.
 */
export function indentEdit(value, selStart, selEnd, outdent = false) {
  if (selStart === selEnd && !outdent) {
    return { start: selStart, end: selEnd, text: INDENT, selStart: selStart + 2, selEnd: selStart + 2 };
  }
  const start = value.lastIndexOf('\n', selStart - 1) + 1;
  // A selection ending at the very start of a line doesn't include that line
  const last = selEnd > selStart && value[selEnd - 1] === '\n' ? selEnd - 1 : selEnd;
  const lineEnd = value.indexOf('\n', last);
  const end = lineEnd === -1 ? value.length : lineEnd;

  const lines = value.slice(start, end).split('\n');
  const deltas = lines.map(line => {
    if (!outdent) return INDENT.length;
    const removable = line.match(/^( {1,2}|\t)/)?.[0].length ?? 0;
    return -removable;
  });
  const text = lines.map((line, i) => (deltas[i] > 0 ? INDENT + line : line.slice(-deltas[i]))).join('\n');

  const firstDelta = deltas[0];
  const newStart = Math.max(start, selStart + (selStart > start || firstDelta > 0 ? firstDelta : 0));
  const total = deltas.reduce((a, b) => a + b, 0);
  return { start, end, text, selStart: newStart, selEnd: Math.max(newStart, selEnd + total) };
}
