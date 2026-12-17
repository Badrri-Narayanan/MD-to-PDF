import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initEditor, insertText } from '../src/ui/editor.js';

const key = (el, k, opts = {}) => {
  const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...opts });
  el.dispatchEvent(e);
  return e;
};

describe('editor', () => {
  let editor;
  beforeEach(() => {
    document.body.innerHTML = '<textarea id="ed"></textarea>';
    editor = document.getElementById('ed');
    initEditor({ editor, onChange: vi.fn() });
  });

  it('indents with Tab and outdents with Shift+Tab', () => {
    editor.value = 'a\nb';
    editor.setSelectionRange(0, 3);
    expect(key(editor, 'Tab').defaultPrevented).toBe(true);
    expect(editor.value).toBe('  a\n  b');
    editor.setSelectionRange(0, editor.value.length);
    key(editor, 'Tab', { shiftKey: true });
    expect(editor.value).toBe('a\nb');
  });

  it('lets Tab leave the editor after Escape', () => {
    editor.value = 'a';
    key(editor, 'Escape');
    expect(key(editor, 'Tab').defaultPrevented).toBe(false);
    expect(editor.value).toBe('a');
    expect(key(editor, 'Tab').defaultPrevented).toBe(true);
  });

  it('insertText replaces a range and reports an input event', () => {
    const onInput = vi.fn();
    editor.addEventListener('input', onInput);
    editor.value = 'hello world';
    insertText(editor, 'there', { start: 6, end: 11, select: true });
    expect(editor.value).toBe('hello there');
    expect(editor.value.slice(editor.selectionStart, editor.selectionEnd)).toBe('there');
    expect(onInput).toHaveBeenCalled();
  });
});
