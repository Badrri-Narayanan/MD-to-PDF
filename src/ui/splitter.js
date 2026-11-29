import { DEFAULT_FRACTION, clampFraction, fractionFromPointer, parseFraction } from '../lib/split.js';

const KEY_STEP = 0.02;

/** Draggable divider between the editor and preview panes. */
export function initSplitter({ handle, workspace, editorPane, previewPane, store }) {
  let fraction = parseFraction(store.get('split')) ?? DEFAULT_FRACTION;

  const trackWidth = () => editorPane.getBoundingClientRect().width + previewPane.getBoundingClientRect().width;

  function apply(next) {
    // Hidden in single-pane views and the phone layout: keep the split for when it comes back
    if (!handle.offsetWidth) return;
    fraction = clampFraction(next, trackWidth());
    // fr values summing to less than 1 would not fill the row, so scale them up.
    workspace.style.setProperty('--editor-fr', `${fraction * 1000}fr`);
    workspace.style.setProperty('--preview-fr', `${(1 - fraction) * 1000}fr`);
    handle.setAttribute('aria-valuenow', String(Math.round(fraction * 100)));
  }

  const save = () => store.set('split', String(fraction));

  handle.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    document.body.classList.add('resizing');
  });
  handle.addEventListener('pointermove', e => {
    if (!handle.hasPointerCapture(e.pointerId)) return;
    const left = editorPane.getBoundingClientRect().left;
    apply(fractionFromPointer(e.clientX, left, trackWidth(), handle.getBoundingClientRect().width));
  });
  const endDrag = e => {
    if (!handle.hasPointerCapture(e.pointerId)) return;
    handle.releasePointerCapture(e.pointerId);
    document.body.classList.remove('resizing');
    save();
  };
  handle.addEventListener('pointerup', endDrag);
  handle.addEventListener('pointercancel', endDrag);

  handle.addEventListener('keydown', e => {
    const delta = { ArrowLeft: -KEY_STEP, ArrowRight: KEY_STEP }[e.key];
    if (delta === undefined) return;
    e.preventDefault();
    apply(fraction + delta);
    save();
  });
  handle.addEventListener('dblclick', () => {
    apply(DEFAULT_FRACTION);
    save();
  });

  // Re-clamp when the window shrinks so a saved split can't squeeze a pane below its minimum.
  window.addEventListener('resize', () => apply(fraction));
  apply(fraction);

  return { refresh: () => apply(fraction) };
}
