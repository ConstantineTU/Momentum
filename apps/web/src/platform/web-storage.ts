import type { StorageArea, StorageEntries, StoragePort } from "@momentum/core";

function createArea(name: keyof StoragePort): StorageArea {
  // The 2021 version keeps its own keys in the same localStorage.
  const prefix = `momentum:v1:${name}:`;

  const readOne = (key: string): unknown => {
    const text = localStorage.getItem(prefix + key);
    if (text === null) return undefined;
    try {
      return JSON.parse(text);
    } catch {
      // The store sets aside what it cannot read.
      return text;
    }
  };
  const readAll = (keys: readonly string[]): StorageEntries =>
    Object.fromEntries(
      keys
        .map((key) => [key, readOne(key)])
        .filter(([, value]) => value !== undefined),
    );

  return {
    async read(keys) {
      return readAll(keys);
    },
    async list(start) {
      const keys = Array.from(
        { length: localStorage.length },
        (_, index) => localStorage.key(index) ?? "",
      );
      return readAll(
        keys
          .filter((key) => key.startsWith(prefix + start))
          .map((key) => key.slice(prefix.length)),
      );
    },
    async write(entries) {
      for (const [key, value] of Object.entries(entries)) {
        localStorage.setItem(prefix + key, JSON.stringify(value));
      }
    },
    async remove(keys) {
      for (const key of keys) localStorage.removeItem(prefix + key);
    },
    subscribe(listener) {
      // The browser reports changes to the other tabs only.
      const report = (event: StorageEvent) => {
        if (event.key === null) {
          listener("everything");
        } else if (event.key.startsWith(prefix)) {
          // Read again: the key may hold a later value than the event carries.
          const key = event.key.slice(prefix.length);
          listener({ [key]: readOne(key) });
        }
      };
      window.addEventListener("storage", report);
      return () => window.removeEventListener("storage", report);
    },
  };
}

/** Both areas live in localStorage, so a page cannot sync between devices. */
export function createWebStorage(): StoragePort {
  return { sync: createArea("sync"), local: createArea("local") };
}
