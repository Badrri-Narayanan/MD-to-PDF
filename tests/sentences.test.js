import { describe, expect, it, vi } from 'vitest';
import { splitSentences, wordLength, wordStart } from '../src/lib/sentences.js';
import { createReader } from '../src/lib/reader.js';
import { speechText } from '../src/lib/speech-blocks.js';

describe('splitSentences', () => {
  it('groups whole sentences into chunks under the limit, keeping offsets', () => {
    const text = 'One. Two two. Three three three.';
    const chunks = splitSentences(text, 'en', 20);
    expect(chunks.map(c => c.text)).toEqual(['One. Two two.', 'Three three three.']);
    for (const c of chunks) expect(text.slice(c.start, c.start + c.text.length)).toBe(c.text);
  });

  it('breaks an over-long sentence at a comma or space', () => {
    const text = `${'word '.repeat(30)}, and ${'more '.repeat(30)}end.`;
    const chunks = splitSentences(text, 'en', 100);
    expect(chunks.every(c => c.text.length <= 100)).toBe(true);
    expect(chunks.map(c => c.text).join(' ').replace(/\s+/g, ' ')).toBe(text.replace(/\s+/g, ' ').trim());
  });

  it('finds word starts and lengths', () => {
    expect(wordStart('hello brave world', 8)).toBe(6);
    expect(wordLength('hello brave world', 6)).toBe(5);
  });
});

describe('speechText', () => {
  it('maps spoken characters back to text nodes', () => {
    const p = document.createElement('p');
    p.innerHTML = 'Hello <em>brave</em>\n  world<sup class="fn-ref"><a>1</a></sup> and <span class="math">x</span>.';
    const st = speechText(p);
    expect(st.text).toBe('Hello brave world and formula .');
    const at = st.locate(st.text.indexOf('brave'));
    expect(at.node.data).toBe('brave');
    expect(at.offset).toBe(0);
    const em = p.querySelector('em').firstChild;
    expect(st.offsetOf(em, 2)).toBe(st.text.indexOf('brave') + 2);
  });
});

describe('reader with chunks', () => {
  class U { constructor(text) { this.text = text; } }
  const synth = () => ({ spoken: [], speak(u) { this.spoken.push(u); }, cancel: vi.fn(), pause() {}, resume() {} });
  const blocks = [{ el: 'a', text: 'First one. Second one.' }, { el: 'b', text: 'Next block.' }];

  it('speaks each chunk in turn and reports word positions in the block', () => {
    const s = synth();
    const words = [];
    const reader = createReader({
      synth: s, Utterance: U, getBlocks: () => blocks, schedule: fn => fn(),
      split: text => splitSentences(text, 'en', 12),
      onWord: w => words.push(w),
    });
    reader.toggle();
    expect(s.spoken.at(-1).text).toBe('First one.');
    s.spoken.at(-1).onend();
    expect(s.spoken.at(-1).text).toBe('Second one.');
    s.spoken.at(-1).onboundary({ name: 'word', charIndex: 7, charLength: 3 });
    expect(words[0]).toMatchObject({ el: 'a', index: 18, length: 3 });
    s.spoken.at(-1).onend();
    expect(s.spoken.at(-1).text).toBe('Next block.');
    expect(reader.index).toBe(1);
  });

  it('starts part-way into a block', () => {
    const s = synth();
    const reader = createReader({ synth: s, Utterance: U, getBlocks: () => blocks, schedule: fn => fn() });
    reader.playFrom(0, undefined, { charOffset: 11 });
    expect(s.spoken.at(-1).text).toBe('Second one.');
  });

  it('tells every finish listener when reading ends', () => {
    const s = synth();
    const extra = vi.fn();
    const reader = createReader({ synth: s, Utterance: U, getBlocks: () => blocks.slice(1), schedule: fn => fn() });
    reader.addFinishListener(extra);
    reader.toggle();
    s.spoken.at(-1).onend();
    expect(extra).toHaveBeenCalled();
  });
});
