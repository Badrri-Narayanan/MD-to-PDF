# Markdown → PDF

**Live:** https://badrri-narayanan.github.io/MD-to-PDF/ · **Offline, one file:** [offline.html](https://badrri-narayanan.github.io/MD-to-PDF/offline.html)

Write or open Markdown, preview it as a page, export it as a PDF, present it as slides, and
listen to it read aloud. Everything runs in the browser; nothing is uploaded.

## Features

### Writing and documents

- **Document library** (Documents menu): every document is kept in the browser with New, Rename,
  Duplicate, History and Delete (with Undo). Edits save as you type
- **History**: earlier versions are kept as you edit and before big changes; preview and restore
  any of them, and undo the restore with <kbd>⌘/Ctrl</kbd>+<kbd>Z</kbd>
- **Open** `.md` / `.markdown` / `.txt` files with the button, <kbd>⌘/Ctrl</kbd>+<kbd>O</kbd>, or drag & drop.
  Each file becomes a new document; nothing is overwritten
- **Save .md** (<kbd>⌘/Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd>) writes back to the file you opened in
  Chromium browsers, and downloads a copy elsewhere
- **Share link**: the whole document is compressed into the link's `#hash`, which never reaches a server
- **Smart paste**: screenshots and images are stored in the browser; spreadsheet cells and HTML
  tables become Markdown tables; formatted text becomes Markdown; a URL pasted over selected text
  becomes a link. A toast offers plain text instead. Can be turned off in Settings
- Tab and Shift+Tab indent and outdent; press Esc, then Tab, to move focus out of the editor

### Markdown

- GitHub-flavoured Markdown: tables, task lists, strikethrough, syntax-highlighted code
- **Diagrams**: ` ```mermaid ` blocks, drawn in the document style's colours. Hover one and press
  **Edit** (or double-click it, or focus it and press Enter) for a larger editor with templates and
  SVG/PNG export. The diagram button in the editor header inserts a new one
- **Charts** from tables: a ` ```chart ` block with optional `type:` (bar, line, pie), `title:`, `x:`
  and `y:` lines, then a Markdown table. The first column holds categories, the others series
