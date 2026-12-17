import type {
  FileArea,
  FileStore,
  FileStoreState,
  TabChannel,
} from "@momentum/core";
import { indexedDbFiles, openFileDatabase } from "./indexeddb-files.ts";
import { createMemoryFiles } from "./memory-files.ts";

/** The files of the user, in the database of the browser if it allows that. */
export function createFileStore({
  channel,
  isPrivate,
}: {
  readonly channel: TabChannel;
  /** A private window forgets everything, so nothing is written to the disk. */
  readonly isPrivate: boolean;
}): FileStore {
  const listeners = new Set<() => void>();
  let state: FileStoreState = "lasting";
  let opened: Promise<FileArea> | undefined;

  const report = () => {
    for (const listener of listeners) listener();
  };
  const enter = (next: FileStoreState) => {
    state = next;
    report();
  };
  const keepInMemory = () => {
    enter("temporary");
    return createMemoryFiles();
  };

  async function open(): Promise<FileArea> {
    if (isPrivate) return keepInMemory();
    try {
      return indexedDbFiles(
        await openFileDatabase({
          onOutdated: () => enter("outdated"),
          onClosed: () => {
            opened = undefined;
            report();
          },
        }),
      );
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "VersionError")) {
        return keepInMemory();
      }
      enter("outdated");
      throw error;
    }
  }
  /** The files, opened with the first need for them. */
  const files = () => (opened ??= open());
  const change = async (make: (area: FileArea) => Promise<void>) => {
    await make(await files());
    report();
    channel.send({ changed: "files" });
  };

  channel.subscribe(report);

  return {
    list: async () => (await files()).list(),
    read: async (fileId) => (await files()).read(fileId),
    add: (file, content) => change((area) => area.add(file, content)),
    remove: (fileId) => change((area) => area.remove(fileId)),
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
