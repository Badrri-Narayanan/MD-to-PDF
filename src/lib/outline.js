/**
 * Exclusive end of the section that starts at heading block `start`: the next heading at the
 * same or a higher level, or the end of the document. `levels` holds each block's heading
 * level, or 0 for blocks that aren't headings.
 */
export function sectionEnd(levels, start) {
  const level = levels[start];
  for (let i = start + 1; i < levels.length; i++) {
    if (levels[i] && levels[i] <= level) return i;
  }
  return levels.length;
}

/** Indent depth for each heading, relative to the top-most level used in the document. */
export function outlineDepths(headingLevels) {
  const top = Math.min(...headingLevels);
  return headingLevels.map(level => level - top);
}
