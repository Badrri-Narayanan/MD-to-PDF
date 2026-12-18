// Text to speech for audio export, off the main thread. Runs the Kokoro voice model with
// WebGPU. The ONNX runtime files are served from this site; only the model and voices come
// from Hugging Face, after the user agreed to download them.
import { env } from '@huggingface/transformers';
import { KokoroTTS } from 'kokoro-js';
import ortMjs from '@transformers-dist/ort-wasm-simd-threaded.jsep.mjs?url';
import ortWasm from '@transformers-dist/ort-wasm-simd-threaded.jsep.wasm?url';

const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';

env.allowLocalModels = false;
env.backends.onnx.wasm.wasmPaths = { mjs: ortMjs, wasm: ortWasm };

let tts = null;

self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'load') {
      const files = new Map();
      tts = await KokoroTTS.from_pretrained(MODEL, {
        // fp32: half precision on WebGPU makes the voice sound muffled and robotic
        dtype: 'fp32',
        device: 'webgpu',
        progress_callback: p => {
          if (p.status !== 'progress' || !p.total) return;
          files.set(p.file, { loaded: p.loaded, total: p.total });
          const loaded = [...files.values()].reduce((n, f) => n + f.loaded, 0);
          const total = [...files.values()].reduce((n, f) => n + f.total, 0);
          self.postMessage({ type: 'progress', loaded, total });
        },
      });
      self.postMessage({ type: 'ready' });
    } else if (data.type === 'speak') {
      const audio = await tts.generate(data.text, { voice: data.voice, speed: data.speed });
      const samples = audio.audio;
      self.postMessage({ type: 'audio', id: data.id, samples, rate: audio.sampling_rate }, [samples.buffer]);
    }
  } catch (err) {
    self.postMessage({ type: 'error', id: data.id, message: err?.message || String(err) });
  }
};
