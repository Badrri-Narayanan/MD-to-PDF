import { isMarkdownFile } from '../lib/files.js';
import { canOpenWithHandle, pickFiles } from './file-access.js';

/**
 * Wires the import button, file picker and page-wide drag & drop. Calls onImport with
 * [{ text, name, handle? }] for the accepted files; `handle` (Chromium) lets a file be
 * saved back in place.
 */
export function initImport({ button, input, onImport, onReject }) {
  async function handle(entries) {
    const accepted = [];
    for (const { file, handle: fileHandle } of entries) {
      if (!isMarkdownFile(file)) {
        onReject(file);
        continue;
      }
      accepted.push({ text: await file.text(), name: file.name, handle: fileHandle });
    }
    if (accepted.length) onImport(accepted);
  }

  async function open() {
    if (canOpenWithHandle()) handle(await pickFiles());
    else input.click();
  }

  button.addEventListener('click', open);
  input.addEventListener('change', () => {
    handle([...input.files].map(file => ({ file })));
    input.value = '';
  });

  // dragenter/dragleave fire for every child element, so count depth to know when the drag leaves the page
  let dragDepth = 0;
  const endDrag = () => {
    dragDepth = 0;
    document.body.classList.remove('dragging');
  };
  document.addEventListener('dragenter', e => {
    if (!e.dataTransfer.types.includes('Files')) return;
    dragDepth++;
    document.body.classList.add('dragging');
  });
  document.addEventListener('dragleave', () => {
    if (--dragDepth <= 0) endDrag();
  });
  document.addEventListener('dragover', e => e.preventDefault());
  document.addEventListener('drop', e => {
    e.preventDefault();
    endDrag();
    if (e.handledByEditor) return; // an image dropped on the editor is inserted there instead
    handle([...e.dataTransfer.files].map(file => ({ file })));
  });

  return { open };
}
