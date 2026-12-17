export const MAX_CHUNK_CHARS = 220;

function sentencesOf(text, lang) {
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    return [...new Intl.Segmenter(lang, { granularity: 'sentence' }).segment(text)].map(s => ({ text: s.segment, start: s.index }));
  }
  const out = [];
  const re = /[^.!?]+(?:[.!?]+["')\]]*\s*|$)/g;
  let match;
  while ((match = re.exec(text)) && match[0]) out.push({ text: match[0], start: match.index });
  return out;
}

/** Splits an over-long sentence at spaces, preferring a break after punctuation. */
function splitLong({ text, start }, max) {
  const out = [];
  let from = 0;
  while (text.length - from > max) {
    const window = text.slice(from, from + max);
    let cut = Math.max(window.lastIndexOf(', '), window.lastIndexOf('; '), window.lastIndexOf(': '));
    cut = cut > max / 3 ? cut + 2 : window.lastIndexOf(' ') + 1;
    if (cut <= 0) cut = max;
    out.push({ text: text.slice(from, from + cut), start: start + from });
    from += cut;
  }
  out.push({ text: text.slice(from), start: start + from });
  return out;
}

/**
 * Splits a block's text into chunks of whole sentences, each at most `max` characters, for
 * speaking one at a time (long utterances get cut off in some browsers). Each chunk keeps
 * its offset in the block's text so word positions can be mapped back.
 */
export function splitSentences(text, lang = 'en', max = MAX_CHUNK_CHARS) {
  const pieces = sentencesOf(text, lang).flatMap(s => (s.text.length > max ? splitLong(s, max) : [s]));
  const chunks = [];
  for (const piece of pieces) {
    const last = chunks.at(-1);
    if (last && last.text.length + piece.text.length <= max) last.text += piece.text;
    else chunks.push({ ...piece });
  }
  return chunks.map(c => {
    const lead = c.text.length - c.text.trimStart().length;
    return { text: c.text.trim(), start: c.start + lead };
  }).filter(c => c.text);
}

/** Offset of the start of the word containing `offset`. */
export function wordStart(text, offset) {
  let i = Math.min(Math.max(offset, 0), text.length);
  while (i > 0 && /\S/.test(text[i - 1])) i--;
  return i;
}

/** Length of the word starting at `offset`. */
export const wordLength = (text, offset) => /^\S*/.exec(text.slice(offset))[0].length;