- **Math**: `$inline$` and `$$display$$` with KaTeX. Prices like `$5` stay text
- **Callouts**: `> [!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, `[!CAUTION]`
- **Footnotes**: `text[^1]` and `[^1]: the note`, numbered for you and listed at the end
- **Table of contents**: `[[toc]]` lists the headings with the page each is on
- Force a page break with `<div class="page-break"></div>`

### Front matter

Start a document with `---`, `key: value` lines and `---` to set things for that document only:

| Key | Values | Effect |
|---|---|---|
| `title`, `subtitle`, `author`, `date` | text | Used by the cover, headers/footers and PDF metadata |
| `style` | classic, github, academic, minimal | Overrides the style setting |
| `font` | auto, serif, sans | Overrides the font setting |
| `page` | A4, Letter | Overrides the page setting |
| `cover` | true | Adds a title page |
| `header`, `footer` | text with `{title}` `{author}` `{date}` `{page}` `{pages}` | Running header/footer |
| `toc-depth` | 1–6 (default 3) | Heading levels in `[[toc]]` |
| `math` | false | Turns `$` back into plain text |
| `mode` | slides | Makes the document a slide deck |

### Slides

With `mode: slides`, each `---` starts a new 16:9 slide, and a slide holding only a heading is a
title slide. Print and Download give one landscape page per slide. **Present** shows them full screen:
arrows, Space, Page Up/Down, Home/End or swipe to move, Esc to leave, and **N** to narrate each
slide aloud and move on when it's done.

### Preview, export and reading aloud

- **Download PDF** (<kbd>⌘/Ctrl</kbd>+<kbd>S</kbd>) makes the kind of PDF you last chose from its menu:
  - **PDF with selectable text** (the default): typeset with [Typst](https://typst.app) in the browser,
    with real fonts, PDF bookmarks for headings, native footnotes and exact `[[toc]]` page numbers.
    It is laid out by a different engine, so its line and page breaks differ from the preview.
    The first one downloads the typesetter (about 11 MB) and fonts (4 MB) once
  - **PDF exactly like the preview**: matches the preview page for page, but its text is an image
  - **Print…**, **Markdown (.md)**, **Audio (.wav)** and **Copy share link** are in the same menu
- **Audio (.wav)** reads the document with a neural voice ([Kokoro](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX))
  running in your browser, with a choice of six English voices and four speeds. The voice
  (about 326 MB) is downloaded from Hugging Face the first time, after you agree; your text never
  leaves the browser. It needs WebGPU (current Chrome or Edge on a computer), so it doesn't appear
  on phones or in browsers without it
- **Read aloud** with the browser's voices: sentence by sentence, highlighting the word being
  spoken, with voice and speed controls, previous/next block, and lock-screen and media-key
  controls. Double-click any word, or press the play button beside a paragraph, to start there
- **Outline** sidebar: click a heading to jump there, or its play button to hear that section
- **Views**: Split, Markdown only or Preview only (<kbd>⌥/Alt</kbd>+<kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>),
  a resizable divider, zoom with fit width / fit page, scroll sync and click-to-source
- **Page breaks** are drawn where the PDF's pages will break, with the page count in the header
- **Document styles**: Classic, GitHub, Academic or Minimal; serif or sans; A4 or Letter; light or dark app theme

## Getting started

Requires Node.js 22.22+ or 24.15+.

```sh
npm install
npm run dev      # http://localhost:5173
```

| Command                | What it does                                                    |
|------------------------|-----------------------------------------------------------------|
| `npm run dev`          | Dev server with hot reload                                      |
| `npm run lint`         | ESLint                                                          |
| `npm test`             | Unit tests (Vitest + jsdom)                                     |
| `npm run test:e2e`     | Browser tests (Playwright, Chromium); builds and serves first   |
| `npm run build`        | The site, code-split, in `dist/`                                |
| `npm run build:single` | Everything in one `dist-single/index.html` that opens from disk |
| `npm run size`         | Fails if the JavaScript loaded on first visit is over budget    |

Run `npx playwright install chromium` once before the first `npm run test:e2e`.

The site loads heavy parts only when they're needed: the PDF exporters on the first download,
the Typst typesetter and its fonts on the first selectable-text PDF, Mermaid on the first
diagram, KaTeX on the first formula, and the speech runtime when you export audio. Fonts are
bundled, so the app makes no requests to other sites, except for the voice model that audio
export downloads from Hugging Face after asking.

## Deployment

Every push to `main` lints, runs the unit and browser tests, builds both versions, and deploys
`dist/` (with the one-file build as `offline.html`) to GitHub Pages (`.github/workflows/ci.yml`).
Pull requests run the same checks without deploying. The repo's **Settings → Pages → Source**
must be set to **GitHub Actions**.

## Project structure

```
index.html               Page markup, dialogs and icon sprite
src/
  main.js                Entry point: wires everything together
  sample.md              Document shown on first visit
  lib/                   Logic with no knowledge of the page layout (unit tested)
    markdown.js          Markdown → sanitized, highlighted HTML per block, cached by source
    md-extensions.js     Callouts, footnotes, [[toc]], math and diagram placeholders, local images
    document.js          Front matter + blocks + cover + footnotes (+ slides) for one source text
    front-matter.js      Front matter parsing; doc-settings.js: which settings it overrides
    patch.js             Which blocks changed between renders
    slides.js            Grouping blocks into slides
    chart.js             ```chart tables → Mermaid; diagram-theme.js: Mermaid colours per style
    pdf.js, running.js   Image PDF export, headers/footers and the print @page rule
    typst/               Selectable-text PDF: Markdown tokens → Typst, templates per style, compiler
    page.js, page-breaks.js, toc.js   Page sizes, where pages break, page numbers for [[toc]]
    db.js, doc-store.js, library.js   IndexedDB, documents and snapshots
    assets.js            Pasted images stored in the browser
    paste.js, paste-table.js, html-to-md.js   Smart paste
    share.js             Share links
    reader.js, sentences.js, speech-blocks.js, voices.js   Read aloud
    svg-raster.js        Diagrams → images for the downloaded PDF
    audio-plan.js, wav.js   Audio export: what to read and the WAV file
    lru.js, escape.js, indent.js, source-range.js, …   Small helpers
  ui/                    DOM wiring for each part of the page
    preview.js           Keyed patching of the rendered document, and hydrators
    diagrams.js, math.js, local-images.js   Hydrators: Mermaid, KaTeX, stored images
    diagram-editor.js    Pop-out diagram editor
    library.js           Documents menu, autosave, history, two-tab warnings
    editor.js, paste.js, importer.js, file-access.js, share.js
    player.js, media-session.js, start-here.js   Read aloud
    slides.js            Fitting slides, and the presenter
    audio-export.js      Audio export dialog (the voice runs in src/workers/tts.worker.js)
    doc-links.js         Heading ids, footnote links, [[toc]]
    settings.js, zoom.js, page-guides.js, outline.js, scroll-sync.js, splitter.js, …
  styles/
    app.css              Application chrome
    document.css         Document styles shared by preview, PDF and print
    slides.css           Slides and the presenter
public/fonts/typst/      Font files for the Typst export (SIL Open Font License; licences beside them)
tests/                   Vitest + jsdom unit tests
e2e/                     Playwright tests that export and read real PDFs
scripts/check-size.js    First-visit JavaScript budget
```

## Limitations

- **PDF exactly like the preview** renders the page to images, so its text isn't selectable
  (headers and footers are real text). The selectable-text PDF and Print don't have this problem.
- **PDF with selectable text**: diagrams, charts, formulas and emoji are embedded as sharp images
  rather than text, raw HTML other than page breaks is left out, and images from other sites are
  included only if those sites allow it. It isn't available in the one-file offline build.
- **Headers and footers in print** use CSS page margin boxes, which recent Chromium-based browsers
  support; other browsers print without them. The downloaded PDF always has them.
- **Charts**: Mermaid draws bar series on top of each other, so in a bar chart the first series is
  bars and any others are lines.
- **Pasted images** live in this browser. Save .md can put them inside the file; share links can
  include them only while the link stays short enough.
- **Share links** over about 8,000 characters may be cut by some chat apps, and links over 60,000
  characters aren't made; use Save .md for long documents.
- **Read aloud** uses the browser's voices; word highlighting needs a voice that reports word
  boundaries, and lock-screen controls depend on the browser and operating system.
- **Audio export** needs WebGPU: without it the voice runs slower than real time, so the option is
  hidden. Its voices speak English, files are WAV (about 2.9 MB a minute), and the voice download
  is the one request the app makes to another site.
- **Documents** are stored per browser. Clearing site data deletes them; Save .md keeps a copy.
