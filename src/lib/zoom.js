export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 2;
const STEPS = [0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];
const EPSILON = 0.001;
const FIT_MODES = ['auto', 'fit-width', 'fit-page'];

export function clampZoom(zoom) {
  if (!Number.isFinite(zoom)) return 1;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

/** The next preset step above (direction > 0) or below the current zoom. */
export function stepZoom(current, direction) {
  if (direction > 0) return STEPS.find(s => s > current + EPSILON) ?? MAX_ZOOM;
  return STEPS.findLast(s => s < current - EPSILON) ?? MIN_ZOOM;
}

export function fitWidthZoom(availableWidth, pageWidth) {
  return clampZoom(availableWidth / pageWidth);
}

export function fitPageZoom(availableWidth, availableHeight, pageWidth, pageHeight) {
  return clampZoom(Math.min(availableWidth / pageWidth, availableHeight / pageHeight));
}

/** A saved zoom: a fit mode name or a number in range; null for anything else. */
export function parseZoom(value) {
  if (FIT_MODES.includes(value)) return value;
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return n >= MIN_ZOOM && n <= MAX_ZOOM ? n : null;
}
