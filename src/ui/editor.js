import { indentEdit } from '../lib/indent.js';

/**
 * Replaces `start`–`end` of the editor's text with `text` so that ⌘/Ctrl+Z undoes it, using
 * the browser's own editing command where it exists. Selects the inserted text when asked.
 */
export function insertText(editor, text, { start = editor.selectionStart, end = editor.selectionEnd, select = false } = {}) {
  editor.focus({ preventScroll: true });
  editor.setSelectionRange(start, end);
  const done = text
    ? document.execCommand?.('insertText', false, text)
    : start === end || document.execCommand?.('delete', false);
  if (!done) {
    editor.setRangeText(text, start, end, 'end');
    editor.dispatchEvent(new Event('input', { bubbles: true }));
  }
  if (select) editor.setSelectionRange(start, start + text.length);
}

/**
 * Editor keys: Tab and Shift+Tab indent and outdent the selected lines. Tab would otherwise
 * trap keyboard users, so pressing Escape first lets the next Tab move focus on as usual.
 */
export function initEditor({ editor, onChange, debounceMs = 120 }) {
  let timer = 0;
  editor.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = 0;
      onChange();
    }, debounceMs);
  });
  // Leaving the page: apply the last keystrokes now, so autosave sees them. Registered before
  // the library's own handlers, which then save.
  const flushPending = () => {
    if (!timer) return;
    clearTimeout(timer);
    timer = 0;
    onChange();
  };
  addEventListener('pagehide', flushPending);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushPending(); });

  let escaped = false;
  editor.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      escaped = true;
      return;
    }
    const wasEscaped = escaped;
    escaped = false;
    if (e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey || wasEscaped) return;
    e.preventDefault();
    const edit = indentEdit(editor.value, editor.selectionStart, editor.selectionEnd, e.shiftKey);
    if (edit.text === editor.value.slice(edit.start, edit.end)) return;
    insertText(editor, edit.text, { start: edit.start, end: edit.end });
    editor.setSelectionRange(edit.selStart, edit.selEnd);
  });

  return {
    /** Runs the pending change callback now instead of after the debounce. */
    flush() {
      clearTimeout(timer);
      timer = 0;
      onChange();
    },
  };
}
