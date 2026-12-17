import { str } from './emit.js';
import { MARGIN_MM, SLIDE_MM } from '../page.js';

const SANS = '"Inter"';
const SERIF = '"Source Serif 4"';
const MONO = '"JetBrains Mono"';

/** The fonts each style needs, as files under /fonts/typst/. */
export const STYLE_FONTS = {
  classic: ['SourceSerif4', 'Inter', 'JetBrainsMono'],
  github: ['Inter', 'JetBrainsMono'],
  academic: ['SourceSerif4', 'Inter', 'JetBrainsMono'],
  minimal: ['Inter', 'JetBrainsMono'],
};
export const FONT_FILES = {
  Inter: ['Inter-Regular', 'Inter-Italic', 'Inter-SemiBold', 'Inter-Bold', 'Inter-BoldItalic'],
  SourceSerif4: ['SourceSerif4-Regular', 'SourceSerif4-It', 'SourceSerif4-Semibold', 'SourceSerif4-Bold', 'SourceSerif4-BoldIt'],
  JetBrainsMono: ['JetBrainsMono-Regular', 'JetBrainsMono-Italic', 'JetBrainsMono-Bold'],
};

/** Body font and size for a style (also used to typeset formulas at the matching size). */
export const BODY = {
  classic: { font: SERIF, pt: 11.5 },
  github: { font: SANS, pt: 10.5 },
  academic: { font: SERIF, pt: 11.5 },
  minimal: { font: SANS, pt: 10.5 },
};

const STYLES = {
  classic: `
#set text(font: ${SERIF}, size: 11.5pt)
#set par(leading: 0.75em, spacing: 1.1em)
#show heading: set text(font: ${SANS})
#show heading.where(level: 1): it => block(below: 0.8em, stroke: (bottom: 2pt + rgb("#ede9fe")), inset: (bottom: 0.3em), width: 100%, text(size: 2.1em, weight: "bold", it.body))
#show heading.where(level: 2): it => block(above: 1.4em, below: 0.7em, stroke: (bottom: 0.75pt + rgb("#e5e7eb")), inset: (bottom: 0.25em), width: 100%, text(size: 1.5em, weight: "semibold", it.body))
#show heading.where(level: 3): set text(size: 1.2em, weight: "semibold")
#let accent = rgb("#6d28d9")
#let codefill = rgb("#f4f2ff")
#let quotebar = rgb("#8b5cf6")`,
  github: `
#set text(font: ${SANS}, size: 10.5pt, fill: rgb("#1f2328"))
#set par(leading: 0.7em, spacing: 1.1em)
#show heading: set text(weight: "semibold")
#show heading.where(level: 1): it => block(below: 0.8em, stroke: (bottom: 0.75pt + rgb("#d1d9e0")), inset: (bottom: 0.3em), width: 100%, text(size: 2em, it.body))
#show heading.where(level: 2): it => block(above: 1.4em, below: 0.7em, stroke: (bottom: 0.75pt + rgb("#d1d9e0")), inset: (bottom: 0.25em), width: 100%, text(size: 1.5em, it.body))
#let accent = rgb("#0969da")
#let codefill = rgb("#eff1f3")
#let quotebar = rgb("#d1d9e0")`,
  academic: `
#set text(font: ${SERIF}, size: 11.5pt, fill: rgb("#111111"), hyphenate: true)
#set par(justify: true, leading: 0.7em, spacing: 1em)
#show heading.where(level: 1): it => align(center, block(below: 1.2em, text(size: 1.8em, weight: "semibold", it.body)))
#set heading(numbering: (..n) => { let n = n.pos(); if n.len() > 1 { numbering("1.1", ..n.slice(1)) } })
#show heading.where(level: 2): set text(size: 1.3em, weight: "semibold")
#show heading.where(level: 3): set text(size: 1.1em, weight: "semibold", style: "italic")
#let accent = rgb("#1a3d7c")
#let codefill = rgb("#f3f3f3")
#let quotebar = none`,
  minimal: `
#set text(font: ${SANS}, size: 10.5pt, fill: rgb("#27272a"))
#set par(leading: 0.85em, spacing: 1.3em)
#show heading: set text(weight: "semibold", fill: rgb("#09090b"))
#show heading.where(level: 1): set text(size: 1.9em)
#show heading.where(level: 2): it => block(above: 2em, below: 0.8em, text(size: 1.35em, it.body))
#let accent = rgb("#18181b")
#let codefill = rgb("#f4f4f5")
#let quotebar = rgb("#e4e4e7")`,
};

