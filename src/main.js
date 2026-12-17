import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/source-serif-4/wght.css';
import '@fontsource-variable/source-serif-4/wght-italic.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import 'highlight.js/styles/github.css';
import './styles/app.css';
import './styles/document.css';
import './styles/slides.css';

import { formatStats } from './lib/stats.js';
import { createStore } from './lib/storage.js';
import { toPdfBaseName } from './lib/files.js';
import { exportPdf, printDocument } from './lib/pdf.js';
import { pageMetrics } from './lib/page.js';
import { PHONE_QUERY } from './lib/breakpoints.js';
import { createToast } from './ui/toast.js';
import { applyTheme } from './ui/theme.js';
import { initImport } from './ui/importer.js';
import { initPlayer } from './ui/player.js';
import { initSplitter } from './ui/splitter.js';
import { initSettings } from './ui/settings.js';
import { initZoom } from './ui/zoom.js';
import { initPageGuides } from './ui/page-guides.js';
import { initOutline } from './ui/outline.js';
import { initScrollSync } from './ui/scroll-sync.js';
import { createPreview } from './ui/preview.js';
import { initEditor, insertText } from './ui/editor.js';
import { initLibrary } from './ui/library.js';
import { createBanner } from './ui/banner.js';
import { openDb } from './lib/db.js';
import { blocksToHtml } from './lib/markdown.js';
import { parseDocument } from './lib/document.js';
import { documentOverrides } from './lib/doc-settings.js';
import { tocDepth } from './lib/toc.js';
import { pageCss, runningFromMeta } from './lib/running.js';
import { createDocLinks } from './ui/doc-links.js';
import { createDiagramHydrator } from './ui/diagrams.js';
import { createMathHydrator } from './ui/math.js';
import { diagramTheme } from './lib/diagram-theme.js';
import { rasterizeDiagrams } from './lib/svg-raster.js';
import { initDiagramEditor } from './ui/diagram-editor.js';
import { initSmartPaste } from './ui/paste.js';
import { initShare } from './ui/share.js';
import { initPopover } from './ui/popover.js';
import { downloadBlob } from './ui/file-access.js';
import { fitSlides, initPresenter } from './ui/slides.js';
import { collectBlocks } from './lib/speech-blocks.js';
import { createLocalImageHydrator } from './ui/local-images.js';
import { createChooser } from './ui/choice.js';
import { collectGarbage, embedLocalImages, getAssetBlob, referencedIds, releaseImageUrls, setAssetDb } from './lib/assets.js';
import SAMPLE from './sample.md?raw';

const RENDER_DEBOUNCE_MS = 120;
const DOC_STYLES = ['classic', 'github', 'academic', 'minimal'];
const LAYOUT_KEYS = { Digit1: 'split', Digit2: 'editor', Digit3: 'preview' };

const $ = id => document.getElementById(id);
const editor = $('editor');
const preview = $('preview');
const previewScroll = $('previewScroll');
const paperWrap = $('paperWrap');
const fileNameInput = $('fileName');
const downloadBtn = $('downloadBtn');
const phoneLayout = matchMedia(PHONE_QUERY);

const store = createStore('md2pdf.');
const diagrams = createDiagramHydrator({ getTheme: () => diagramTheme(settingsState.docStyle) });
const math = createMathHydrator();
const previewDoc = createPreview({ el: preview, hydrators: [diagrams, math, createLocalImageHydrator()] });
const choose = createChooser($('choiceDialog'));
let currentMeta = {};
let pageSize = 'A4';
let slideMode = false;
const docLinks = createDocLinks({ preview, getDepth: () => tocDepth(currentMeta) });
previewDoc.addAfterUpdate(() => docLinks.afterUpdate());
const presentBtn = $('presentBtn');
const refitSlides = () => { if (slideMode) fitSlides(preview); };
previewDoc.addAfterUpdate(refitSlides);
preview.addEventListener('diagram-rendered', refitSlides);
preview.addEventListener('math-rendered', refitSlides);
document.fonts?.ready.then(refitSlides);
const toast = createToast($('toast'));
const pageStyle = document.head.appendChild(document.createElement('style'));

