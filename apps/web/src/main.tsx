import "@momentum/app/styles.css";
import { startApp } from "@momentum/app";
import { DemoNote } from "./DemoNote.tsx";
import { createWebStorage } from "./platform/web-storage.ts";

void startApp(document.getElementById("root")!, {
  storage: createWebStorage(),
  // A link must not lead out of the demo.
  shell: { linkTarget: "_blank", notice: <DemoNote /> },
});
