import type { StorageArea, StoragePort } from "@momentum/core";
import { browser } from "wxt/browser";

function createArea(name: keyof StoragePort): StorageArea {
  const area = browser.storage[name];

  return {
    read: (keys) => area.get([...keys]),
    async list(prefix) {
      // Firefox has getKeys() only from version 143, so this reads everything.
      const entries = await area.get(null);
      return Object.fromEntries(
        Object.entries(entries).filter(([key]) => key.startsWith(prefix)),
      );
    },
    write: (entries) => area.set(entries),
    remove: (keys) => area.remove([...keys]),
    subscribe(listener) {
      const report = (changes: Record<string, { newValue?: unknown }>) =>
        listener(
          Object.fromEntries(
            Object.entries(changes).map(([key, { newValue }]) => [
              key,
              newValue,
            ]),
          ),
        );
      area.onChanged.addListener(report);
      return () => area.onChanged.removeListener(report);
    },
  };
}

export function createExtensionStorage(): StoragePort {
  return { sync: createArea("sync"), local: createArea("local") };
}
