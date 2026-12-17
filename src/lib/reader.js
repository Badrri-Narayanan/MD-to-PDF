/**
 * Reads blocks of text aloud one at a time through the Web Speech API.
 *
 * Speaking block by block (rather than one huge utterance) lets the UI highlight
 * the current block, and avoids Chrome cutting off long utterances.
 * Every playFrom/stop starts a new session so callbacks from cancelled
 * utterances are ignored.
 */
export function createReader({
  synth,
  Utterance,
  getBlocks,
  getOptions = () => ({}),
  onHighlight = () => {},
  onChange = () => {},
  onFinish = () => {},
  // Chrome drops an utterance queued in the same tick as cancel()
  schedule = fn => setTimeout(fn, 60),
}) {
  let state = 'idle'; // idle | playing | paused
  let blocks = [];
  let index = 0;
  let session = 0;
  let ranged = false; // reading a slice (one section) rather than the whole document

  const snapshot = () => ({ state, index, total: blocks.length });

  function setState(next) {
    state = next;
    onChange(snapshot());
  }

  function speakCurrent(token) {
    if (token !== session) return;
    if (index >= blocks.length) {
      stop();
      onFinish();
      return;
    }
    const { el, text } = blocks[index];
    onHighlight(el);

    const utterance = new Utterance(text);
    const { voice, rate } = getOptions();
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    }
    if (rate) utterance.rate = rate;

    const advance = () => {
      if (token !== session) return;
      index++;
      speakCurrent(token);
    };
    utterance.onend = advance;
    utterance.onerror = e => {
      if (e.error !== 'interrupted' && e.error !== 'canceled') advance();
    };
    synth.speak(utterance);
    onChange(snapshot());
  }

  /** Starts speaking `blocks` at position `start`, cancelling whatever was playing. */
  function speakFrom(start) {
    const token = ++session;
    synth.cancel();
    index = Math.min(Math.max(start, 0), blocks.length - 1);
    setState('playing');
    schedule(() => speakCurrent(token));
  }

  /**
   * Starts reading at the given block, up to (not including) block `end` when given,
   * e.g. to read a single section. Returns false when there is nothing to read.
   */
  function playFrom(start, end) {
    const all = getBlocks();
    if (!all.length) return false;
    const first = Math.min(Math.max(start, 0), all.length - 1);
    ranged = end !== undefined;
    blocks = ranged ? all.slice(first, Math.max(end, first + 1)) : all;
    speakFrom(end === undefined ? first : 0);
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

  /** Re-speaks the current block, e.g. after the voice or speed changed. */
  function restart() {
    if (state !== 'idle') speakFrom(index);
  }

  /** Jumps by `offset` blocks and keeps reading, even if paused. Returns false when idle. */
  function skip(offset) {
    if (state === 'idle') return false;
    const target = index + offset;
    if (target >= blocks.length) {
      stop();
      onFinish();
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
    get state() { return state; },
    get index() { return index; },
    get total() { return blocks.length; },
  };
}
