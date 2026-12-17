const OPEN = /^( {0,3})(`{3,}|~{3,})[ \t]*([^\s`]*)/;

/**
 * Where the body of the fenced code block on editor lines `line`–`endLine` sits in `source`,
 * so it can be replaced. The body is returned without the fence's indentation; `indent`
 * puts it back. Returns null when those lines aren't a fence.
 */
export function fenceBodyRange(source, line, endLine) {
  const lines = source.split('\n');
  const open = OPEN.exec(lines[line] ?? '');
  if (!open) return null;
  const [, indent, fence, lang] = open;
  const starts = [];
  let offset = 0;
  for (const text of lines) {
    starts.push(offset);
    offset += text.length + 1;
  }
  const closeRe = new RegExp(`^ {0,3}${fence[0] === '`' ? '`' : '~'}{${fence.length},}[ \\t]*$`);
  const closed = endLine > line && closeRe.test(lines[endLine] ?? '');
  const lastBody = closed ? endLine - 1 : Math.min(endLine, lines.length - 1);
  const start = line + 1 < lines.length ? starts[line + 1] : source.length;
  const empty = lastBody < line + 1;
  const end = empty ? start : starts[lastBody] + lines[lastBody].length;
  const dedent = text => text.split('\n').map(l => (l.startsWith(indent) ? l.slice(indent.length) : l.trimStart())).join('\n');
  return {
    start,
    end,
    empty,
    lang: lang.toLowerCase(),
    text: empty ? '' : dedent(source.slice(start, end)),
    /** The replacement text for a new body, re-indented to sit inside the fence. */
    replacement(body) {
      const indented = body.split('\n').map(l => (l ? indent + l : l)).join('\n');
      return empty ? `${indented}\n` : indented;
    },
  };
}
