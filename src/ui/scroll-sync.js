import { interpolate, monotonic } from '../lib/scroll-sync.js';

/**
 * Keeps the editor and preview scrolled to the same place, and selects a block's source
 * line when it is clicked in the preview. Positions are matched through each preview
 * block's data-line, so long code blocks or images don't throw the alignment off.
 */
export function initScrollSync({ editor, preview, scroll, isEditorVisible, isSyncOn }) {
  // A hidden copy of the editor's text, one div per line, to measure where each
  // (possibly wrapped) line starts
  const mirror = document.createElement('div');
  mirror.className = 'editor-mirror';
  mirror.setAttribute('aria-hidden', 'true');
  editor.after(mirror);

  let lineTops = null;
  let points = null;
  const expected = new Map(); // element -> scrollTop we set, so its scroll event is ignored

  function measureLines() {
    if (lineTops) return lineTops;
    mirror.style.width = `${editor.clientWidth}px`;
    mirror.replaceChildren(...editor.value.split('\n').map(text => {
      const line = document.createElement('div');
      line.textContent = text || '​';
      return line;
    }));
    lineTops = [...mirror.children].map(line => line.offsetTop);
    mirror.replaceChildren();
    return lineTops;
  }

  function anchors() {
    if (points) return points;
    const tops = measureLines();
    const origin = scroll.getBoundingClientRect().top - scroll.scrollTop;
    const editorMax = editor.scrollHeight - editor.clientHeight;
    const previewMax = scroll.scrollHeight - scroll.clientHeight;
    const blocks = [...preview.querySelectorAll('[data-line]')]
      .map(el => [tops[Number(el.dataset.line)], el.getBoundingClientRect().top - origin])
      .filter(([e, p]) => e !== undefined && e < editorMax && p < previewMax);
    points = monotonic([[0, 0], ...blocks, [editorMax, previewMax]]);
    return points;
  }

  const invalidate = () => { points = null; };
  const invalidateAll = () => { lineTops = null; points = null; };

  function drive(el, top) {
    const clamped = Math.max(0, Math.min(top, el.scrollHeight - el.clientHeight));
    if (Math.abs(el.scrollTop - clamped) < 1) return;
    expected.set(el, clamped);
    el.scrollTop = clamped;
  }

  function follow(source) {
    const pts = anchors();
    if (source === editor) drive(scroll, interpolate(pts, editor.scrollTop));
    else drive(editor, interpolate(pts.map(([e, p]) => [p, e]), scroll.scrollTop));
  }

  function onScroll(el) {
    let frame = 0;
    return () => {
      const mine = expected.get(el);
      if (mine !== undefined && Math.abs(el.scrollTop - mine) < 2) {
        expected.delete(el);
        return;
      }
      expected.delete(el);
      if (!isEditorVisible() || !isSyncOn() || frame) return;
      frame = requestAnimationFrame(() => { frame = 0; follow(el); });
    };
  }
  editor.addEventListener('scroll', onScroll(editor));
  scroll.addEventListener('scroll', onScroll(scroll));

  // Click a block in the preview to select its source line in the editor
  preview.addEventListener('click', e => {
    if (!isEditorVisible() || !window.getSelection()?.isCollapsed) return;
    if (e.target.closest('a, input, button')) return;
    const block = e.target.closest('[data-line]');
    if (!block) return;
    const line = Number(block.dataset.line);
    const lines = editor.value.split('\n');
    if (line >= lines.length) return;
    const start = lines.slice(0, line).reduce((sum, text) => sum + text.length + 1, 0);
    editor.focus({ preventScroll: true });
    editor.setSelectionRange(start, start + lines[line].length);
    // Put the line at the same height on screen as the block that was clicked
    const onScreen = block.getBoundingClientRect().top - scroll.getBoundingClientRect().top;
    drive(editor, measureLines()[line] - onScreen);
  });

  editor.addEventListener('input', invalidateAll);
  new ResizeObserver(invalidateAll).observe(editor);
  new ResizeObserver(invalidate).observe(scroll);
  new ResizeObserver(invalidate).observe(preview);
  new MutationObserver(invalidate).observe(preview, { childList: true });

  return {
    /** Call after anything moves preview content without resizing it (zoom, layout switch). */
    refresh() {
      invalidateAll();
      if (isEditorVisible() && isSyncOn()) follow(editor);
    },
  };
}
