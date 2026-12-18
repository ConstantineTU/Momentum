import type { FileStore, StoredFile } from "@momentum/core";

const megabyte = 1024 ** 2;
export const maxFileMegabytes = 50;
/** For photos and music together. */
const maxStoredSize = 1024 * megabyte;

export type KeepProblem = "noRoom" | "notSaved";

export const isTooBig = (file: Blob): boolean =>
  file.size > maxFileMegabytes * megabyte;

async function hasRoom(store: FileStore, size: number): Promise<boolean> {
  const files = await store.list();
  const stored = files.reduce((sum, file) => sum + file.size, 0);
  const { quota = Infinity, usage = 0 } = await navigator.storage.estimate();
  return stored + size <= maxStoredSize && usage + size <= quota;
}

/**
 * Stores a file of the user if the app and the browser have room for it.
 * Returns what kept it out.
 */
export async function keepFile(
  store: FileStore,
  file: Pick<StoredFile, "kind" | "name" | "preview">,
  content: Blob,
): Promise<KeepProblem | null> {
  try {
    if (!(await hasRoom(store, content.size))) return "noRoom";
    await store.add(
      {
        ...file,
        id: crypto.randomUUID(),
        size: content.size,
        createdAt: Date.now(),
      },
      content,
    );
    return null;
  } catch (error) {
    return error instanceof DOMException && error.name === "QuotaExceededError"
      ? "noRoom"
      : "notSaved";
  }
}
