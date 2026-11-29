import { collectBlocks } from '../lib/speech-blocks.js';
import { outlineDepths, sectionEnd } from '../lib/outline.js';

const HEADING = /^H([1-6])$/;
const SPY_OFFSET_PX = 80;

/**
 * Outline sidebar built from the document's headings: click to jump, ▶ to read just that
 * section, and the section currently at the top of the preview is highlighted.
 */
export function initOutline({ panel, list, toggle, preview, scroll, store, onReadSection, onToggle = () => {} }) {
  let items = [];

  function build() {
    const blocks = collectBlocks(preview);
    const levels = blocks.map(b => Number(HEADING.exec(b.el.tagName)?.[1] ?? 0));
    const headings = levels.flatMap((level, i) => (level ? [i] : []));
    items = [];

    if (!headings.length) {
      const empty = document.createElement('li');
      empty.className = 'outline-empty';
      empty.textContent = 'Add # headings to see an outline here.';
      list.replaceChildren(empty);
      return;
    }

    const depths = outlineDepths(headings.map(i => levels[i]));
    list.replaceChildren(...headings.map((blockIndex, n) => {
      const { el, text } = blocks[blockIndex];
      const li = document.createElement('li');
      li.style.setProperty('--depth', depths[n]);

      const link = document.createElement('button');
      link.className = 'outline-link';
      link.textContent = text;
      link.title = text;
      link.addEventListener('click', () => scrollToHeading(el));
      li.append(link);

      if (onReadSection) {
        const play = document.createElement('button');
        play.className = 'outline-play';
        play.setAttribute('aria-label', `Read "${text}" aloud`);
        play.title = 'Read this section aloud';
        play.innerHTML = '<svg><use href="#i-play"/></svg>';
        play.addEventListener('click', () => onReadSection(blockIndex, sectionEnd(levels, blockIndex)));
        li.append(play);
      }

      items.push({ el, li });
      return li;
    }));
    spy();
  }

  function scrollToHeading(el) {
    const top = el.getBoundingClientRect().top - scroll.getBoundingClientRect().top + scroll.scrollTop - 16;
    scroll.scrollTo({ top, behavior: 'smooth' });
  }

  function spy() {
    if (panel.hidden || !items.length) return;
    const line = scroll.getBoundingClientRect().top + SPY_OFFSET_PX;
    let current = 0;
    items.forEach((item, i) => {
      if (item.el.getBoundingClientRect().top <= line) current = i;
    });
    items.forEach((item, i) => item.li.classList.toggle('current', i === current));
  }

  function setOpen(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-pressed', String(open));
    store.set('outline', open ? 'on' : 'off');
    spy();
    onToggle(open);
  }

  let frame = 0;
  scroll.addEventListener('scroll', () => {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; spy(); });
  });
  toggle.addEventListener('click', () => setOpen(panel.hidden));
  new MutationObserver(build).observe(preview, { childList: true });

  build();
  setOpen(store.get('outline') === 'on');
}
