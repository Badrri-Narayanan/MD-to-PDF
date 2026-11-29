import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initStartHere } from '../src/ui/start-here.js';

describe('initStartHere', () => {
  let container;
  let preview;
  let button;
  let onStart;

  const hover = el => el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));

  beforeEach(() => {
    document.body.innerHTML = `
      <div id="scroll">
        <article id="preview"><p id="first">First paragraph</p><p id="second">Second</p></article>
        <button id="start" hidden></button>
      </div>`;
    container = document.getElementById('scroll');
    preview = document.getElementById('preview');
    button = document.getElementById('start');
    onStart = vi.fn();
    initStartHere({ button, container, preview, onStart });
  });

  it('shows the button for the hovered block', () => {
    hover(document.getElementById('second'));
    expect(button.hidden).toBe(false);
    button.click();
    expect(onStart).toHaveBeenCalledWith(1);
  });

  it('stays visible while the pointer crosses the margin towards it', () => {
    hover(document.getElementById('first'));
    hover(preview); // the page margin between the text and the button
    expect(button.hidden).toBe(false);
    button.click();
    expect(onStart).toHaveBeenCalledWith(0);
  });

  it('hides when the pointer leaves the preview', () => {
    hover(document.getElementById('first'));
    container.dispatchEvent(new MouseEvent('mouseleave'));
    expect(button.hidden).toBe(true);
  });
});
