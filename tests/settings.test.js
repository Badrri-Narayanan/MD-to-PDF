import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createStore } from '../src/lib/storage.js';
import { initSettings } from '../src/ui/settings.js';

function memoryBackend(initial = {}) {
  const data = { ...initial };
  return { getItem: k => data[k] ?? null, setItem: (k, v) => { data[k] = String(v); }, data };
}

describe('initSettings', () => {
  let button;
  let panel;

  beforeEach(() => {
    document.body.innerHTML = `
      <button id="btn"></button>
      <div id="panel" hidden>
        <input type="radio" name="layout" value="split"><input type="radio" name="layout" value="editor">
        <input type="checkbox" name="sync">
      </div>`;
    button = document.getElementById('btn');
    panel = document.getElementById('panel');
  });

  const setup = backend => {
    const onChange = vi.fn();
    const settings = initSettings({
      button, panel, onChange,
      store: createStore('t.', () => backend),
      defaults: { layout: 'split', sync: 'on' },
    });
    return { settings, onChange };
  };

  it('restores saved values and reports them', () => {
    const { onChange } = setup(memoryBackend({ 't.layout': 'editor', 't.sync': 'off' }));
    expect(panel.querySelector('[value=editor]').checked).toBe(true);
    expect(panel.querySelector('[name=sync]').checked).toBe(false);
    expect(onChange).toHaveBeenCalledWith('layout', 'editor');
    expect(onChange).toHaveBeenCalledWith('sync', 'off');
  });

  it('falls back to the default for missing or unknown saved values', () => {
    const { settings } = setup(memoryBackend({ 't.layout': 'sideways' }));
    expect(settings.get('layout')).toBe('split');
    expect(settings.get('sync')).toBe('on');
  });

  it('saves and reports changes made in the panel', () => {
    const backend = memoryBackend();
    const { onChange } = setup(backend);
    const box = panel.querySelector('[name=sync]');
    box.checked = false;
    box.dispatchEvent(new Event('change', { bubbles: true }));
    expect(backend.data['t.sync']).toBe('off');
    expect(onChange).toHaveBeenLastCalledWith('sync', 'off');
  });

  it('can be changed from code, e.g. a keyboard shortcut', () => {
    const backend = memoryBackend();
    const { settings } = setup(backend);
    settings.set('layout', 'editor');
    expect(panel.querySelector('[value=editor]').checked).toBe(true);
    expect(backend.data['t.layout']).toBe('editor');
  });

  it('opens from the button and closes on Escape', () => {
    setup(memoryBackend());
    button.click();
    expect(panel.hidden).toBe(false);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(panel.hidden).toBe(true);
  });
});
