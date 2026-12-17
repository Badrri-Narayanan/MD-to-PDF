const KEY_LINE = /^([A-Za-z][\w-]*)[ \t]*:[ \t]*(.*)$/;

function parseValue(raw) {
  const value = raw.trim();
  const quoted = /^(["'])(.*)\1$/.exec(value);
  if (quoted) return quoted[1] === '"' ? quoted[2].replace(/\\"/g, '"').replace(/\\n/g, '\n') : quoted[2].replace(/''/g, "'");
  const bare = value.replace(/\s+#.*$/, '');
  if (bare === 'true') return true;
  if (bare === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(bare)) return Number(bare);
  return bare;
}

/**
 * Splits YAML-style front matter (flat `key: value` lines between `---` lines) from the
 * Markdown after it. Anything it doesn't understand means "no front matter", so a document
 * that merely starts with a horizontal rule is left alone.
 *
 * @returns {{ meta: object, body: string, lineOffset: number }} lineOffset is the number of
 *   lines the front matter took, so editor line numbers can be mapped onto the body.
 */
export function splitFrontMatter(source) {
  const none = { meta: {}, body: source, lineOffset: 0 };
  if (!/^---[ \t]*\r?\n/.test(source)) return none;
  const lines = source.split('\n');
  const meta = {};
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].replace(/\r$/, '');
    if (/^(---|\.\.\.)[ \t]*$/.test(line)) {
      if (i === 1) return none; // "---\n---" is two rules, not empty front matter
      return { meta, body: lines.slice(i + 1).join('\n'), lineOffset: i + 1 };
    }
    if (!line.trim() || /^\s*#/.test(line)) continue;
    const match = KEY_LINE.exec(line);
    if (!match) return none;
    meta[match[1].toLowerCase()] = parseValue(match[2]);
  }
  return none; // never closed
}
