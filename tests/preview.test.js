import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderBlocks } from '../src/lib/markdown.js';
import { createPreview } from '../src/ui/preview.js';

describe('createPreview', () => {
  let el;
  let preview;
  let hydrate;

  beforeEach(() => {
    el = document.createElement('article');
    hydrate = vi.fn();
    preview = createPreview({ el, hydrators: [{ selector: 'pre', hydrate }] });
  });

  it('renders blocks with their source lines', () => {
    preview.update(renderBlocks('# A\n\nPara\nmore\n'));
    expect([...el.children].map(c => [c.tagName, c.dataset.line, c.dataset.lineEnd])).toEqual([
      ['H1', '0', '0'], ['P', '2', '3'],
    ]);
  });

  it('keeps the DOM of unchanged blocks and replaces only the edited one', () => {
    preview.update(renderBlocks('# A\n\nOne\n\nTwo\n'));
    const [h1, one, two] = el.children;
    preview.update(renderBlocks('# A\n\nOne edited\n\nTwo\n'));
    expect(el.children[0]).toBe(h1);
    expect(el.children[1]).not.toBe(one);
    expect(el.children[1].textContent).toBe('One edited');
    expect(el.children[2]).toBe(two);
  });

  it('restamps lines when a block moves down', () => {
    preview.update(renderBlocks('One\n\nTwo\n'));
    const two = el.children[1];
    preview.update(renderBlocks('Zero\n\nOne\n\nTwo\n'));
    expect(el.children[2]).toBe(two);
    expect(two.dataset.line).toBe('4');
  });

  it('hydrates only newly inserted blocks', () => {
    preview.update(renderBlocks('```\na\n```\n\ntext\n'));
    expect(hydrate).toHaveBeenCalledTimes(1);
    preview.update(renderBlocks('```\na\n```\n\ntext changed\n'));
    expect(hydrate).toHaveBeenCalledTimes(1);
    preview.update(renderBlocks('```\nb\n```\n\ntext changed\n'));
    expect(hydrate).toHaveBeenCalledTimes(2);
  });

  it('handles removing everything and blocks that render to nothing', () => {
    preview.update(renderBlocks('[x]: https://example.com\n\nA\n'));
    expect(el.children).toHaveLength(1);
    preview.update(renderBlocks(''));
    expect(el.childNodes).toHaveLength(0);
  });

  it('runs afterUpdate callbacks after every update', () => {
    const after = vi.fn();
    preview.addAfterUpdate(after);
    preview.update(renderBlocks('A'));
    expect(after).toHaveBeenCalledTimes(2);
  });
});

describe('renderBlocks cache', () => {
  it('reuses the HTML of an unchanged block', () => {
    const [a] = renderBlocks('Same paragraph');
    const [b] = renderBlocks('Same paragraph');
    expect(b.key).toBe(a.key);
    expect(b.html).toBe(a.html);
  });

  it('re-renders a block when a reference link it uses changes', () => {
    const [a] = renderBlocks('See [docs][d].\n\n[d]: https://one.example\n');
    const [b] = renderBlocks('See [docs][d].\n\n[d]: https://two.example\n');
    expect(b.key).not.toBe(a.key);
    expect(b.html).toContain('two.example');
  });
});
