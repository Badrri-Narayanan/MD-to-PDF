/** Editor share of the pane space; matches the original 1fr : 1.15fr layout. */
export const DEFAULT_FRACTION = 1 / 2.15;
export const MIN_PANE_PX = 280;

/** Keeps both panes at least `minPane` wide; falls back to the default for bad input. */
export function clampFraction(fraction, trackWidth, minPane = MIN_PANE_PX) {
  if (!Number.isFinite(fraction)) return DEFAULT_FRACTION;
  if (!(trackWidth > 0)) return fraction;
  const min = minPane / trackWidth;
  if (min >= 0.5) return 0.5;
  return Math.min(Math.max(fraction, min), 1 - min);
}

/** Editor fraction for a pointer at `clientX`, given the editor's left edge and the handle width. */
export function fractionFromPointer(clientX, trackLeft, trackWidth, handleWidth) {
  return (clientX - trackLeft - handleWidth / 2) / trackWidth;
}

/** Parses a saved value; null for anything that isn't a number strictly between 0 and 1. */
export function parseFraction(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return n > 0 && n < 1 ? n : null;
}
