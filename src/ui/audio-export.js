import { collectBlocks } from '../lib/speech-blocks.js';
import { encodeWav } from '../lib/wav.js';
import { estimateAudio, formatDuration, joinAudio, planAudio } from '../lib/audio-plan.js';
import { downloadBlob } from './file-access.js';

const MODEL_MB = 163;
export const VOICES = [
  { id: 'af_heart', label: 'Heart · US English, female' },
  { id: 'af_bella', label: 'Bella · US English, female' },
  { id: 'am_michael', label: 'Michael · US English, male' },
  { id: 'am_fenrir', label: 'Fenrir · US English, male' },
  { id: 'bf_emma', label: 'Emma · British English, female' },
  { id: 'bm_george', label: 'George · British English, male' },
];

/** Whether this browser can make audio files: needs WebGPU and enough memory. */
export async function canExportAudio() {
  if (!navigator.gpu || (navigator.deviceMemory ?? 8) < 4) return false;
  try {
    return Boolean(await navigator.gpu.requestAdapter());
  } catch {
    return false;
  }
}

/**
 * Export audio: reads the document with a neural voice running in the browser and saves a
 * WAV file. The voice model is downloaded once, after the user agrees; the text never leaves
 * the browser.
 */
const createTtsWorker = () => new Worker(new URL('../workers/tts.worker.js', import.meta.url), { type: 'module' });

export function openAudioExport({ dialog, preview, store, getFileName, getLang, toast, createWorker = createTtsWorker }) {
  const $ = sel => dialog.querySelector(sel);
  const voiceSel = $('.audio-voice');
  const speedSel = $('.audio-speed');
  const estimate = $('.audio-estimate');
  const note = $('.audio-lang-note');
  const progress = $('.audio-progress');
  const bar = $('.audio-progress .progress-bar');
  const status = $('.audio-status');
  const startBtn = $('[data-action="start"]');
  const cancelBtn = $('[data-action="cancel"]');

  if (!voiceSel.options.length) voiceSel.append(...VOICES.map(v => new Option(v.label, v.id)));
  voiceSel.value = store.get('audioVoice') || VOICES[0].id;
  speedSel.value = store.get('audioSpeed') || '1';

  const segments = planAudio(collectBlocks(preview), { lang: getLang() });
  const describe = () => {
    const { seconds, bytes } = estimateAudio(segments, Number(speedSel.value));
    estimate.textContent = `About ${formatDuration(seconds)} of audio, a ${Math.max(1, Math.round(bytes / 1e6))} MB WAV file.`;
  };
  describe();
  note.hidden = /^en\b/i.test(getLang());

  let worker = null;
  let running = false;
  let abort = null; // rejects the request in flight

  function reset() {
    running = false;
    abort?.(new Error('Cancelled'));
    abort = null;
    worker?.terminate();
    worker = null;
    progress.hidden = true;
    status.textContent = '';
    startBtn.disabled = false;
    voiceSel.disabled = speedSel.disabled = false;
    cancelBtn.textContent = 'Close';
  }

  function request(message) {
    return new Promise((resolve, reject) => {
      abort = reject;
      const onMessage = ({ data }) => {
        if (data.type === 'progress') {
          const pct = data.total ? Math.round((data.loaded / data.total) * 100) : 0;
          bar.style.width = `${pct}%`;
          status.textContent = `Downloading the voice (${pct}% of about ${MODEL_MB} MB, only the first time)…`;
          return;
        }
        if (message.id !== undefined && data.id !== message.id) return;
        worker.removeEventListener('message', onMessage);
        if (data.type === 'error') reject(new Error(data.message));
        else resolve(data);
      };
      worker.addEventListener('message', onMessage);
      worker.postMessage(message);
    });
  }

  async function run() {
    if (!segments.length) {
      toast('Nothing to read yet');
      return;
    }
    running = true;
    startBtn.disabled = true;
    voiceSel.disabled = speedSel.disabled = true;
    cancelBtn.textContent = 'Cancel';
    progress.hidden = false;
    bar.style.width = '0';
    store.set('audioVoice', voiceSel.value);
    store.set('audioSpeed', speedSel.value);
    status.textContent = 'Starting the voice…';
    try {
      worker = createWorker();
      await request({ type: 'load' });
      const pieces = [];
      let rate = 24000;
      const started = performance.now();
      for (const [i, segment] of segments.entries()) {
        if (!running) return;
        const result = await request({ type: 'speak', id: i, text: segment.text, voice: voiceSel.value, speed: Number(speedSel.value) });
        rate = result.rate;
        pieces.push({ samples: result.samples, pauseMs: segment.pauseMs });
        bar.style.width = `${Math.round(((i + 1) / segments.length) * 100)}%`;
        const perSegment = (performance.now() - started) / (i + 1);
        const left = Math.round((perSegment * (segments.length - i - 1)) / 1000);
        status.textContent = `Reading… ${i + 1} of ${segments.length}${left > 2 ? `, about ${formatDuration(left)} left` : ''}`;
      }
      if (!running) return;
      const wav = encodeWav(joinAudio(pieces, rate), rate);
      downloadBlob(new Blob([wav], { type: 'audio/wav' }), `${getFileName()}.wav`);
      toast(`Saved ${getFileName()}.wav`);
      dialog.close();
    } catch (err) {
      if (!running) return;
      console.error(err);
      toast(`Could not make the audio: ${err.message}`);
    } finally {
      reset();
    }
  }

  speedSel.onchange = describe;
  startBtn.onclick = run;
  cancelBtn.onclick = () => {
    if (running) reset();
    else dialog.close();
  };
  dialog.onclose = reset;
  reset();
  dialog.showModal();
}
