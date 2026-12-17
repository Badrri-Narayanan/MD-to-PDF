import { fitPageZoom, fitWidthZoom, parseZoom, stepZoom } from '../lib/zoom.js';
import { PHONE_QUERY } from '../lib/breakpoints.js';

/**
 * Preview zoom. The mode is a number, "fit-width", "fit-page", or "auto" (fit width but
 * never above 100%). Fit modes follow the pane as it resizes. On phone-sized screens the
 * paper is fluid, so fit modes mean 100% there and zoom just scales the text.
 */
export function initZoom({ wrapper, scroll, controls, store, getPage, onZoom = () => {} }) {
  const { outBtn, inBtn, levelBtn, fitWidthBtn, fitPageBtn } = controls;
  const fluid = matchMedia(PHONE_QUERY);
  let mode = parseZoom(store.get('zoom')) ?? 'auto';
  let factor = 1;

  function available() {
    const style = getComputedStyle(scroll);
    return {
      width: scroll.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
      height: scroll.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom),
    };
  }

  function target() {
    if (typeof mode === 'number') return mode;
    if (fluid.matches || !scroll.clientWidth) return fluid.matches ? 1 : factor;
    const page = getPage();
    const { width, height } = available();
    if (mode === 'fit-page') return fitPageZoom(width, height, page.width, page.height);
    const fit = fitWidthZoom(width, page.width);
    return mode === 'auto' ? Math.min(1, fit) : fit;
  }

  function apply() {
    const next = Math.round(target() * 1000) / 1000;
    if (next !== factor) {
      // Keep the same part of the document in view while the scale changes
      const range = scroll.scrollHeight - scroll.clientHeight;
      const ratio = range > 0 ? scroll.scrollTop / range : 0;
      factor = next;
      wrapper.style.zoom = String(factor);
      scroll.scrollTop = ratio * (scroll.scrollHeight - scroll.clientHeight);
      onZoom(factor);
    }
    levelBtn.textContent = `${Math.round(factor * 100)}%`;
    fitWidthBtn.setAttribute('aria-pressed', String(mode === 'fit-width'));
    fitPageBtn.setAttribute('aria-pressed', String(mode === 'fit-page'));
  }

  function setMode(next) {
    mode = next;
    store.set('zoom', String(mode));
    apply();
  }

  const zoomBy = direction => setMode(stepZoom(factor, direction));
  outBtn.addEventListener('click', () => zoomBy(-1));
  inBtn.addEventListener('click', () => zoomBy(1));
  levelBtn.addEventListener('click', () => setMode(1));
  fitWidthBtn.addEventListener('click', () => setMode(mode === 'fit-width' ? 'auto' : 'fit-width'));
  fitPageBtn.addEventListener('click', () => setMode(mode === 'fit-page' ? 'auto' : 'fit-page'));

  // ⌘/Ctrl + − 0 zoom the preview instead of the whole page
  document.addEventListener('keydown', e => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
    const action = { '=': 1, '+': 1, '-': -1, _: -1, 0: 0 }[e.key];
    if (action === undefined) return;
    e.preventDefault();
    if (action === 0) setMode(1);
    else zoomBy(action);
  });

  new ResizeObserver(apply).observe(scroll);
  fluid.addEventListener('change', apply);
  apply();

  return {
    refresh: apply,
    get factor() { return factor; },
  };
}
