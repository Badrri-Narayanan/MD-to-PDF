const MIN_SCALE = 0.5;

/**
 * Shrinks a slide's content to fit when there is too much of it, down to half size; beyond
 * that the slide is flagged (on screen only).
 */
export function fitSlides(root) {
  for (const slide of root.querySelectorAll('.slide')) {
    const content = slide.querySelector('.slide-content');
    if (!content) continue;
    content.style.transform = '';
    content.style.width = '';
    const style = getComputedStyle(slide);
    const available = slide.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const needed = content.scrollHeight;
    if (!available || needed <= available) {
      slide.removeAttribute('data-overflow');
      continue;
    }
    const scale = Math.max(MIN_SCALE, available / needed);
    content.style.transform = `scale(${scale})`;
    content.style.width = `${100 / scale}%`;
    if (needed * scale > available + 1) slide.dataset.overflow = '';
    else slide.removeAttribute('data-overflow');
  }
}

/**
 * Full-screen presenter: one slide at a time, scaled to the screen. Arrow keys, Space and
 * Page Up/Down move between slides, Home/End jump, Esc leaves, and N turns on narration,
 * which reads each slide aloud and moves on when it finishes.
 */
export function initPresenter({ button, overlay, preview, reader, collectSlideBlocks, toast }) {
  const stage = overlay.querySelector('.presenter-stage');
  const counter = overlay.querySelector('.presenter-count');
  const narrateBtn = overlay.querySelector('[data-action="narrate"]');
  let slides = [];
  let current = 0;
  let narrating = false;
  let idleTimer = 0;
  let advanceTimer = 0;

  function fit() {
    const scale = Math.min(innerWidth / 1280, innerHeight / 720);
    stage.style.transform = `scale(${scale})`;
  }

  function show(i) {
    current = Math.min(Math.max(i, 0), slides.length - 1);
    const clone = slides[current].cloneNode(true);
    clone.removeAttribute('data-overflow');
    stage.className = `presenter-stage doc ${[...preview.classList].filter(c => c !== 'paper').join(' ')}`;
    stage.replaceChildren(clone);
    counter.textContent = `${current + 1} / ${slides.length}`;
    if (narrating) narrate();
  }

  function narrate() {
    clearTimeout(advanceTimer);
    const range = collectSlideBlocks(slides[current]);
    if (!reader || !range) return;
    reader.playFrom(range.start, range.end);
  }

  function setNarrating(on) {
    narrating = on && Boolean(reader);
    narrateBtn.setAttribute('aria-pressed', String(narrating));
    if (narrating) narrate();
    else {
      clearTimeout(advanceTimer);
      reader?.stop();
    }
  }

  reader?.addFinishListener(() => {
    if (!narrating || overlay.hidden) return;
    if (current >= slides.length - 1) {
      setNarrating(false);
      return;
    }
    advanceTimer = setTimeout(() => show(current + 1), 600);
  });

  async function open() {
    slides = [...preview.querySelectorAll('.slide')];
    if (!slides.length) return;
    overlay.hidden = false;
    overlay.focus();
    fit();
    show(0);
    try {
      await overlay.requestFullscreen?.();
    } catch {
      // Full screen refused (e.g. in an iframe): the overlay still covers the window
    }
    overlay.focus();
  }

  function close() {
    setNarrating(false);
    overlay.hidden = true;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    button.focus();
  }

  const KEYS = {
    ArrowRight: () => show(current + 1), ArrowDown: () => show(current + 1), ' ': () => show(current + 1), PageDown: () => show(current + 1),
    ArrowLeft: () => show(current - 1), ArrowUp: () => show(current - 1), PageUp: () => show(current - 1),
    Home: () => show(0), End: () => show(slides.length - 1),
    Escape: close, n: () => setNarrating(!narrating), N: () => setNarrating(!narrating),
  };
  // Listen on the document, not the overlay, so keys work even before focus reaches it
  document.addEventListener('keydown', e => {
    if (overlay.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    const action = KEYS[e.key];
    if (!action) return;
    e.preventDefault();
    e.stopPropagation();
    action();
  }, true);
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && !overlay.hidden) close();
  });
  addEventListener('resize', () => { if (!overlay.hidden) fit(); });

  let downX = null;
  overlay.addEventListener('pointerdown', e => { downX = e.clientX; });
  overlay.addEventListener('pointerup', e => {
    if (downX === null || e.target.closest('button')) return;
    const dx = e.clientX - downX;
    downX = null;
    if (Math.abs(dx) > 50) show(current + (dx < 0 ? 1 : -1));
    else if (e.pointerType === 'mouse') show(current + 1);
  });
  overlay.addEventListener('pointermove', () => {
    overlay.classList.add('pointer');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => overlay.classList.remove('pointer'), 1800);
  });
  overlay.querySelector('[data-action="prev"]').addEventListener('click', () => show(current - 1));
  overlay.querySelector('[data-action="next"]').addEventListener('click', () => show(current + 1));
  narrateBtn.addEventListener('click', () => {
    if (!reader) toast('Read aloud is not supported in this browser');
    setNarrating(!narrating);
  });
  overlay.querySelector('[data-action="close"]').addEventListener('click', close);
  button.addEventListener('click', open);

  return { open, close, get current() { return current; } };
}
