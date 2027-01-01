// Saves small values in the browser. Keys start with the game's slug, because
// several games can share one address (every GitHub Pages site of one account).

export function createStore(slug) {
  const key = (name) => `${slug}:${name}`;
  return {
    get(name, fallback) {
      try {
        const saved = localStorage.getItem(key(name));
        return saved === null ? fallback : JSON.parse(saved);
      } catch {
        return fallback;
      }
    },
    set(name, value) {
      try {
        localStorage.setItem(key(name), JSON.stringify(value));
      } catch {
        // Storage is full or blocked. The game still works; it just forgets.
      }
    },
  };
}
