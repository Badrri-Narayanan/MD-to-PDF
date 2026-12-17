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

const SKIPPED_IN_LIST_ITEM = 'ul, ol, p';

/**
 * The text to speak for one block, with a map from each character back to the DOM, so the
 * word being spoken can be highlighted and a clicked word can be found in the text. List
 * items read only their own text (nested lists and paragraphs are blocks of their own);
 * footnote markers are skipped and formulas are read as "formula".
 *
 * @returns {{ text: string, locate(i): {node, offset}|null, offsetOf(node, offset): number }}
 */
export function speechText(el) {
  if (el.matches('figure.diagram')) {
    const text = diagramText(el);
    return { text, locate: () => null, offsetOf: () => 0 };
  }
  const chars = [];
  const map = [];
  const emit = (ch, node, offset) => {
    if (/\s/.test(ch)) {
      if (!chars.length || chars.at(-1) === ' ') return;
      ch = ' ';
    }
    chars.push(ch);
    map.push({ node, offset });
  };
  const skip = node => {
    for (let n = node.parentElement; n && n !== el; n = n.parentElement) {
      if (n.matches(NOT_SPOKEN)) return true;
      if (el.tagName === 'LI' && n.matches(SKIPPED_IN_LIST_ITEM)) return true;
    }
    return false;
  };
  const walk = node => {
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        if (skip(child)) continue;
        for (let i = 0; i < child.data.length; i++) emit(child.data[i], child, i);
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        if (child.matches('.math')) {
          if (skip(child)) continue;
          for (const ch of ' formula ') emit(ch, child, 0);
        } else {
          walk(child);
        }
      }
    }
  };
  walk(el);
  while (chars.at(-1) === ' ') {
    chars.pop();
    map.pop();
  }
  return {
    text: chars.join(''),
    locate: i => map[Math.min(Math.max(i, 0), map.length - 1)] ?? null,
    offsetOf(node, offset) {
      let best = 0;
      for (let i = 0; i < map.length; i++) {
        if (map[i].node === node && map[i].offset <= offset) best = i;
        else if (map[i].node === node) break;
      }
      return best;
    },
  };
}

/** The text to speak for one block. */
export function blockText(el) {
  return speechText(el).text;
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