const getPage = () => pageMetrics(pageSize);
let scrollSync = null; // created below; zoom reports changes from its first layout pass

const zoom = initZoom({
  wrapper: paperWrap,
  scroll: previewScroll,
  controls: {
    outBtn: $('zoomOutBtn'),
    inBtn: $('zoomInBtn'),
    levelBtn: $('zoomLevel'),
    fitWidthBtn: $('fitWidthBtn'),
    fitPageBtn: $('fitPageBtn'),
  },
  store,
  getPage,
  onZoom: () => scrollSync?.refresh(),
});

const reader = initPlayer({
  elements: {
    player: $('player'),
    playBtn: $('playBtn'),
    prevBtn: $('prevBtn'),
    nextBtn: $('nextBtn'),
    stopBtn: $('stopBtn'),
    startHereBtn: $('startHereBtn'),
    label: $('playerLabel'),
    progressBar: $('progressBar'),
    voiceSel: $('voiceSel'),
    rateSel: $('rateSel'),
  },
  preview,
  previewScroll,
  store,
  toast,
  getZoom: () => zoom.factor,
  getTitle: () => library?.current.title || fileNameInput.value,
});

const pageCount = $('pageCount');
const guides = initPageGuides({
  preview,
  overlay: $('pageGuides'),
  getPage,
  isFluid: () => phoneLayout.matches,
  onCount: count => {
    if (slideMode) {
      const n = preview.querySelectorAll(':scope > .slide').length;
      pageCount.textContent = `${n} ${n === 1 ? 'slide' : 'slides'}`;
      return;
    }
    pageCount.textContent = count ? `${count} ${count === 1 ? 'page' : 'pages'}` : '';
  },
  isSlides: () => slideMode,
  onBreaks: breaks => docLinks.setBreaks(breaks),
});

const splitter = initSplitter({
  handle: $('splitter'),
  workspace: document.querySelector('.workspace'),
  editorPane: $('editorPane'),
  previewPane: $('previewPane'),
  store,
});

const settingsState = { layout: 'split', sync: 'on' };
scrollSync = initScrollSync({
  editor,
  preview,
  scroll: previewScroll,
  isEditorVisible: () => settingsState.layout === 'split' && !phoneLayout.matches,
  isSyncOn: () => settingsState.sync === 'on',
});

initOutline({
  panel: $('outline'),
  list: $('outlineList'),
  toggle: $('outlineBtn'),
  preview,
  scroll: previewScroll,
  store,
  onReadSection: reader && ((start, end) => reader.playFrom(start, end)),
});

let library = null; // created below, once the stored documents are loaded

/** Values for header/footer templates. */
const runningVars = () => ({
  title: currentMeta.title ?? library?.current.title ?? fileNameInput.value,
  author: currentMeta.author ?? '',
  date: currentMeta.date ?? '',
});

function updatePageCss() {
  const css = pageCss(pageSize, runningFromMeta(currentMeta), runningVars());
  if (pageStyle.textContent !== css) pageStyle.textContent = css;
}

function render() {
  const doc = parseDocument(editor.value);
  currentMeta = doc.meta;
  setOverrides(documentOverrides(doc.meta));
  updatePageCss();
  previewDoc.update(doc.blocks);
  reader?.resync();
  $('stats').textContent = formatStats(editor.value);
  library?.noteEdit(editor.value);
}

const editorCtl = initEditor({ editor, onChange: render, debounceMs: RENDER_DEBOUNCE_MS });

initDiagramEditor({
  dialog: $('diagramDialog'),
  editButton: $('diagramEditBtn'),
  insertButton: $('insertDiagramBtn'),
  container: previewScroll,
  preview,
  editor,
  getTheme: () => diagramTheme(settingsState.docStyle),
  render: (source, theme) => diagrams.render(source, theme),
  onApplied: () => editorCtl.flush(),
  toast,
  getFileName: () => toPdfBaseName(fileNameInput.value),
});

initPresenter({
  button: presentBtn,
  overlay: $('presenter'),
  preview,
  reader,
  toast,
  collectSlideBlocks: slide => {
    const blocks = collectBlocks(preview);
    const inside = blocks.map((b, i) => (slide.contains(b.el) ? i : -1)).filter(i => i >= 0);
    return inside.length ? { start: inside[0], end: inside.at(-1) + 1 } : null;
  },
});

