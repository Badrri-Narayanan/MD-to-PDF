/** GitHub-style slug for a heading's text. */
export function slugify(text) {
  return text.toLowerCase().trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-') || 'section';
}

/** Unique ids for headings, in order: "intro", "intro-1", … */
export function headingIds(texts, prefix = 'h-') {
  const seen = new Map();
  return texts.map(text => {
    const base = prefix + slugify(text);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count ? `${base}-${count}` : base;
  });
}

/** Page (1-based) that content at `top` falls on, given the page-break offsets. */
export function pageOf(top, breaks) {
  let page = 1;
  for (const b of breaks) if (b <= top + 0.5) page++;
  return page;
}

/** Table-of-contents depth from front matter: 1–6, default 3. */
export function tocDepth(meta) {
  const depth = Number(meta['toc-depth']);
  return Number.isInteger(depth) && depth >= 1 && depth <= 6 ? depth : 3;
}
