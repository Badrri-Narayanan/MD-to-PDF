/** Applies a theme setting: "light" or "dark" forces it, anything else follows the system. */
export function applyTheme(value, root = document.documentElement) {
  if (value === 'light' || value === 'dark') root.dataset.theme = value;
  else delete root.dataset.theme;
}
