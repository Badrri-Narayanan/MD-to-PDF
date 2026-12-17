import { describe, expect, it } from 'vitest';
import { estimateAudio, formatDuration, joinAudio, planAudio } from '../src/lib/audio-plan.js';

const block = (tag, text) => ({ el: { tagName: tag }, text });

describe('planAudio', () => {
  it('splits blocks into sentences, pausing after each block and longer after headings', () => {
    const plan = planAudio([block('H1', 'Title'), block('P', 'One. Two.')], { maxChars: 5 });
    expect(plan).toEqual([
      { text: 'Title', pauseMs: 600 },
      { text: 'One.', pauseMs: 0 },
      { text: 'Two.', pauseMs: 250 },
    ]);
  });

  it('estimates duration and file size', () => {
    const plan = [{ text: Array(160).fill('word').join(' '), pauseMs: 1000 }];
    const { seconds, bytes } = estimateAudio(plan);
    expect(seconds).toBe(61);
    expect(bytes).toBe(61 * 48000);
    expect(estimateAudio(plan, 2).seconds).toBe(31);
    expect(formatDuration(200)).toBe('3 min 20 s');
    expect(formatDuration(45)).toBe('45 s');
  });

  it('joins pieces with silence between them', () => {
    const out = joinAudio([{ samples: new Float32Array([1, 1]), pauseMs: 1000 }, { samples: new Float32Array([0.5]), pauseMs: 0 }], 2);
    expect([...out]).toEqual([1, 1, 0, 0, 0.5]);
  });
});
