// Maps window.storage (used by the UI code) to the WebView's localStorage.
const safe = (fn, fallback) => { try { return fn(); } catch (_) { return fallback; } };
window.storage = {
  get: async (key) => safe(() => { const v = localStorage.getItem(key); return v !== null ? { key, value: v } : null; }, null),
  set: async (key, value) => safe(() => { localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value)); return { key, value }; }, null),
  delete: async (key) => safe(() => { localStorage.removeItem(key); return { key, deleted: true }; }, null),
  list: async (prefix) => safe(() => ({ keys: Object.keys(localStorage).filter((k) => !prefix || k.startsWith(prefix)) }), { keys: [] }),
};
