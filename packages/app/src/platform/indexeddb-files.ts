import type { FileArea, StoredFile } from "@momentum/core";

const databaseName = "momentum";
// A new version makes the open tabs give up their files, see onOutdated.
const version = 1;

/**
 * Not a blob: in a private window of Safari the database cannot take one, and
 * then it never answers again.
 */
interface StoredContent {
  readonly type: string;
  readonly bytes: ArrayBuffer;
}

const answer = <Result>(request: IDBRequest<Result>) =>
  new Promise<Result>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error!);
  });

/** Opens the database of the files, and makes it in a new browser. */
export async function openFileDatabase({
  onOutdated,
  onClosed,
}: {
  /** A newer version of the app needs the database in another tab. */
  readonly onOutdated: () => void;
  /** The browser has taken the database away. It can be opened anew. */
  readonly onClosed: () => void;
}): Promise<IDBDatabase> {
  const request = indexedDB.open(databaseName, version);
  request.onupgradeneeded = () => {
    request.result.createObjectStore("files", { keyPath: "id" });
    request.result.createObjectStore("contents");
  };

  const database = await answer(request);
  database.onclose = onClosed;
  database.onversionchange = ({ newVersion }) => {
    // Another tab waits for this one to let go.
    database.close();
    if (newVersion === null) onClosed();
    else onOutdated();
  };
  return database;
}

export function indexedDbFiles(database: IDBDatabase): FileArea {
  /** Makes both changes or none, and ends when they are in the database. */
  const change = (
    make: (files: IDBObjectStore, contents: IDBObjectStore) => void,
  ) =>
    new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(
        ["files", "contents"],
        "readwrite",
      );
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error!);
      try {
        make(
          transaction.objectStore("files"),
          transaction.objectStore("contents"),
        );
      } catch (error) {
        reject(error as Error);
        transaction.abort();
      }
    });

  return {
    async list() {
      const files = await answer<StoredFile[]>(
        database.transaction("files").objectStore("files").getAll(),
      );
      return files.sort((left, right) => left.createdAt - right.createdAt);
    },
    async read(fileId) {
      const content = await answer<StoredContent | undefined>(
        database.transaction("contents").objectStore("contents").get(fileId),
      );
      return content ? new Blob([content.bytes], { type: content.type }) : null;
    },
    async add(file, content) {
      const stored: StoredContent = {
        type: content.type,
        bytes: await content.arrayBuffer(),
      };
      await change((files, contents) => {
        files.add(file);
        contents.add(stored, file.id);
      });
    },
    remove: (fileId) =>
      change((files, contents) => {
        files.delete(fileId);
        contents.delete(fileId);
      }),
  };
}
