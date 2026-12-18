import "@momentum/app/styles.css";
import { startApp } from "@momentum/app";
import { browser } from "wxt/browser";
import { createExtensionStorage } from "../../platform/extension-storage.ts";

void startApp(document.getElementById("root")!, {
  storage: createExtensionStorage(),
  shell: { linkTarget: "_self" },
  isPrivate: browser.extension.inIncognitoContext,
});
