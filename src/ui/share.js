import { decodeShare, encodeShare, isShareHash, MAX_LINK_CHARS, WARN_LINK_CHARS } from '../lib/share.js';
import { embedLocalImages, referencedIds } from '../lib/assets.js';
import { titleFrom } from '../lib/library.js';

const linkFor = hash => `${location.origin}${location.pathname}#${hash}`;

/**
 * Share link: the whole document travels inside the link's #hash, so nothing is uploaded.
 * Opening such a link adds the document to the library (never overwriting one) and clears
 * the hash.
 */
export function initShare({ button, library, toast, choose, onOpened, beforeShare = async () => {} }) {
  async function copyLink() {
    await beforeShare();
    let content = library.current.content;
    const images = referencedIds(content).size;
    if (images) {
      const embedded = await embedLocalImages(content);
      const fits = (await encodeShare(embedded)).length < MAX_LINK_CHARS;
      const choice = await choose({
        title: 'Pasted images',
        text: fits
          ? `This document has ${images} pasted image${images > 1 ? 's' : ''}, which links don't include. Put them in the link? It gets much longer.`
          : `This document has ${images} pasted image${images > 1 ? 's' : ''}. They are too large to fit in a link, so the link will show them as missing.`,
        options: fits
          ? [{ label: 'Leave them out', value: 'skip' }, { label: 'Include images', value: 'embed', primary: true }]
          : [{ label: 'Cancel', value: null }, { label: 'Copy without images', value: 'skip', primary: true }],
      });
      if (!choice) return;
      if (choice === 'embed') content = embedded;
    }
    const link = linkFor(await encodeShare(content));
    if (link.length > MAX_LINK_CHARS) {
      toast(`This document is too long for a link (${link.length.toLocaleString()} characters). Use Save .md and send the file.`, { duration: 7000 });
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      prompt('Copy this link:', link);
      return;
    }
    const size = `${link.length.toLocaleString()} characters`;
    toast(link.length > WARN_LINK_CHARS
      ? `Link copied (${size}). Some chat apps cut links this long; Save .md is safer.`
      : `Link copied (${size}). The document is inside the link; nothing was uploaded.`, { duration: 6000 });
  }

  async function openFromHash() {
    if (!isShareHash(location.hash)) return;
    const hash = location.hash;
    history.replaceState(null, '', location.pathname + location.search);
    let shared;
    try {
      shared = await decodeShare(hash);
    } catch (err) {
      toast(err.message);
      return;
    }
    const existing = await library.findByContent(shared.content);
    if (existing) {
      if (existing.id !== library.current.id) await library.switchTo(existing);
      toast('You already have this document; opened it');
    } else {
      await library.create({ content: shared.content, title: titleFrom(shared.content) });
      toast('Opened a shared document as a new document');
    }
    onOpened(shared.heading);
  }

  button.addEventListener('click', () => copyLink().catch(err => {
    console.error(err);
    toast('Could not make a link for this document');
  }));
  addEventListener('hashchange', openFromHash);
  return { openFromHash };
}
