import type { FileStore, FileStoreState } from "@momentum/core";
import { createMemoryFiles } from "../platform/memory-files.ts";

/** A store that the tabs of a test can share, in the state that it names. */
export function createTestFiles(state: FileStoreState = "lasting"): FileStore {
  const listeners = new Set<() => void>();
  const files = createMemoryFiles();
  const report = () => {
    for (const listener of listeners) listener();
  };

  return {
    ...files,
    add: (file, content) => files.add(file, content).then(report),
    remove: (fileId) => files.remove(fileId).then(report),
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
