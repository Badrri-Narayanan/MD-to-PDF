/**
 * Short notifications. `toast(message, { action: { label, onClick }, duration })` adds a
 * button, e.g. Undo; toasts with an action stay up longer.
 */
export function createToast(el, durationMs = 2600) {
  let timer;
  return (message, { action, duration } = {}) => {
    const text = document.createElement('span');
    text.textContent = message;
    el.replaceChildren(text);
    if (action) {
      const button = document.createElement('button');
      button.className = 'toast-action';
      button.textContent = action.label;
      button.addEventListener('click', () => {
        el.classList.remove('show');
        action.onClick();
      }, { once: true });
      el.append(button);
    }
    el.classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(() => el.classList.remove('show'), duration ?? (action ? 8000 : durationMs));
  };
}
