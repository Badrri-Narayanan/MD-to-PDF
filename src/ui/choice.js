/**
 * Asks the user to pick one of a few options in a small dialog. Resolves to the chosen
 * option's value, or null when dismissed.
 */
export function createChooser(dialog) {
  const heading = dialog.querySelector('.choice-title');
  const message = dialog.querySelector('.choice-message');
  const buttons = dialog.querySelector('.choice-buttons');
  return ({ title, text, options }) => new Promise(resolve => {
    heading.textContent = title;
    message.textContent = text;
    let value = null;
    buttons.replaceChildren(...options.map(option => {
      const btn = document.createElement('button');
      btn.className = option.primary ? 'btn primary' : 'btn';
      btn.textContent = option.label;
      btn.addEventListener('click', () => {
        value = option.value;
        dialog.close();
      });
      return btn;
    }));
    dialog.addEventListener('close', () => resolve(value), { once: true });
    dialog.showModal();
    buttons.querySelector('.primary')?.focus();
  });
}
