/**
 * Settings popover. Each radio group or checkbox in the panel is a setting named by its
 * `name`; `defaults` lists the settings and their fallback values (checkboxes use "on"/"off").
 * Saved values are restored on start, and every change is saved and reported through onChange.
 */
export function initSettings({ button, panel, store, defaults, onChange }) {
  const values = {};
  const inputsFor = name => [...panel.querySelectorAll(`input[name="${name}"]`)];
  const isToggle = name => inputsFor(name)[0]?.type === 'checkbox';
  const isValid = (name, value) =>
    isToggle(name) ? value === 'on' || value === 'off' : inputsFor(name).some(input => input.value === value);

  function set(name, value, { save = true } = {}) {
    values[name] = value;
    for (const input of inputsFor(name)) {
      input.checked = input.type === 'checkbox' ? value === 'on' : input.value === value;
    }
    if (save) store.set(name, value);
    onChange(name, value);
  }

  for (const [name, fallback] of Object.entries(defaults)) {
    const saved = store.get(name);
    set(name, isValid(name, saved) ? saved : fallback, { save: false });
  }

  panel.addEventListener('change', ({ target }) => {
    if (!(target.name in defaults)) return;
    set(target.name, target.type === 'checkbox' ? (target.checked ? 'on' : 'off') : target.value);
  });

  const setOpen = open => {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  };
  button.addEventListener('click', () => setOpen(panel.hidden));
  document.addEventListener('pointerdown', e => {
    if (!panel.hidden && !panel.contains(e.target) && !button.contains(e.target)) setOpen(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || panel.hidden) return;
    setOpen(false);
    button.focus();
  });

  return { get: name => values[name], set };
}
