const ALLOWED = {
  docStyle: ['classic', 'github', 'academic', 'minimal'],
  docFont: ['auto', 'serif', 'sans'],
  page: ['A4', 'Letter'],
};
const META_KEYS = { style: 'docStyle', font: 'docFont', page: 'page' };

function normalise(setting, value) {
  const text = String(value).trim().toLowerCase();
  return ALLOWED[setting].find(option => option.toLowerCase() === text) ?? null;
}

/**
 * Settings the document chooses for itself in its front matter (`style`, `font`, `page`).
 * Invalid values are ignored. Returns { setting: value } for the valid ones.
 */
export function documentOverrides(meta) {
  const overrides = {};
  for (const [key, setting] of Object.entries(META_KEYS)) {
    if (meta[key] === undefined) continue;
    const value = normalise(setting, meta[key]);
    if (value) overrides[setting] = value;
  }
  if (meta.mode !== undefined && String(meta.mode).toLowerCase() === 'slides') overrides.mode = 'slides';
  return overrides;
}

/** The value in effect for each setting: the document's choice, else the panel's. */
export function resolveSettings(panel, overrides) {
  return { ...panel, mode: 'document', ...overrides };
}
