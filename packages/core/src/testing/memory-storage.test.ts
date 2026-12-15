import { createMemoryStorage } from "./memory-storage.ts";
import { describeStorageContract } from "./storage-contract.ts";

describeStorageContract("the in-memory storage", () => {
  const port = createMemoryStorage();
  return [port, port];
});
