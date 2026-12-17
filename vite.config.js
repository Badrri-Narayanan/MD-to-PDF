import { defineConfig } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `vite build` makes the code-split site for GitHub Pages: heavy libraries (PDF export,
// diagrams, math) load the first time they are needed.
// `vite build --mode single` inlines everything into one index.html that opens from disk.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'single' ? [viteSingleFile()] : [],
  build: {
    outDir: mode === 'single' ? 'dist-single' : 'dist',
    chunkSizeWarningLimit: 4096,
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.js'],
  },
}));
