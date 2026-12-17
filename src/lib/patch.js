/**
 * How much of two key lists is unchanged: the length of their common prefix, and of their
 * common suffix in what remains. Everything between them is replaced.
 */
export function diffKeys(oldKeys, newKeys) {
  const max = Math.min(oldKeys.length, newKeys.length);
  let prefix = 0;
  while (prefix < max && oldKeys[prefix] === newKeys[prefix]) prefix++;
  let suffix = 0;
  while (suffix < max - prefix && oldKeys[oldKeys.length - 1 - suffix] === newKeys[newKeys.length - 1 - suffix]) suffix++;
  return { prefix, suffix };
}
