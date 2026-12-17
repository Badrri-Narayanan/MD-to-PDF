import { splitSentences } from './sentences.js';

export const PAUSE_BETWEEN_BLOCKS_MS = 250;
export const PAUSE_AFTER_HEADING_MS = 600;
const WORDS_PER_MINUTE = 160;
export const BYTES_PER_SECOND = 24000 * 2; // 24 kHz, 16-bit mono

/**
 * What to synthesize for an audio file: the document's speakable blocks (the same ones read
 * aloud) split into sentence-sized pieces, with a pause after each block, longer after headings.
 *
 * @param {{ el: Element, text: string }[]} blocks from collectBlocks
 * @returns {{ text: string, pauseMs: number }[]}
 */
export function planAudio(blocks, { lang = 'en', maxChars = 300 } = {}) {
  const segments = [];
  for (const { el, text } of blocks) {
    const pieces = splitSentences(text, lang, maxChars);
    pieces.forEach((piece, i) => {
      const last = i === pieces.length - 1;
      const pause = !last ? 0 : /^H[1-6]$/.test(el.tagName) ? PAUSE_AFTER_HEADING_MS : PAUSE_BETWEEN_BLOCKS_MS;
      segments.push({ text: piece.text, pauseMs: pause });
    });
  }
  return segments;
}

/** Rough length of the audio in seconds, and the WAV file's size in bytes. */
export function estimateAudio(segments, speed = 1) {
  const words = segments.reduce((n, s) => n + (s.text.match(/\S+/g)?.length ?? 0), 0);
  const pauses = segments.reduce((n, s) => n + s.pauseMs, 0) / 1000;
  const seconds = (words / WORDS_PER_MINUTE) * 60 / speed + pauses;
  return { seconds, bytes: Math.round(seconds * BYTES_PER_SECOND) };
}

/** Joins synthesized pieces into one track, with the planned silence after each. */
export function joinAudio(pieces, sampleRate) {
  const total = pieces.reduce((n, p) => n + p.samples.length + Math.round((p.pauseMs / 1000) * sampleRate), 0);
  const out = new Float32Array(total);
  let offset = 0;
  for (const { samples, pauseMs } of pieces) {
    out.set(samples, offset);
    offset += samples.length + Math.round((pauseMs / 1000) * sampleRate);
  }
  return out;
}

/** "3 min 20 s", "45 s" */
export function formatDuration(seconds) {
  const s = Math.max(1, Math.round(seconds));
  const m = Math.floor(s / 60);
  return m ? `${m} min${s % 60 ? ` ${s % 60} s` : ''}` : `${s} s`;
}
