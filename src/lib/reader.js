/**
 * Reads blocks of text aloud through the Web Speech API, one sentence-sized chunk at a time.
 *
 * Speaking block by block (rather than one huge utterance) lets the UI highlight the
 * current block; splitting blocks into chunks avoids browsers cutting off long utterances.
 * `onWord` reports the word being spoken as a character range in the block's text, where
 * the voice reports word boundaries. Every playFrom/stop starts a new session so callbacks
 * from cancelled utterances are ignored.
 */
export function createReader({
  synth,
  Utterance,
  getBlocks,
  getOptions = () => ({}),
  onHighlight = () => {},
  onChange = () => {},
  onFinish = () => {},
  onWord = () => {},
  // Splits a block's text into chunks [{ text, start }]; one chunk per block by default
  split = text => [{ text, start: 0 }],
  // Chrome drops an utterance queued in the same tick as cancel()
  schedule = fn => setTimeout(fn, 60),
}) {
  let state = 'idle'; // idle | playing | paused
  let blocks = [];
  let index = 0;
  let session = 0;
  let ranged = false; // reading a slice (one section) rather than the whole document
  let chunks = [];
  let chunk = 0;
  let startOffset = 0; // character in the first block to start from
  const finishListeners = [onFinish];
  const finish = () => finishListeners.forEach(fn => fn());

  const snapshot = () => ({ state, index, total: blocks.length });

  function setState(next) {
    state = next;
    onChange(snapshot());
  }

  function speakCurrent(token) {
    if (token !== session) return;
    if (index >= blocks.length) {
      stop();
      finish();
      return;
    }
    const { el, text } = blocks[index];
    if (chunk === 0) {
      onHighlight(el);
      const from = startOffset;
      startOffset = 0;
      chunks = split(text.slice(from)).map(c => ({ ...c, start: c.start + from }));
      if (!chunks.length) {
        index++;
        speakCurrent(token);
        return;
      }
    }
    const piece = chunks[chunk];
    const utterance = new Utterance(piece.text);
    const { voice, rate } = getOptions();
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    }
    if (rate) utterance.rate = rate;

    const advance = () => {
      if (token !== session) return;
      chunk++;
      if (chunk >= chunks.length) {
        chunk = 0;
        index++;
      }
      speakCurrent(token);
    };
    utterance.onend = advance;
    utterance.onerror = e => {
      if (e.error !== 'interrupted' && e.error !== 'canceled') advance();
    };
    utterance.onboundary = e => {
      if (token !== session || (e.name && e.name !== 'word')) return;
      onWord({ el, index: piece.start + e.charIndex, length: e.charLength || 0, text });
    };
    synth.speak(utterance);
    onChange(snapshot());
  }

  /** Starts speaking `blocks` at position `start`, cancelling whatever was playing. */
  function speakFrom(start, { charOffset = 0, fromChunk = 0 } = {}) {
    const token = ++session;
    synth.cancel();
    index = Math.min(Math.max(start, 0), blocks.length - 1);
    chunk = 0;
    startOffset = charOffset;
    if (fromChunk) startOffset = chunks[fromChunk]?.start ?? 0;
    setState('playing');
    schedule(() => speakCurrent(token));
  }

  /**
   * Starts reading at the given block, up to (not including) block `end` when given,
   * e.g. to read a single section; `charOffset` starts part-way into the first block.
   * Returns false when there is nothing to read.
   */
  function playFrom(start, end, { charOffset = 0 } = {}) {
    const all = getBlocks();
    if (!all.length) return false;
    const first = Math.min(Math.max(start, 0), all.length - 1);
    ranged = end !== undefined;
    blocks = ranged ? all.slice(first, Math.max(end, first + 1)) : all;
    speakFrom(ranged ? 0 : first, { charOffset });
    return true;
  }

  function toggle() {
    if (state === 'playing') {
      synth.pause();
      setState('paused');
      return true;
    }
    if (state === 'paused') {
      synth.resume();
      setState('playing');
      return true;
    }
    return playFrom(0);
  }

  function stop() {
    session++;
    synth.cancel();
    index = 0;
    chunk = 0;
    startOffset = 0;
    onHighlight(null);
    setState('idle');
  }

  /**
   * Call after the document re-rendered. Keeps reading if the block being spoken is still
   * on the page (edits elsewhere only shift positions); stops if it was edited or removed.
   */
  function resync() {
    if (state === 'idle') return;
    const current = blocks[index]?.el;
    const all = getBlocks();
    const at = all.findIndex(b => b.el === current);
    if (at < 0) {
      stop();
      return;
    }
    if (!ranged) {
      blocks = all;
      index = at;
    } else {
      // Reading one section: keep its first and last block where they still exist
      const first = all.findIndex(b => b.el === blocks[0].el);
      const last = all.findIndex(b => b.el === blocks.at(-1).el);
      const start = first >= 0 && first <= at ? first : at;
      const end = last >= at ? last + 1 : at + (blocks.length - index);
      blocks = all.slice(start, end);
      index = at - start;
    }
    onChange(snapshot());
  }

  /** Re-speaks the current sentence, e.g. after the voice or speed changed. */
  function restart() {
    if (state !== 'idle') speakFrom(index, { fromChunk: chunk });
  }

  /** Jumps by `offset` blocks and keeps reading, even if paused. Returns false when idle. */
  function skip(offset) {
    if (state === 'idle') return false;
    const target = index + offset;
    if (target >= blocks.length) {
      stop();
      finish();
      return true;
    }
    speakFrom(target);
    return true;
  }

  return {
    playFrom,
    toggle,
    stop,
    restart,
    resync,
    skip,
    /** Also calls `fn` whenever reading reaches the end. */
    addFinishListener: fn => finishListeners.push(fn),
    get state() { return state; },
    get index() { return index; },
    get total() { return blocks.length; },
  };
}
