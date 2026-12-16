import { describeStorageContract } from "@momentum/core/testing";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { createExtensionStorage } from "./extension-storage.ts";

describeStorageContract("the extension storage", () => {
  fakeBrowser.reset();
  return [createExtensionStorage(), createExtensionStorage()];
});
