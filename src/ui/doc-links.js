import { headingIds, pageOf } from '../lib/toc.js';

const HEADINGS = 'h1, h2, h3, h4, h5, h6';
const OUTSIDE_FLOW = '.cover, .toc, .footnotes, .callout, .slide-meta';

/** Offset of `el` from the top of `root`'s content box, ignoring zoom. */
export function offsetWithin(el, root) {
  let top = 0;
  for (let node = el; node && node !== root; node = node.offsetParent) top += node.offsetTop;
  return top - parseFloat(getComputedStyle(root).paddingTop || '0');
}

/**
 * Things that depend on the whole document and are redone after every render: heading ids
 * (for links and the outline), ids on the first reference to each footnote (for its back
 * link), and the table of contents with page numbers.
 */
export function createDocLinks({ preview, getDepth }) {
  let breaks = [];
  let tocSignature = '';

  const headings = () => [...preview.querySelectorAll(HEADINGS)].filter(h => !h.closest(OUTSIDE_FLOW));

  function assignIds() {
    const list = headings();
    const ids = headingIds(list.map(h => h.textContent));
    list.forEach((h, i) => { if (h.id !== ids[i]) h.id = ids[i]; });
    const seen = new Set();
    preview.querySelectorAll('.fn-ref a[data-fn]').forEach(a => {
      const n = a.dataset.fn;
      const id = seen.has(n) ? '' : `fnref-${n}`;
      seen.add(n);
      if (a.id !== id) a.id = id;
    });
  }

  function buildToc() {
    const tocs = preview.querySelectorAll('[data-toc]');
    if (!tocs.length) return;
    const depth = getDepth();
    const items = headings().filter(h => Number(h.tagName[1]) <= depth);
    const top = Math.min(...items.map(h => Number(h.tagName[1])));
    const signature = depth + items.map(h => `${h.tagName}${h.id}${h.textContent}`).join('\n');
    for (const toc of tocs) {
      const list = toc.querySelector('.toc-list');
      if (toc.dataset.signature === signature && signature === tocSignature) continue;
      toc.dataset.signature = signature;
      list.replaceChildren(...items.map(h => {
        const li = document.createElement('li');
        li.className = `toc-item toc-l${Number(h.tagName[1]) - top + 1}`;
        li.dataset.target = h.id;
        const a = document.createElement('a');
        a.href = `#${h.id}`;
        a.innerHTML = '<span class="toc-text"></span><span class="toc-dots" aria-hidden="true"></span><span class="toc-page"></span>';
        a.querySelector('.toc-text').textContent = h.textContent;
        li.append(a);
        return li;
      }));
    }
    tocSignature = signature;
    fillPages();
  }

  function fillPages() {
    for (const li of preview.querySelectorAll('[data-toc] .toc-item')) {
      const heading = document.getElementById(li.dataset.target);
      const cell = li.querySelector('.toc-page');
      const text = heading && breaks ? String(pageOf(offsetWithin(heading, preview), breaks)) : '';
      if (cell.textContent !== text) cell.textContent = text;
    }
  }

  // Links inside the document scroll the preview instead of changing the page's URL
  preview.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const target = a.getAttribute('href').length > 1 && document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1)));
    if (!target || !preview.contains(target)) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  return {
    afterUpdate() {
      assignIds();
      buildToc();
    },
    /** Page-break offsets from the page guides, or null when pages aren't known (phone layout). */
    setBreaks(next) {
      breaks = next;
      fillPages();
    },
    refresh() {
      tocSignature = '';
      preview.querySelectorAll('[data-toc]').forEach(t => { delete t.dataset.signature; });
      buildToc();
    },
  };
}
