import type { StoragePort } from "@momentum/core";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import type { ShellCapabilities } from "./platform/shell-capabilities.ts";
import { createSettings } from "./stores/settings.ts";
import { widgets } from "./widgets/registry.ts";

/**
 * Back can bring out a page that the browser has kept. Firefox drops the
 * changes of other tabs that such a page missed and never answers its writes
 * that were under way, so the page has to start anew.
 */
function restartWhenRestored({ persisted }: PageTransitionEvent): void {
  if (persisted) location.reload();
}

/** Where both shells begin: each brings its storage and its differences. */
export async function startApp(
  container: Element,
  platform: {
    readonly storage: StoragePort;
    readonly shell: ShellCapabilities;
  },
): Promise<void> {
  window.addEventListener("pageshow", restartWhenRestored);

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
