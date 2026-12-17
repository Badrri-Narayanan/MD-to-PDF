/** A Map that forgets its least recently used entries beyond `limit`. */
export function createLru(limit) {
  const map = new Map();
  return {
    get(key) {
      if (!map.has(key)) return undefined;
      const value = map.get(key);
      map.delete(key);
      map.set(key, value);
      return value;
    },
    set(key, value) {
      map.delete(key);
      map.set(key, value);
      if (map.size > limit) map.delete(map.keys().next().value);
      return value;
    },
    has: key => map.has(key),
    clear: () => map.clear(),
    get size() { return map.size; },
  };
}