initSmartPaste({ editor, isEnabled: () => settingsState.smartPaste !== 'off', toast });

/** Shows other content in the editor: another document, or (undoably) a restored version. */
function setContent(content, { undoable = false } = {}) {
  if (!undoable) releaseImageUrls();
  if (undoable) {
    insertText(editor, content, { start: 0, end: editor.value.length });
    editor.setSelectionRange(0, 0);
    editorCtl.flush();
  } else {
    editor.value = content;
    render();
  }
  editor.scrollTop = 0;
  previewScroll.scrollTop = 0;
}

// Settings come from the panel, except where the document's front matter chooses its own
// style, font or page size; those overrides apply to this document only and aren't saved.
const panelValues = {};
let overrides = {};
const OVERRIDABLE = ['docStyle', 'docFont', 'page'];

function applySetting(name, value) {
  panelValues[name] = value;
  applyEffective(name);
}

/** Slides (front matter `mode: slides`): 16:9 pages, no page guides, a Present button. */
function setSlideMode(on) {
  if (on === slideMode) return;
  slideMode = on;
  preview.classList.toggle('slides', on);
  presentBtn.hidden = !on;
  showPdfKind();
  if (panelValues.page !== undefined) applyEffective('page');
  guides.refresh();
}

function setOverrides(next) {
  const previous = overrides;
  overrides = next;
  setSlideMode(next.mode === 'slides');
  for (const name of OVERRIDABLE) {
    if (previous[name] === next[name]) continue;
    if (panelValues[name] !== undefined) applyEffective(name);
    showOverride(name, next[name]);
  }
}

/** Marks a settings group as chosen by the document, showing the document's value. */
function showOverride(name, value) {
  const inputs = [...document.querySelectorAll(`#settingsPanel input[name="${name}"]`)];
  const group = inputs[0]?.closest('fieldset');
  if (!group) return;
  group.disabled = value !== undefined;
  group.classList.toggle('overridden', value !== undefined);
  const shown = value ?? panelValues[name];
  inputs.forEach(input => { input.checked = input.value === shown; });
}

function applyEffective(name) {
  const value = overrides[name] ?? panelValues[name];
  settingsState[name] = value;
  switch (name) {
    case 'layout':
      document.body.dataset.layout = value;
      splitter.refresh();
      zoom.refresh();
      guides.refresh();
      scrollSync.refresh();
      break;
    case 'docStyle':
      DOC_STYLES.forEach(style => preview.classList.toggle(`style-${style}`, style === value));
      previewDoc.rehydrate([diagrams]); // diagrams take their colours and font from the style
      guides.refresh();
      break;
    case 'docFont':
      preview.classList.toggle('serif', value === 'serif');
      preview.classList.toggle('sans', value === 'sans');
      break;
    case 'page': {
      pageSize = slideMode ? 'Slides' : value;
      updatePageCss();
      const page = getPage();
      paperWrap.style.setProperty('--page-w', `${page.width}px`);
      paperWrap.style.setProperty('--margin-x', `${page.marginX}px`);
      paperWrap.style.setProperty('--margin-y', `${page.marginY}px`);
      zoom.refresh();
      guides.refresh();
      break;
    }
    case 'theme':
      applyTheme(value);
      break;
    case 'sync':
      if (value === 'on') scrollSync.refresh();
      break;
    case 'breaks':
      guides.setEnabled(value === 'on');
      break;
  }
}

const settings = initSettings({
  button: $('settingsBtn'),
  panel: $('settingsPanel'),
  store,
  defaults: {
    layout: 'split',
    docStyle: 'classic',
    docFont: 'auto',
    page: 'A4',
    theme: 'system',
    sync: 'on',
    breaks: 'on',
    smartPaste: 'on',
  },
  onChange: applySetting,
});

document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => {
  document.body.dataset.view = tab.dataset.view;
  document.querySelectorAll('.tab').forEach(t => {
    t.classList.toggle('active', t === tab);
    t.setAttribute('aria-selected', String(t === tab));
  });
}));

