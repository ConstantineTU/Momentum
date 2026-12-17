import type { StoragePort } from "@momentum/core";
import { createMemoryStorage } from "@momentum/core/testing";

/** Storage without any room left: it can be read and refuses every write. */
export function createFullStorage(): StoragePort {
  const { sync, local } = createMemoryStorage();
  const write = () => Promise.reject(new Error("Quota exceeded"));
  return { sync: { ...sync, write }, local: { ...local, write } };
}
