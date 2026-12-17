export const READABLE_SELECTOR = 'h1,h2,h3,h4,h5,h6,p,li,th,td,figure.diagram';
// Parts of the page that aren't read: the table of contents, footnote markers
const UNREAD = '.toc';
const NOT_SPOKEN = '.fn-ref, .fn-back';

const DIAGRAM_NAMES = { pie: 'pie chart', xychart: 'chart', 'flowchart-v2': 'flowchart', sequence: 'sequence diagram', gantt: 'Gantt chart' };

/** What to say for a diagram: its accessible title and description, or what kind it is. */
function diagramText(figure) {
  const svg = figure.querySelector('.diagram-render svg');
  const title = svg?.querySelector('title')?.textContent.trim();
  const desc = svg?.querySelector('desc')?.textContent.trim();
  const type = svg?.getAttribute('aria-roledescription');
  const kind = figure.dataset.kind === 'chart' ? 'Chart' : `Diagram${type ? `, ${DIAGRAM_NAMES[type] ?? type}` : ''}`;
  return [title ? `${kind}: ${title}.` : `${kind}.`, desc].filter(Boolean).join(' ');
}

/** The text to speak for one block. List items read only their own text; nested lists and paragraphs are separate blocks. */
export function blockText(el) {
  if (el.matches('figure.diagram')) return diagramText(el);
  const clone = el.cloneNode(true);
  clone.querySelectorAll('.math').forEach(n => n.replaceWith(' formula '));
  if (el.tagName === 'LI') clone.querySelectorAll('ul,ol,p').forEach(n => n.remove());
  clone.querySelectorAll(NOT_SPOKEN).forEach(n => n.remove());
  return clone.textContent.replace(/\s+/g, ' ').trim();
}

/** Splits rendered document into speakable blocks, in reading order. Code blocks are skipped. */
export function collectBlocks(root) {
  return [...root.querySelectorAll(READABLE_SELECTOR)]
    .filter(el => !el.closest(UNREAD))
    .map(el => ({ el, text: blockText(el) }))
    .filter(block => block.text);
}

/** Index of the block containing (or contained by) the clicked node, or -1. */
export function indexOfBlock(blocks, target) {
  const block = target.closest?.(READABLE_SELECTOR);
  if (!block) return -1;
  return blocks.findIndex(b => b.el === block || b.el.contains(block) || block.contains(b.el));
}