const importer = initImport({
  button: $('importBtn'),
  input: $('fileInput'),
  async onImport(entries) {
    await library.importFiles(entries);
    toast(entries.length === 1 ? `Opened ${entries[0].name}` : `Opened ${entries.length} files as new documents`);
  },
  onReject: file => toast(`"${file.name}" doesn't look like a Markdown file`),
});

// Typst (text PDF) is left out of the one-file build: its compiler and fonts are separate
// files. The condition is fixed at build time, so the single file doesn't even contain it.
const loadTypstExport = import.meta.env.MODE === 'single' ? null : () => import('./lib/typst/export.js');
const canTypeset = Boolean(loadTypstExport);
const exportMenu = initPopover({ button: $('exportMenuBtn'), panel: $('exportPanel') });
const PDF_KINDS = ['text', 'image'];
if (!canTypeset) $('exportTextBtn').hidden = true;

/** The kind of PDF the Download button makes: the last one chosen, by default real text. */
function pdfKind() {
  const saved = store.get('pdfKind');
  if (!canTypeset) return 'image';
  if (PDF_KINDS.includes(saved)) return saved;
  return slideMode ? 'image' : 'text';
}

function showPdfKind() {
  const kind = pdfKind();
  for (const id of ['exportTextBtn', 'exportImageBtn']) {
    $(id).setAttribute('aria-checked', String($(id).dataset.kind === kind));
  }
  downloadBtn.title = kind === 'text'
    ? 'Download a PDF with selectable text (⌘/Ctrl+S)'
    : 'Download a PDF exactly like the preview (⌘/Ctrl+S)';
}

async function downloadPdf(kind = pdfKind()) {
  if (downloadBtn.disabled) return;
  const fileName = toPdfBaseName(fileNameInput.value);
  const idleContent = downloadBtn.innerHTML;
  const setLabel = text => {
    downloadBtn.innerHTML = `<span class="spinner"></span><span class="label">${text}</span>`;
  };
  downloadBtn.disabled = true;
  setLabel('Generating…');
  try {
    await Promise.all([diagrams.settled(), math.settled()]);
    if (kind === 'text') {
      const { exportTypstPdf } = await loadTypstExport();
      const { bytes, notices } = await exportTypstPdf({
        source: editor.value,
        docStyle: settingsState.docStyle,
        pageSize: slideMode ? 'Slides' : pageSize,
        preview,
        zoom: zoom.factor,
        getAsset: getAssetBlob,
        onProgress: setLabel,
      });
      downloadBlob(new Blob([bytes], { type: 'application/pdf' }), `${fileName}.pdf`);
      toast(notices.length ? `Downloaded ${fileName}.pdf. ${notices.join('. ')}.` : `Downloaded ${fileName}.pdf`, { duration: notices.length ? 8000 : undefined });
    } else {
      await exportPdf(preview, {
        fileName,
        pageSize,
        running: runningFromMeta(currentMeta),
        vars: runningVars(),
        prepare: copy => rasterizeDiagrams(copy, preview, zoom.factor),
      });
      toast(`Downloaded ${fileName}.pdf`);
    }
  } catch (err) {
    console.error(err);
    if (kind === 'text') {
      const line = /line (\d+)/i.exec(String(err?.message ?? err))?.[1];
      toast(`Could not typeset this document${line ? ` (Typst line ${line})` : ''}.`, {
        action: { label: 'Make the exact-preview PDF instead', onClick: () => downloadPdf('image') },
        duration: 10000,
      });
    } else {
      toast('Could not generate the PDF. Try Print instead.');
    }
  } finally {
    downloadBtn.disabled = false;
    downloadBtn.innerHTML = idleContent;
  }
}

