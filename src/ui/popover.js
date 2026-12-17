/**
 * A button that toggles a panel: closes on Escape (returning focus to the button) and on a
 * click outside. Returns { open, close, toggle, isOpen }.
 */
export function initPopover({ button, panel, onOpen = () => {}, onClose = () => {} }) {
  const isOpen = () => !panel.hidden;
  function setOpen(open) {
    if (open === isOpen()) return;
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (open) onOpen();
    else onClose();
  }
  button.addEventListener('click', () => setOpen(!isOpen()));
  document.addEventListener('pointerdown', e => {
    if (isOpen() && !panel.contains(e.target) && !button.contains(e.target)) setOpen(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !isOpen()) return;
    if (document.querySelector('dialog[open]')) return; // the dialog handles its own Escape
    setOpen(false);
    button.focus();
  });
  return { open: () => setOpen(true), close: () => setOpen(false), toggle: () => setOpen(!isOpen()), isOpen };
}
