import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/source-serif-4/wght.css';
import '@fontsource-variable/source-serif-4/wght-italic.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import 'highlight.js/styles/github.css';
import './styles/app.css';
import './styles/document.css';

import { renderBlocks } from './lib/markdown.js';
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
import { renderMarkdown } from './lib/markdown.js';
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
const previewDoc = createPreview({ el: preview });
const toast = createToast($('toast'));
const pageStyle = document.head.appendChild(document.createElement('style'));

let pageSize = 'A4';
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
});

const pageCount = $('pageCount');
const guides = initPageGuides({
  preview,
  overlay: $('pageGuides'),
  getPage,
  isFluid: () => phoneLayout.matches,
  onCount: count => {
    pageCount.textContent = count ? `${count} ${count === 1 ? 'page' : 'pages'}` : '';
  },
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

function render() {
  previewDoc.update(renderBlocks(editor.value));
  reader?.resync();
  $('stats').textContent = formatStats(editor.value);
  library?.noteEdit(editor.value);
}

const editorCtl = initEditor({ editor, onChange: render, debounceMs: RENDER_DEBOUNCE_MS });

/** Shows other content in the editor: another document, or (undoably) a restored version. */
function setContent(content, { undoable = false } = {}) {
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

function applySetting(name, value) {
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
      break;
    case 'docFont':
      preview.classList.toggle('serif', value === 'serif');
      preview.classList.toggle('sans', value === 'sans');
      break;
    case 'page': {
      pageSize = value;
      pageStyle.textContent = `@page { size: ${value}; }`;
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

async function downloadPdf() {
  if (downloadBtn.disabled) return;
  const fileName = toPdfBaseName(fileNameInput.value);
  const idleContent = downloadBtn.innerHTML;
  downloadBtn.disabled = true;
  downloadBtn.innerHTML = '<span class="spinner"></span><span class="label">Generating…</span>';
  try {
    await exportPdf(preview, { fileName, pageSize });
    toast(`Downloaded ${fileName}.pdf`);
  } catch (err) {
    console.error(err);
    toast('Could not generate the PDF. Try Print instead.');
  } finally {
    downloadBtn.disabled = false;
    downloadBtn.innerHTML = idleContent;
  }
}

downloadBtn.addEventListener('click', downloadPdf);
$('printBtn').addEventListener('click', () => printDocument(toPdfBaseName(fileNameInput.value)));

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

library = await initLibrary({
  db: await openDb(),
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
  renderHtml: renderMarkdown,
});
$('saveMdBtn').addEventListener('click', () => library.saveMarkdown());

editor.value = library.initialContent;
render();
