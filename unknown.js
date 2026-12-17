// A private list, kept on this device only: answers marked "not in the list" and what the objection said.
// Nothing here is sent anywhere. Read it on unknown.html.
(() => {
  const KEY = 'eretz-ir-unknown';
  const LIMIT = 500;

  const read = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  };
  const write = (items) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(items.slice(-LIMIT)));
    } catch {}
  };

  window.Unknown = {
    // one entry per row; the same id is never added twice
    add({ id, word, category, letter }) {
      const items = read();
      if (items.some((item) => item.id === id)) return;
      items.push({ id, word, category, letter, objection: 'לא', result: '', date: new Date().toISOString() });
      write(items);
    },
    update(id, changes) {
      const items = read();
      const item = items.find((entry) => entry.id === id);
      if (!item) return;
      Object.assign(item, changes);
      write(items);
    },
    all: read,
    clear() {
      try {
        localStorage.removeItem(KEY);
      } catch {}
    },
  };
})();
