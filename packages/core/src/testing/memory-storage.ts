import type {
  StorageArea,
  StorageChange,
  StorageEntries,
  StoragePort,
} from "../ports/storage.ts";

const jsonCopy = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

function createMemoryArea(): StorageArea {
  const stored = new Map<string, unknown>();
  const listeners = new Set<(change: StorageChange) => void>();

  const pick = (keys: readonly string[]): StorageEntries =>
    Object.fromEntries(keys.map((key) => [key, jsonCopy(stored.get(key))]));
  const report = (change: StorageChange) => {
    for (const listener of listeners) listener(change);
  };

  return {
    async read(keys) {
      return pick(keys.filter((key) => stored.has(key)));
    },
    async list(prefix) {
      return pick([...stored.keys()].filter((key) => key.startsWith(prefix)));
    },
    async write(entries) {
      for (const [key, value] of Object.entries(entries)) {
        stored.set(key, jsonCopy(value));
      }
      report(pick(Object.keys(entries)));
    },
    async remove(keys) {
      const removed = keys.filter((key) => stored.delete(key));
      report(Object.fromEntries(removed.map((key) => [key, undefined])));
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/**
 * Storage for tests. Every user of the returned port acts as one more tab; like
 * the extension API, it reports a write to the tab that made it too.
 */
export function createMemoryStorage(): StoragePort {
  return { sync: createMemoryArea(), local: createMemoryArea() };
}
