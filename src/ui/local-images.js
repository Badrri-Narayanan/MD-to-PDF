import { imageUrl } from '../lib/assets.js';

/** Gives images pasted into the editor (local:<id>) a URL from the browser's storage. */
export function createLocalImageHydrator() {
  return {
    selector: 'img[data-local]',
    async hydrate(img) {
      const url = await imageUrl(img.dataset.local);
      if (url) {
        img.src = url;
        img.classList.remove('missing-image');
      } else {
        img.classList.add('missing-image');
        img.title = 'This image is stored in another browser, or was deleted';
      }
    },
  };
}
