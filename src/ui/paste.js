import { classifyPaste } from '../lib/paste.js';
import { parseTsv, tableRows, tableToMarkdown } from '../lib/paste-table.js';
import { htmlToMarkdown } from '../lib/html-to-md.js';
import { blobToDataUri, canStoreAssets, MAX_IMAGE_BYTES, saveImage } from '../lib/assets.js';
import { insertText } from './editor.js';

const altFrom = name => name.replace(/\.[a-z0-9]+$/i, '').replace(/[[\]]/g, '') || 'image';

/** Markdown for an image: stored in the browser when possible, else embedded as a data URI. */
async function imageMarkdown(file) {
  const name = file.name || 'pasted image';
  if (canStoreAssets()) return `![${altFrom(name)}](local:${await saveImage(file, name)})`;
  if (file.size > MAX_IMAGE_BYTES) throw new Error(`"${name}" is larger than 10 MB`);
  return `![${altFrom(name)}](${await blobToDataUri(file)})`;
}

/**
 * Turns pastes into Markdown: images become stored images, spreadsheet cells and HTML tables
 * become Markdown tables, formatted text becomes Markdown, and a URL pasted over selected
 * text becomes a link. Each is one undoable edit, and a toast offers plain text instead.
 */
export function initSmartPaste({ editor, isEnabled, toast }) {
  function offerPlain(start, inserted, plain) {
    toast('Converted to Markdown', {
      action: {
        label: 'Paste as plain text',
        onClick: () => insertText(editor, plain, { start, end: start + inserted.length }),
      },
    });
  }

  async function insertImages(files, start, end) {
    const parts = [];
    for (const file of files) {
      try {
        parts.push(await imageMarkdown(file));
      } catch (err) {
        toast(err.message);
      }
    }
    if (parts.length) insertText(editor, parts.join('\n\n'), { start, end });
  }

  editor.addEventListener('paste', e => {
    if (!isEnabled() || !e.clipboardData) return;
    const data = e.clipboardData;
    const types = [...data.types];
    const html = data.getData('text/html');
    const text = data.getData('text/plain');
    const images = [...data.files].filter(f => f.type.startsWith('image/'));
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    const kind = classifyPaste({ types, html, text, hasImage: images.length > 0, hasSelection: start !== end });
    if (kind === 'plain') return;
    e.preventDefault();

    if (kind === 'link') {
      const label = editor.value.slice(start, end).replace(/[[\]]/g, '\\$&');
      insertText(editor, `[${label}](${text.trim()})`, { start, end });
      return;
    }
    if (kind === 'image') {
      insertImages(images, start, end);
      return;
    }
    if (kind === 'table') {
      const rows = html ? tableRows(html) : parseTsv(text);
      if (!rows) {
        insertText(editor, text, { start, end });
        return;
      }
      const markdown = `${tableToMarkdown(rows)}\n`;
      insertText(editor, markdown, { start, end });
      offerPlain(start, markdown, text);
      return;
    }
    // What's left is formatted text
    htmlToMarkdown(html).then(markdown => {
      if (!markdown) {
        insertText(editor, text, { start, end });
        return;
      }
      insertText(editor, markdown, { start, end });
      offerPlain(start, markdown, text);
    }, () => insertText(editor, text, { start, end }));
  });

  editor.addEventListener('dragover', e => {
    if ([...e.dataTransfer.items].some(i => i.kind === 'file' && i.type.startsWith('image/'))) e.preventDefault();
  });
  editor.addEventListener('drop', e => {
    const images = [...e.dataTransfer.files].filter(f => f.type.startsWith('image/'));
    if (!images.length) return; // Markdown files fall through to the page's importer
    e.preventDefault();
    e.handledByEditor = true;
    insertImages(images, editor.selectionStart, editor.selectionEnd);
  });
}
