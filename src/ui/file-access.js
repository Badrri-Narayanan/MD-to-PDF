/**
 * Opening and saving files. Where the File System Access API exists (Chromium), files are
 * opened with a handle so they can be saved back in place; elsewhere saving downloads a copy.
 */
export const canSaveInPlace = () => typeof window.showSaveFilePicker === 'function';
export const canOpenWithHandle = () => typeof window.showOpenFilePicker === 'function';

const MARKDOWN_TYPES = [{ description: 'Markdown', accept: { 'text/markdown': ['.md', '.markdown', '.mdown', '.txt'] } }];

const isAbort = err => err?.name === 'AbortError';

/** Asks for Markdown files; resolves to [{ file, handle }], or [] if cancelled. */
export async function pickFiles() {
  try {
    const handles = await window.showOpenFilePicker({ multiple: true, types: MARKDOWN_TYPES });
    return Promise.all(handles.map(async handle => ({ file: await handle.getFile(), handle })));
  } catch (err) {
    if (isAbort(err)) return [];
    throw err;
  }
}

async function writable(handle) {
  const options = { mode: 'readwrite' };
  if ((await handle.queryPermission?.(options)) === 'granted') return true;
  return (await handle.requestPermission?.(options)) === 'granted';
}

/**
 * Saves text to the file behind `handle`, or asks where to save it. Returns the handle used,
 * null when the user cancelled, or 'downloaded' when the browser can only download.
 */
export async function saveText(text, { handle, suggestedName, type = 'text/markdown' }) {
  if (!canSaveInPlace()) {
    downloadBlob(new Blob([text], { type: `${type};charset=utf-8` }), suggestedName);
    return 'downloaded';
  }
  let target = handle && (await writable(handle).catch(() => false)) ? handle : null;
  if (!target) {
    try {
      target = await window.showSaveFilePicker({ suggestedName, types: MARKDOWN_TYPES });
    } catch (err) {
      if (isAbort(err)) return null;
      throw err;
    }
  }
  const stream = await target.createWritable();
  await stream.write(text);
  await stream.close();
  return target;
}

export function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
