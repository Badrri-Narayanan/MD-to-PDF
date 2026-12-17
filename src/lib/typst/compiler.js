import { FONT_FILES } from './template.js';

let typstPromise = null;

/**
 * The Typst compiler (WebAssembly, ~11 MB compressed) with the app's own fonts, loaded the
 * first time a text PDF is exported. Typst's default fonts would come from a CDN, so they
 * are turned off: nothing is fetched from another site.
 */
export function loadTypst(onProgress = () => {}) {
  typstPromise ??= (async () => {
    onProgress('Loading the typesetter…');
    const [{ $typst }, { loadFonts }, { default: wasmUrl }] = await Promise.all([
      import('@myriaddreamin/typst.ts/contrib/snippet'),
      import('@myriaddreamin/typst.ts'),
      import('@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm?url'),
    ]);
    const base = new URL('fonts/typst/', document.baseURI).href;
    const fonts = Object.values(FONT_FILES).flat().map(name => `${base}${name}.ttf`);
    $typst.setCompilerInitOptions({ getModule: () => wasmUrl, beforeBuild: [loadFonts(fonts, { assets: false })] });
    await $typst.getCompiler();
    return $typst;
  })().catch(err => {
    typstPromise = null;
    throw err;
  });
  return typstPromise;
}
