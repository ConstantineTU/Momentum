import type { StoragePort } from "@momentum/core";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import type { ShellCapabilities } from "./platform/shell-capabilities.ts";
import { createSettings } from "./stores/settings.ts";
import { widgets } from "./widgets/registry.ts";

/** Where both shells begin: each brings its storage and its differences. */
export async function startApp(
  container: Element,
  platform: {
    readonly storage: StoragePort;
    readonly shell: ShellCapabilities;
  },
): Promise<void> {
  const { storage, shell } = platform;
  const settings = createSettings(storage);
  // A storage that cannot be read leaves the defaults, not an empty page.
  await settings.load().catch(reportError);

  createRoot(container).render(
    <StrictMode>
      <App shell={shell} settings={settings} widgets={widgets} />
    </StrictMode>,
  );
}