const HELPERS = `
#show link: set text(fill: accent)
#show raw: set text(font: ${MONO}, size: 0.9em)
#show raw.where(block: false): it => box(fill: codefill, inset: (x: 3pt), outset: (y: 3pt), radius: 3pt, it)
#show raw.where(block: true): it => block(fill: rgb("#f8f9fb"), stroke: 0.75pt + rgb("#e5e7eb"), inset: 10pt, radius: 6pt, width: 100%, breakable: false, it)
#let mdquote(body) = block(width: 100%, inset: (left: 12pt, y: 6pt), stroke: if quotebar == none { none } else { (left: 3pt + quotebar) }, text(fill: rgb("#4b5563"), style: if quotebar == none { "italic" } else { "normal" }, body))
#let calloutcolors = (note: rgb("#0969da"), tip: rgb("#1a7f37"), important: rgb("#8250df"), warning: rgb("#9a6700"), caution: rgb("#cf222e"))
#let callout(kind, body) = {
  let c = calloutcolors.at(kind)
  block(width: 100%, breakable: false, inset: (left: 12pt, rest: 9pt), fill: c.lighten(93%), stroke: (left: 3pt + c), radius: (right: 4pt))[
    #text(font: ${SANS}, weight: "semibold", size: 0.9em, fill: c, upper(kind.first()) + kind.slice(1)) \\
    #body
  ]
}
#let mdtable(..args) = align(left, block(breakable: true, table(stroke: 0.75pt + rgb("#e5e7eb"), inset: (x: 8pt, y: 5pt), fill: (_, y) => if y == 0 { rgb("#f5f3ff") }, ..args)))
#show table.cell.where(y: 0): set text(weight: "semibold")
#let mdtoc(depth) = block(above: 1.4em, below: 1.8em)[
  #text(font: ${SANS}, weight: "semibold", size: 1.15em)[Contents]
  #outline(title: none, depth: depth)
]
#let mdrule() = line(length: 100%, stroke: 0.75pt + rgb("#e5e7eb"))
#let asset(path) = sizes.at(path, default: (w: auto, b: 0pt))
#let mdimage(path) = layout(avail => {
  let s = asset(path)
  let w = if s.w == auto { auto } else { calc.min(s.w, avail.width) }
  image(path, width: w)
})
#let mdfigure(path) = align(center, block(breakable: false, above: 1.2em, below: 1.2em, mdimage(path)))
#let mdmath(path) = align(center, block(breakable: false, above: 0.9em, below: 0.9em, mdimage(path)))
#let mathinline(path) = { let s = asset(path); box(baseline: s.b, image(path, width: s.w)) }
`;

/** Typst content for a header/footer template like "{title} · {page} / {pages}". */
export function runningContent(template, vars) {
  const parts = [];
  let last = 0;
  const re = /\{(title|author|date|page|pages)\}/g;
  for (const m of template.matchAll(re)) {
    if (m.index > last) parts.push(`#${str(template.slice(last, m.index))}`);
    if (m[1] === 'page') parts.push('#counter(page).display()');
    else if (m[1] === 'pages') parts.push('#str(counter(page).final().first())');
    else if (vars[m[1]]) parts.push(`#${str(vars[m[1]])}`);
    last = m.index + m[0].length;
  }
  if (last < template.length) parts.push(`#${str(template.slice(last))}`);
  return parts.join('');
}

const lengthPt = n => `${Number(n.toFixed(2))}pt`;

/** `#let sizes = (...)`: the size of each image file, so images keep their size on screen. */
export function sizesTable(sizes) {
  const entries = [...sizes].map(([path, s]) => `${str(path)}: (w: ${lengthPt(s.width)}, b: ${lengthPt(s.baseline ?? 0)})`);
  return `#let sizes = ${entries.length ? `(${entries.join(', ')})` : '(:)'}`;
}

/**
 * Everything before the document body: metadata, page setup with header and footer, the
 * style's text and heading rules, helper functions, and the cover page if asked for.
 */
export function preamble({ docStyle, pageSize, meta = {}, running = null, slides = false }) {
  const style = STYLES[docStyle] ? docStyle : 'classic';
  const vars = { title: meta.title ?? '', author: meta.author ?? '', date: meta.date ?? '' };
  const lines = [];
  lines.push(`#set document(title: ${str(vars.title || 'Document')}${vars.author ? `, author: ${str(String(vars.author))}` : ''})`);
  if (meta.lang) lines.push(`#set text(lang: ${str(String(meta.lang).slice(0, 2))})`);

  const box = (template, skipFirst) => {
    const content = `align(center, text(font: ${SANS}, size: 8.5pt, fill: rgb("#6b7280"))[${runningContent(template, vars)}])`;
    // Page counters need context; on a cover, the first page has no header or footer
    return skipFirst ? `context { if counter(page).get().first() > 1 { ${content} } }` : `context { ${content} }`;
  };
  const header = running?.header ? box(running.header, running.skipFirst) : 'none';
  const footer = running?.footer ? box(running.footer, running.skipFirst) : 'none';
  if (slides) {
    lines.push(`#set page(width: ${SLIDE_MM.width}mm, height: ${SLIDE_MM.height}mm, margin: (x: 22mm, y: 17mm), header: ${header}, footer: ${footer})`);
  } else {
    const paper = pageSize === 'Letter' ? 'us-letter' : 'a4';
    lines.push(`#set page(paper: "${paper}", margin: (x: ${MARGIN_MM.horizontal}mm, y: ${MARGIN_MM.vertical}mm), header: ${header}, footer: ${footer}, header-ascent: 35%, footer-descent: 35%)`);
  }
  lines.push(STYLES[style].trim());
  if (slides) lines.push('#set text(size: 20pt)\n#set par(justify: false)');
  lines.push(HELPERS.trim());

  if (meta.cover === true && !slides) {
    const field = (name, attrs) => (meta[name] ? `#text(${attrs})[#${str(meta[name])}]\n\n` : '');
    lines.push(`#page(header: none, footer: none)[
#v(1fr)
${field('title', `font: ${SANS}, size: 30pt, weight: "bold"`)}${field('subtitle', 'size: 15pt, fill: rgb("#4b5563")')}#v(3em)
${field('author', 'weight: "semibold"')}${field('date', 'fill: rgb("#6b7280")')}#v(2fr)
]`);
  }
  return lines.join('\n');
}
