import { diffKeys } from '../lib/patch.js';
import { stampLines } from '../lib/markdown.js';

/**
 * The rendered document. update() keeps the DOM of blocks whose key is unchanged and
 * replaces only the edited run in between, so typing re-renders one block, read-aloud and
 * selections survive, and diagrams aren't redrawn.
 *
 * Hydrators finish blocks after they are inserted: `{ selector, hydrate(el) }` runs on each
 * new element matching `selector` (it may be async). `afterUpdate` callbacks run once per
 * update with the whole preview, for things that depend on the full document (heading ids,
 * a table of contents).
 */
export function createPreview({ el, hydrators = [], afterUpdate = [] }) {
  let mounted = []; // [{ key, nodes }] in document order

  const firstElement = entry => entry.nodes.find(n => n.nodeType === Node.ELEMENT_NODE);

  function anchorFrom(index) {
    for (let i = index; i < mounted.length; i++) {
      const node = mounted[i].nodes[0];
      if (node) return node;
    }
    return null;
  }

  function hydrateWithin(root, list = hydrators) {
    for (const { selector, hydrate } of list) {
      const targets = root.matches?.(selector) ? [root] : [];
      targets.push(...(root.querySelectorAll?.(selector) ?? []));
      for (const target of targets) {
        try {
          Promise.resolve(hydrate(target)).catch(err => console.error(err));
        } catch (err) {
          console.error(err);
        }
      }
    }
  }

  function update(blocks) {
    const { prefix, suffix } = diffKeys(mounted.map(m => m.key), blocks.map(b => b.key));
    const anchor = anchorFrom(mounted.length - suffix);
    for (const entry of mounted.slice(prefix, mounted.length - suffix)) entry.nodes.forEach(n => n.remove());

    const inserted = blocks.slice(prefix, blocks.length - suffix).map(block => {
      const template = document.createElement('template');
      template.innerHTML = block.html;
      const nodes = [...template.content.childNodes];
      el.insertBefore(template.content, anchor);
      return { key: block.key, nodes };
    });
    mounted = [...mounted.slice(0, prefix), ...inserted, ...mounted.slice(mounted.length - suffix)];

    mounted.forEach((entry, i) => {
      const first = firstElement(entry);
      if (first) stampLines(first, blocks[i]);
    });
    for (const entry of inserted) entry.nodes.forEach(node => hydrateWithin(node));
    for (const fn of afterUpdate) fn(el);
    return { inserted: inserted.length, kept: prefix + suffix };
  }

  return {
    update,
    /** Re-runs the hydrators (or just `only`) over the whole document, e.g. after a theme change. */
    rehydrate(only) {
      hydrateWithin(el, only ? hydrators.filter(h => only.includes(h)) : hydrators);
    },
    addHydrator(hydrator) {
      hydrators.push(hydrator);
      hydrateWithin(el, [hydrator]);
    },
    addAfterUpdate(fn) {
      afterUpdate.push(fn);
      fn(el);
    },
  };
}
