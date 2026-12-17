/** A message that stays until one of its buttons is pressed. */
export function createBanner(el) {
  return {
    show(message, actions) {
      const text = document.createElement('span');
      text.textContent = message;
      el.replaceChildren(text, ...actions.map(({ label, onClick, primary }) => {
        const button = document.createElement('button');
        button.className = primary ? 'btn small primary' : 'btn small';
        button.textContent = label;
        button.addEventListener('click', () => {
          el.hidden = true;
          onClick();
        });
        return button;
      }));
      el.hidden = false;
    },
    hide() {
      el.hidden = true;
    },
  };
}
