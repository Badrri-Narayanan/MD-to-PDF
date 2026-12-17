const URL_ONLY = /^https?:\/\/\S+$/;
const RICH_TAGS = 'b, strong, i, em, a[href], h1, h2, h3, h4, h5, h6, ul, ol, li, blockquote, pre, code, table, img, del, s, strike, u, sup, sub, hr';

/** Whether HTML holds formatting worth converting, rather than plain text in a wrapper. */
export function hasFormatting(html) {
  const template = document.createElement('template');
  template.innerHTML = html;
  return Boolean(template.content.querySelector(RICH_TAGS));
}

const onlyImages = html => {
  const template = document.createElement('template');
  template.innerHTML = html;
  return !template.content.textContent.trim() && Boolean(template.content.querySelector('img'));
};

/**
 * What kind of paste this is:
 * - link:  a URL pasted over selected text, which becomes [text](url)
 * - image: an image file (a screenshot, a copied picture)
 * - table: an HTML table or a tab-separated grid (from a spreadsheet)
 * - rich:  formatted text (from a web page or a word processor)
 * - plain: anything else, pasted as the browser would
 */
export function classifyPaste({ types = [], html = '', text = '', hasImage = false, hasSelection = false }) {
  const trimmed = text.trim();
  if (hasSelection && URL_ONLY.test(trimmed)) return 'link';
  if (hasImage && (!trimmed || !html || onlyImages(html))) return 'image';
  // Code editors put HTML on the clipboard too, but their text is the source
  if (types.some(t => t.startsWith('vscode-') || t === 'application/x-jetbrains')) return 'plain';
  if (html && /<table[\s>]/i.test(html)) return 'table';
  if (!html && /\t/.test(text) && text.includes('\n')) return 'table';
  if (html && hasFormatting(html)) return 'rich';
  return 'plain';
}
