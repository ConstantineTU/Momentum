import "@momentum/app/styles.css";
import { startApp } from "@momentum/app";
import { createExtensionStorage } from "../../platform/extension-storage.ts";

void startApp(document.getElementById("root")!, {
  storage: createExtensionStorage(),
  shell: { linkTarget: "_self", bottomInset: "0px" },
});
