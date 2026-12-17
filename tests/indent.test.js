import { describe, expect, it } from 'vitest';
import { indentEdit } from '../src/lib/indent.js';

const apply = (value, s, e, outdent) => {
  const edit = indentEdit(value, s, e, outdent);
  const next = value.slice(0, edit.start) + edit.text + value.slice(edit.end);
  return { value: next, sel: next.slice(edit.selStart, edit.selEnd), edit };
};

describe('indentEdit', () => {
  it('inserts two spaces at a caret', () => {
    expect(apply('ab', 1, 1).value).toBe('a  b');
  });

  it('indents every line of a selection and keeps it selected', () => {
    const r = apply('one\ntwo\nthree', 1, 6);
    expect(r.value).toBe('  one\n  two\nthree');
    expect(r.sel).toBe('ne\n  tw');
  });

  it('ignores a final line the selection only touches at its start', () => {
    expect(apply('one\ntwo\n', 0, 4).value).toBe('  one\ntwo\n');
  });

  it('outdents by up to two spaces or one tab', () => {
    expect(apply('    a\n b\n\tc\nd', 0, 12, true).value).toBe('  a\nb\nc\nd');
  });

  it('outdents the caret line', () => {
    const r = apply('x\n  y', 4, 4, true);
    expect(r.value).toBe('x\ny');
    expect(r.edit.selStart).toBe(2);
  });
});
