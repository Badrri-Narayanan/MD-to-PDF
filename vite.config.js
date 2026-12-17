import { defineConfig } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';

// `vite build` makes the code-split site for GitHub Pages: heavy libraries (PDF export,
// diagrams, math) load the first time they are needed.
// `vite build --mode single` inlines everything into one index.html that opens from disk.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'single' ? [viteSingleFile()] : [],
  resolve: {
    alias: {
      // The ONNX runtime files for audio export, served from this site instead of a CDN. The
      // package's exports map doesn't list them, so they are reached by path.
      '@transformers-dist': fileURLToPath(new URL('./node_modules/@huggingface/transformers/dist', import.meta.url)),
    },
  },
  worker: { format: 'es' },
  build: {
    outDir: mode === 'single' ? 'dist-single' : 'dist',
    chunkSizeWarningLimit: 4096,
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.js'],
  },
}));
