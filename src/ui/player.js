import { createReader } from '../lib/reader.js';
import { collectBlocks, indexOfBlock, speechText } from '../lib/speech-blocks.js';
import { splitSentences, wordLength, wordStart } from '../lib/sentences.js';
import { initMediaSession } from './media-session.js';
import { pickVoice, sortVoices } from '../lib/voices.js';
import { initStartHere } from './start-here.js';

/** Read-aloud player. Returns the reader, or null when the browser has no speech synthesis. */
export function initPlayer({ elements, preview, previewScroll, store, toast, getZoom, getTitle = () => document.title }) {
  const { player, playBtn, prevBtn, nextBtn, stopBtn, startHereBtn, label, progressBar, voiceSel, rateSel } = elements;
  const synth = window.speechSynthesis;

  if (!synth || !window.SpeechSynthesisUtterance) {
    player.classList.add('unsupported');
    label.textContent = 'Read aloud is not supported in this browser';
    return null;
  }

  let voices = [];
  function loadVoices() {
    const language = navigator.language || 'en';
    voices = sortVoices(synth.getVoices(), language);
    if (!voices.length) return;
    voiceSel.replaceChildren(...voices.map(v => new Option(`${v.name} (${v.lang})`, v.voiceURI)));
    voiceSel.value = pickVoice(voices, { savedURI: store.get('voice'), language }).voiceURI;
  }

  // The word being spoken, highlighted with the CSS Custom Highlight API so the document's
  // DOM is never touched. Voices that report no word boundaries just keep the block highlight.
  const canHighlightWords = typeof Highlight === 'function' && CSS.highlights;
  const textMaps = new WeakMap();
  const textMap = el => {
    if (!textMaps.has(el)) textMaps.set(el, speechText(el));
    return textMaps.get(el);
  };

  function highlightWord({ el, index, length }) {
    if (!canHighlightWords || !el.isConnected) return;
    const map = textMap(el);
    const len = length || wordLength(map.text, index);
    const start = map.locate(index);
    const end = map.locate(index + Math.max(len, 1) - 1);
    if (!start || !end || start.node.nodeType !== Node.TEXT_NODE || end.node.nodeType !== Node.TEXT_NODE) return;
    const range = document.createRange();
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset + 1);
    CSS.highlights.set('spoken-word', new Highlight(range));
  }

  function clearWord() {
    if (canHighlightWords) CSS.highlights.delete('spoken-word');
  }

  let section = '';
  function highlight(el) {
    preview.querySelectorAll('.speaking').forEach(n => n.classList.remove('speaking'));
    clearWord();
    if (!el) return;
    section = [...preview.querySelectorAll('h1, h2, h3')].filter(h => h.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).at(-1)?.textContent ?? '';
    el.classList.add('speaking');
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function showState({ state, index, total }) {
    const playing = state === 'playing';
    player.classList.toggle('playing', playing);
    playBtn.querySelector('use').setAttribute('href', playing ? '#i-pause' : '#i-play');
    playBtn.setAttribute('aria-label', playing ? 'Pause' : 'Read aloud');
    [prevBtn, nextBtn, stopBtn].forEach(btn => { btn.disabled = state === 'idle'; });

    if (state === 'idle' || !total) {
      label.textContent = 'Listen to this document';
      progressBar.style.width = '0';
      return;
    }
    const verb = state === 'paused' ? 'Paused' : 'Reading';
    label.innerHTML = `${verb}<span class="eq"><i></i><i></i><i></i></span> <span>· block ${index + 1} of ${total}</span>`;
    progressBar.style.width = `${((index + 1) / total) * 100}%`;
  }

  const reader = createReader({
    synth,
    Utterance: window.SpeechSynthesisUtterance,
    getBlocks: () => collectBlocks(preview),
    getOptions: () => ({
      voice: voices.find(v => v.voiceURI === voiceSel.value),
      rate: parseFloat(rateSel.value),
    }),
    onHighlight: highlight,
    onWord: highlightWord,
    split: text => splitSentences(text, document.documentElement.lang || navigator.language || 'en'),
    onChange: state => {
      showState(state);
      media?.update(state);
    },
    onFinish: () => toast('Finished reading'),
  });

  const media = initMediaSession({ reader, getTitle, getSection: () => section });

  loadVoices();
  synth.addEventListener?.('voiceschanged', loadVoices);
  rateSel.value = store.get('rate') || '1';

  playBtn.addEventListener('click', () => {
    if (!reader.toggle()) toast('Nothing to read yet');
  });
  prevBtn.addEventListener('click', () => reader.skip(-1));
  nextBtn.addEventListener('click', () => reader.skip(1));
  stopBtn.addEventListener('click', () => reader.stop());
  voiceSel.addEventListener('change', () => {
    store.set('voice', voiceSel.value);
    reader.restart();
  });
  rateSel.addEventListener('change', () => {
    store.set('rate', rateSel.value);
    reader.restart();
  });
  // Double-click a word to start reading from it
  preview.addEventListener('dblclick', e => {
    const blocks = collectBlocks(preview);
    const index = indexOfBlock(blocks, e.target);
    if (index < 0) return;
    let charOffset = 0;
    const caret = document.caretPositionFromPoint?.(e.clientX, e.clientY)
      ?? (r => r && { offsetNode: r.startContainer, offset: r.startOffset })(document.caretRangeFromPoint?.(e.clientX, e.clientY));
    if (caret && blocks[index].el.contains(caret.offsetNode)) {
      const map = textMap(blocks[index].el);
      charOffset = wordStart(map.text, map.offsetOf(caret.offsetNode, caret.offset));
    }
    window.getSelection()?.removeAllRanges();
    reader.playFrom(index, undefined, { charOffset });
  });
  initStartHere({
    button: startHereBtn,
    container: previewScroll,
    preview,
    onStart: index => reader.playFrom(index),
    getZoom,
  });
  addEventListener('beforeunload', () => synth.cancel());

  return reader;
}
