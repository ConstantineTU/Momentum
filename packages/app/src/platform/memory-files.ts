import type { FileArea, StoredFile } from "@momentum/core";

/** Keeps files until the tab closes, where the browser keeps none. */
export function createMemoryFiles(): FileArea {
  const entries = new Map<string, readonly [StoredFile, Blob]>();

  return {
    list: async () => [...entries.values()].map(([file]) => file),
    read: async (fileId) => entries.get(fileId)?.[1] ?? null,
    add: async (file, content) => void entries.set(file.id, [file, content]),
    remove: async (fileId) => void entries.delete(fileId),
  };
}
