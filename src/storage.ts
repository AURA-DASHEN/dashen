const safe = <T,>(fn: () => T, fallback: T): T => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};

export interface StorageItem {
  key: string;
  value: string;
}

export const storage = {
  get: async (key: string): Promise<StorageItem | null> =>
    safe(() => {
      const v = localStorage.getItem(key);
      return v !== null ? { key, value: v } : null;
    }, null),
  set: async (key: string, value: unknown): Promise<StorageItem | null> =>
    safe(() => {
      const serialized = typeof value === "string" ? value : JSON.stringify(value);
      localStorage.setItem(key, serialized);
      return { key, value: serialized };
    }, null),
  delete: async (key: string): Promise<{ key: string; deleted: boolean } | null> =>
    safe(() => {
      localStorage.removeItem(key);
      return { key, deleted: true };
    }, null),
  list: async (prefix?: string): Promise<{ keys: string[] }> =>
    safe(
      () => ({
        keys: Object.keys(localStorage).filter((k) => !prefix || k.startsWith(prefix)),
      }),
      { keys: [] }
    ),
};