downloadBtn.addEventListener('click', () => downloadPdf());
for (const id of ['exportTextBtn', 'exportImageBtn']) {
  $(id).addEventListener('click', () => {
    exportMenu.close();
    store.set('pdfKind', $(id).dataset.kind);
    showPdfKind();
    downloadPdf($(id).dataset.kind);
  });
}
$('printBtn').addEventListener('click', async () => {
  exportMenu.close();
  await Promise.all([diagrams.settled(), math.settled()]);
  printDocument(toPdfBaseName(fileNameInput.value));
});
$('exportMdBtn').addEventListener('click', () => {
  exportMenu.close();
  library.saveMarkdown();
});
// Audio export needs WebGPU (a neural voice is too slow on the CPU in a browser); it is left
// out of the one-file build and phone layouts
const loadAudioExport = import.meta.env.MODE === 'single' ? null : () => import('./ui/audio-export.js');
if (loadAudioExport && !phoneLayout.matches) {
  loadAudioExport().then(m => m.canExportAudio()).then(ok => { $('exportAudioBtn').hidden = !ok; }, () => {});
}
$('exportAudioBtn').addEventListener('click', async () => {
  exportMenu.close();
  const { openAudioExport } = await loadAudioExport();
  openAudioExport({
    dialog: $('audioDialog'),
    preview,
    store,
    toast,
    getFileName: () => toPdfBaseName(fileNameInput.value),
    getLang: () => String(currentMeta.lang || document.documentElement.lang || navigator.language || 'en'),
  });
});
$('exportShareBtn').addEventListener('click', () => {
  exportMenu.close();
  $('shareBtn').click();
});
showPdfKind();

document.addEventListener('keydown', e => {
  // Alt/⌥ + 1-3 switch views; e.code because ⌥+digit types a symbol on macOS
  if (e.altKey && !e.metaKey && !e.ctrlKey && LAYOUT_KEYS[e.code]) {
    e.preventDefault();
    settings.set('layout', LAYOUT_KEYS[e.code]);
    return;
  }
  if (!(e.metaKey || e.ctrlKey)) return;
  const key = e.key.toLowerCase();
  if (key === 's' && e.shiftKey) {
    e.preventDefault();
    library.saveMarkdown();
  } else if (key === 's') {
    e.preventDefault();
    downloadPdf();
  } else if (key === 'o') {
    e.preventDefault();
    importer.open();
  }
});

phoneLayout.addEventListener('change', () => {
  guides.refresh();
  scrollSync.refresh();
});

const embedChoice = new Map(); // document id -> whether Save .md embeds its pasted images

/** Before saving Markdown: pasted images either go into the file or stay as local: links. */
async function prepareForSave(text) {
  if (!referencedIds(text).size) return text;
  const id = library.current.id;
  if (!embedChoice.has(id)) {
    const embed = await choose({
      title: 'Pasted images',
      text: 'This document has images you pasted, which are stored in this browser. Put them inside the Markdown file so it works anywhere, or keep links that only work here?',
      options: [
        { label: 'Keep local links', value: false },
        { label: 'Put images in the file', value: true, primary: true },
      ],
    });
    if (embed === null) throw new DOMException('Cancelled', 'AbortError');
    embedChoice.set(id, embed);
  }
  return embedChoice.get(id) ? embedLocalImages(text) : text;
}

const db = await openDb();
setAssetDb(db);
library = await initLibrary({
  db,
  store,
  editor,
  fileNameInput,
  toast,
  banner: createBanner($('banner')),
  sample: SAMPLE,
  elements: {
    button: $('libraryBtn'),
    panel: $('libraryPanel'),
    list: $('docList'),
    newBtn: $('newDocBtn'),
    historyDialog: $('historyDialog'),
  },
  onSwitch: setContent,
  renderHtml: content => blocksToHtml(parseDocument(content).blocks),
  prepareForSave,
  // After saving: delete pasted images that no document or snapshot refers to any more
  onSaved: async () => {
    const texts = [...(await library.all()).map(d => d.content), ...(await library.allSnapshots()).map(x => x.content)];
    await collectGarbage(texts);
  },
  getMeta: () => currentMeta,
});
$('saveMdBtn').addEventListener('click', () => library.saveMarkdown());


editor.value = library.initialContent;
render();

const share = initShare({
  button: $('shareBtn'),
  library,
  toast,
  choose,
  beforeShare: () => library.flush(),
  onOpened: heading => {
    if (!heading) return;
    requestAnimationFrame(() => document.getElementById(heading)?.scrollIntoView({ block: 'start' }));
  },
});
if (library.multiDocument) await share.openFromHash();
else $('shareBtn').hidden = true;
