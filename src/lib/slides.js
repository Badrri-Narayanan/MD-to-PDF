import { stampLines } from './markdown.js';

/** Whether the front matter asks for slides. */
export const isSlides = meta => String(meta.mode ?? '').toLowerCase() === 'slides';

function stampedHtml(block) {
  const template = document.createElement('template');
  template.innerHTML = block.html;
  const first = template.content.firstElementChild;
  if (first) stampLines(first, block);
  return template.innerHTML;
}

/**
 * Groups blocks into slides, splitting at each top-level horizontal rule (`---`). A `---`
 * inside a code block is code, not a separator, because only top-level hr tokens count.
 * A slide holding nothing but a heading is a title slide.
 *
 * Each slide's key includes its blocks' lines, since their line stamps live inside its HTML.
 */
export function groupSlides(blocks) {
  const groups = [[]];
  for (const block of blocks) {
    if (block.token?.type === 'hr') groups.push([]);
    else groups.at(-1).push(block);
  }
  return groups.filter(g => g.length).map(group => {
    const titleOnly = group.length === 1 && group[0].token?.type === 'heading';
    const html = group.map(stampedHtml).join('');
    return {
      key: `slide\0${titleOnly ? 'T' : ''}${group.map(b => `${b.key}@${b.line}`).join('\u0001')}`,
      line: group[0].line,
      endLine: group.at(-1).endLine,
      html: `<section class="slide${titleOnly ? ' title-slide' : ''}"><div class="slide-content">${html}</div></section>`,
    };
  });
}
